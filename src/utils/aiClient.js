/**
 * Friday's brain: a tiered cascade over several free-tier providers.
 *
 * Every tier is a different vendor, so a rate-limit wall, an expired key or an
 * outage at one doesn't take the advisor down — it just drops to the next rung.
 * The last two rungs never depend on the internet at all.
 *
 *   1. Gemini      — frontier-class free tier (Gemini 3.x Flash)
 *   2. Groq        — fast open-weight models, separate quota pool
 *   3. OpenRouter  — widest pool of $0 models, last cloud safety net
 *   4. Ollama      — local, fully private
 *   5. localAdvisor — deterministic rule-based analysis (handled by the caller)
 */

import { PROVIDERS, discoverModels, HttpError } from './aiProviders';

const STORAGE_KEY = 'friday.brain.v1';
const DISCOVERY_TTL_MS = 24 * 60 * 60 * 1000;

/** The tier list. Order is what "primary / fallback / third fallback" means. */
export const DEFAULT_TIERS = ['gemini', 'groq', 'openrouter', 'ollama'];

const env = (name) => {
    try {
        return import.meta.env?.[name] || '';
    } catch {
        return '';
    }
};

export function loadBrainConfig() {
    let stored = {};
    try {
        stored = JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}');
    } catch {
        stored = {};
    }
    const keys = stored.keys || {};
    return {
        // Env vars are a default, not an override — a key typed into the app wins.
        keys: {
            gemini: keys.gemini || env('VITE_GEMINI_API_KEY'),
            groq: keys.groq || env('VITE_GROQ_API_KEY'),
            openrouter: keys.openrouter || env('VITE_OPENROUTER_API_KEY'),
        },
        // 'auto' means "let discovery pick the best one available today".
        models: { gemini: 'auto', groq: 'auto', openrouter: 'auto', ollama: 'auto', ...(stored.models || {}) },
        tiers: Array.isArray(stored.tiers) && stored.tiers.length ? stored.tiers : DEFAULT_TIERS,
        discovery: stored.discovery || {},
    };
}

export function saveBrainConfig(config) {
    try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify({
            keys: config.keys,
            models: config.models,
            tiers: config.tiers,
            discovery: config.discovery,
        }));
    } catch {
        /* storage full or blocked — config just won't persist */
    }
}

/** True when at least one cloud tier has a key, i.e. the upgrade is actually live. */
export function hasCloudKey(config) {
    return DEFAULT_TIERS.some(t => PROVIDERS[t]?.keyLabel && config.keys?.[t]);
}

/**
 * Why a tier failed. Everything except 'fatal' means "try the next tier";
 * the distinction drives what the UI tells the user afterwards.
 */
export function classifyError(err) {
    const status = err instanceof HttpError ? err.status : 0;
    const msg = String(err?.message || '');
    if (status === 401 || status === 403) return 'auth';
    if (status === 429) return 'quota';
    if (status === 402) return 'paid';
    if (status === 404 || status === 400) return 'model';
    if (status >= 500) return 'provider';
    if (!status || /Failed to fetch|NetworkError|ECONNREFUSED|abort|net::ERR/i.test(msg)) return 'offline';
    return 'other';
}

const FAILURE_TEXT = {
    auth: 'key rejected',
    quota: 'daily/minute quota reached',
    paid: 'model is not free on this key',
    model: 'model unavailable',
    provider: 'provider error',
    offline: 'unreachable',
    other: 'failed',
};

export function describeFailure(kind) {
    return FAILURE_TEXT[kind] || 'failed';
}

/**
 * Resolve which model to use for a tier. A pinned choice is honoured as-is;
 * 'auto' discovers the current catalog and takes the top-ranked model, caching
 * the answer for a day so ordinary messages cost one request, not two.
 */
async function resolveModel(providerId, config, { force = false } = {}) {
    const pinned = config.models?.[providerId];
    if (pinned && pinned !== 'auto') return pinned;

    const cached = config.discovery?.[providerId];
    if (!force && cached?.model && Date.now() - (cached.at || 0) < DISCOVERY_TTL_MS) {
        return cached.model;
    }

    const ranked = await discoverModels(providerId, config.keys?.[providerId]);
    if (!ranked.length) throw new Error(`${PROVIDERS[providerId].label} has no usable models available`);

    config.discovery = { ...config.discovery, [providerId]: { model: ranked[0].id, at: Date.now() } };
    saveBrainConfig(config);
    return ranked[0].id;
}

/**
 * Walk the tier list until one answers.
 *
 * Returns { text, providerId, model, attempts }. Throws only when every tier
 * failed, with `attempts` attached so the caller can fall back to the local
 * rule-based advisor and still explain what happened.
 */
export async function runAdvisorChat({ config, system, messages, onStatus }) {
    const attempts = [];

    for (const providerId of config.tiers) {
        const provider = PROVIDERS[providerId];
        if (!provider) continue;

        // A cloud tier with no key isn't a failure, it's just not set up.
        if (provider.keyLabel && !config.keys?.[providerId]) {
            attempts.push({ providerId, label: provider.label, kind: 'nokey' });
            continue;
        }

        onStatus?.({ providerId, label: provider.label, phase: 'trying' });

        try {
            const model = await resolveModel(providerId, config);
            const text = await provider.chat.call(provider, {
                key: config.keys?.[providerId],
                model,
                system,
                messages,
            });
            return { text, providerId, model, attempts };
        } catch (err) {
            const kind = classifyError(err);
            attempts.push({ providerId, label: provider.label, kind, message: err.message });

            // A stale auto-picked model is worth exactly one retry: the catalog
            // moved under us, so re-discover and try this tier again before
            // giving up on it.
            if (kind === 'model' && config.models?.[providerId] === 'auto') {
                try {
                    const model = await resolveModel(providerId, config, { force: true });
                    const text = await provider.chat.call(provider, {
                        key: config.keys?.[providerId],
                        model,
                        system,
                        messages,
                    });
                    return { text, providerId, model, attempts };
                } catch (retryErr) {
                    attempts.push({
                        providerId,
                        label: provider.label,
                        kind: classifyError(retryErr),
                        message: retryErr.message,
                    });
                }
            }
        }
    }

    const error = new Error('Every configured tier failed');
    error.attempts = attempts;
    throw error;
}
