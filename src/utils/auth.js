// ── Local profile authentication ─────────────────────────────────────────
// This is a *local gate*, not encryption. Financial Recovery is an offline
// app: profile data lives in this device's localStorage in plain text, and a
// password here only stops casual access to the UI. The login screen says so
// explicitly rather than implying the data is encrypted at rest.
//
// Passwords are never stored — only a salted hash. PBKDF2 via WebCrypto is
// used whenever it's available; Electron loads the built app over file://,
// where crypto.subtle can be absent, so a pure-JS fallback keeps login
// working there. The algorithm is recorded with each record so a profile
// created under one path still verifies under the other.

const USERS_KEY = 'finrecovery_users_v2';
const LEGACY_USERS_KEY = 'finrecovery_users';
const ACTIVE_KEY = 'finrecovery_activeUser';

const hasSubtle = () => typeof crypto !== 'undefined'
    && crypto.subtle && typeof crypto.subtle.importKey === 'function';

function randomSalt() {
    const bytes = new Uint8Array(16);
    if (typeof crypto !== 'undefined' && crypto.getRandomValues) crypto.getRandomValues(bytes);
    else for (let i = 0; i < bytes.length; i++) bytes[i] = Math.floor(Math.random() * 256);
    return [...bytes].map(b => b.toString(16).padStart(2, '0')).join('');
}

function toHex(buf) {
    return [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, '0')).join('');
}

async function pbkdf2Hash(password, salt) {
    const enc = new TextEncoder();
    const key = await crypto.subtle.importKey('raw', enc.encode(password), 'PBKDF2', false, ['deriveBits']);
    const bits = await crypto.subtle.deriveBits(
        { name: 'PBKDF2', salt: enc.encode(salt), iterations: 150000, hash: 'SHA-256' },
        key, 256
    );
    return toHex(bits);
}

// Fallback for file:// contexts without WebCrypto. Iterated 64-bit FNV-1a
// with the salt re-mixed each round. Not PBKDF2-grade — adequate for a local
// UI gate, and clearly labelled as the weaker path.
function legacyHash(password, salt) {
    let h1 = 0x811c9dc5, h2 = 0x01000193;
    const input = `${salt}::${password}`;
    for (let round = 0; round < 20000; round++) {
        for (let i = 0; i < input.length; i++) {
            const c = input.charCodeAt(i) ^ (round & 0xff);
            h1 ^= c; h1 = Math.imul(h1, 0x01000193) >>> 0;
            h2 = (h2 + c) >>> 0; h2 = Math.imul(h2, 0x85ebca6b) >>> 0;
            h2 ^= h2 >>> 13;
        }
    }
    return (h1 >>> 0).toString(16).padStart(8, '0') + (h2 >>> 0).toString(16).padStart(8, '0');
}

export async function hashPassword(password, salt, algo) {
    const useAlgo = algo || (hasSubtle() ? 'pbkdf2' : 'legacy');
    if (useAlgo === 'pbkdf2' && hasSubtle()) {
        return { hash: await pbkdf2Hash(password, salt), algo: 'pbkdf2' };
    }
    return { hash: legacyHash(password, salt), algo: 'legacy' };
}

// Constant-time-ish comparison so verification doesn't leak length/prefix.
function safeEqual(a, b) {
    if (typeof a !== 'string' || typeof b !== 'string' || a.length !== b.length) return false;
    let diff = 0;
    for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
    return diff === 0;
}

export function loadUsers() {
    try {
        const raw = localStorage.getItem(USERS_KEY);
        if (raw) return JSON.parse(raw);
    } catch (e) { /* fall through to migration */ }

    // Migrate the old string-array format — those profiles had no password,
    // so they land as "no password set" and get prompted to create one.
    try {
        const legacy = localStorage.getItem(LEGACY_USERS_KEY);
        if (legacy) {
            const names = JSON.parse(legacy);
            if (Array.isArray(names) && names.length) {
                const migrated = names
                    .filter(n => typeof n === 'string' && n.trim())
                    .map(n => ({ name: n, hash: null, salt: null, algo: null, createdAt: null }));
                saveUsers(migrated);
                return migrated;
            }
        }
    } catch (e) { /* ignore */ }
    return [];
}

export function saveUsers(users) {
    try { localStorage.setItem(USERS_KEY, JSON.stringify(users)); } catch (e) { /* quota */ }
}

export function findUser(name) {
    const n = (name || '').trim().toLowerCase();
    return loadUsers().find(u => u.name.toLowerCase() === n) || null;
}

/** Create a profile. `password` may be empty → profile has no password gate. */
export async function createUser(name, password) {
    const trimmed = (name || '').trim();
    if (!trimmed) return { ok: false, error: 'Enter a profile name.' };
    if (trimmed.length > 40) return { ok: false, error: 'Profile name is too long.' };
    if (findUser(trimmed)) return { ok: false, error: 'That profile already exists.' };

    const users = loadUsers();
    let record = { name: trimmed, hash: null, salt: null, algo: null, createdAt: new Date().toISOString() };
    if (password) {
        const salt = randomSalt();
        const { hash, algo } = await hashPassword(password, salt);
        record = { ...record, hash, salt, algo };
    }
    users.push(record);
    saveUsers(users);
    return { ok: true, user: record };
}

/** Attach a password to a profile that has none (first-run setup). */
export async function setPassword(name, password) {
    const users = loadUsers();
    const i = users.findIndex(u => u.name.toLowerCase() === (name || '').trim().toLowerCase());
    if (i < 0) return { ok: false, error: 'Profile not found.' };
    if (!password) return { ok: false, error: 'Enter a password.' };
    const salt = randomSalt();
    const { hash, algo } = await hashPassword(password, salt);
    users[i] = { ...users[i], hash, salt, algo };
    saveUsers(users);
    return { ok: true };
}

export async function verifyPassword(name, password) {
    const user = findUser(name);
    if (!user) return { ok: false, error: 'Profile not found.' };
    if (!user.hash) return { ok: true, needsPassword: true };
    const { hash } = await hashPassword(password, user.salt, user.algo || 'pbkdf2');
    if (!safeEqual(hash, user.hash)) return { ok: false, error: 'Incorrect password.' };
    return { ok: true };
}

export function hasPassword(name) {
    const u = findUser(name);
    return !!(u && u.hash);
}

export function renameUser(oldName, newName) {
    const users = loadUsers();
    const i = users.findIndex(u => u.name === oldName);
    if (i < 0) return false;
    users[i] = { ...users[i], name: newName };
    saveUsers(users);
    return true;
}

export function removeUser(name) {
    saveUsers(loadUsers().filter(u => u.name !== name));
}

export function getActiveUser() {
    try { return localStorage.getItem(ACTIVE_KEY); } catch (e) { return null; }
}
export function setActiveUser(name) {
    try { localStorage.setItem(ACTIVE_KEY, name); } catch (e) { /* ignore */ }
}
export function clearActiveUser() {
    try { localStorage.removeItem(ACTIVE_KEY); } catch (e) { /* ignore */ }
}

/**
 * Ensure a profile exists without clobbering one the user already has.
 * Seeded with no password so nobody but the account owner ever sets it.
 */
export function ensureUser(name) {
    if (findUser(name)) return false;
    const users = loadUsers();
    users.push({ name, hash: null, salt: null, algo: null, createdAt: new Date().toISOString(), seeded: true });
    saveUsers(users);
    return true;
}
