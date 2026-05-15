const LS_KEY = 'finrecovery_v3';

export function userLsKey(user) { return user ? `finrecovery_v3__${user}` : LS_KEY; }
export function saveToLS(data, key) { try { localStorage.setItem(key || LS_KEY, JSON.stringify(data)); } catch (e) { } }
export function loadFromLS(key) { try { const d = localStorage.getItem(key || LS_KEY); return d ? JSON.parse(d) : null; } catch (e) { return null; } }
export function clearLS(key) { try { localStorage.removeItem(key || LS_KEY); } catch (e) { } }

const PROFILES_KEY = 'finrecovery_profiles';
export function loadProfiles() { try { const d = localStorage.getItem(PROFILES_KEY); return d ? JSON.parse(d) : {}; } catch(e) { return {}; } }
export function saveProfile(name, data) { try { const profiles = loadProfiles(); profiles[name] = { ...data, savedAt: new Date().toISOString() }; localStorage.setItem(PROFILES_KEY, JSON.stringify(profiles)); } catch(e) {} }
export function deleteProfile(name) { try { const profiles = loadProfiles(); delete profiles[name]; localStorage.setItem(PROFILES_KEY, JSON.stringify(profiles)); } catch(e) {} }
