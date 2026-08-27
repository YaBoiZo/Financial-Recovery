/**
 * Provider registry for Friday's brain.
 *
 * The free-model catalogs at every provider churn constantly — IDs get renamed,
 * models get promoted out of the free tier, new versions land every few weeks.
 * So nothing here hardcodes "the best model" as a string. Each provider knows how
 * to (a) list what the user's key can actually reach and (b) score those results,
 * and the highest scorer wins. A newer Gemini Flash or a bigger Nemotron shows up
 * in the list and gets picked automatically, with no code change.
 */

// ── Transport ────────────────────────────────────────────────────────────────
// In Electron we relay through the main process: no CORS preflight, and the
// renderer never has to be trusted with the outbound request. On plain web
// (npm run dev) we fall back to fetch, which works for providers that send
// permissive CORS headers.
async function request(url, options = {}) {
    const bridge = typeof window !== 'undefined' && window.fridayBridge;
    if (bridge?.request) {
        const res = await bridge.request({
            url,
            method: options.method || 'GET',
            headers: options.headers || {},
            body: options.body,
            timeoutMs: options.timeoutMs || 120000,
        });
        if (res.error) throw new HttpError(res.error, res.status || 0, res.body);
        if (res.status < 200 || res.status >= 300) {
            throw new HttpError(`HTTP ${res.status}`, res.status, res.body);
        }
        return JSON.parse(res.body);
    }

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), options.timeoutMs || 120000);
    try {
        const res = await fetch(url, { ...options, signal: controller.signal });
        const text = await res.text();
        if (!res.ok) throw new HttpError(`HTTP ${res.status}`, res.status, text);
        return JSON.parse(text);
    } finally {
        clearTimeout(timer);
    }
}

export class HttpError extends Error {
    constructor(message, status, body) {
        super(message);
        this.name = 'HttpError';
        this.status = status;
        this.body = typeof body === 'string' ? body.slice(0, 400) : '';
    }
}

// ── Scoring helpers ──────────────────────────────────────────────────────────

/** Pull a version number out of an ID: "gemini-3.7-flash" -> 3.7, "llama-4" -> 4 */
function versionOf(id, family) {
    const m = id.match(new RegExp(`${family}[-_]?(\\d+(?:\\.\\d+)?)`));
    return m ? parseFloat(m[1]) : 0;
}

/** Pull a parameter count out of an ID: "nemotron-3-ultra-550b" -> 550 */
function paramsOf(id) {
    const m = id.match(/(\d+(?:\.\d+)?)\s*b\b/i);
    return m ? parseFloat(m[1]) : 0;
}

/** First keyword table entry whose key appears in the id, else 0. */
function keywordScore(id, table) {
    for (const [needle, points] of table) {
        if (id.includes(needle)) return points;
    }
    return 0;
}

// ── Google Gemini ────────────────────────────────────────────────────────────
// The strongest genuinely-free frontier option: the Gemini 3.x Flash line is on
// the free tier with no credit card, and benchmarks in frontier territory
// (GPQA Diamond ~90%, SWE-bench Verified ~78% — above Gemini 3 Pro on the latter).
const gemini = {
    id: 'gemini',
    label: 'Google Gemini',
    keyLabel: 'Google AI Studio API key',
    keyUrl: 'https://aistudio.google.com/apikey',
    keyHint: 'Starts with AIza…',
    note: 'Free tier, no credit card. Frontier-class reasoning.',
    base: 'https://generativelanguage.googleapis.com/v1beta',

    async list(key) {
        const data = await request(`${this.base}/models?key=${encodeURIComponent(key)}&pageSize=200`);
        return (data.models || [])
            .filter(m => (m.supportedGenerationMethods || []).includes('generateContent'))
            .map(m => ({
                id: String(m.name || '').replace(/^models\//, ''),
                label: m.displayName || '',
                context: m.inputTokenLimit || 0,
            }))
            .filter(m => m.id.startsWith('gemini'));
    },

    score(model) {
        const id = model.id.toLowerCase();
        // Embedding/image/TTS variants can't hold a conversation.
        if (/embedding|aqa|imagen|image|tts|native-audio|live/.test(id)) return -1;

        const version = versionOf(id, 'gemini');
        if (!version) return -1;

        // Free tier is Flash and Flash-Lite; Pro is paid-only, so it would 429
        // instantly on a free key. Flash is also the better agentic model here.
        let tierPoints;
        if (id.includes('flash-lite')) tierPoints = 20;
        else if (id.includes('flash')) tierPoints = 40;
        else if (id.includes('pro')) tierPoints = 5;
        else tierPoints = 10;

        // Version dominates: a newer Flash beats an older one every time.
        let score = version * 100 + tierPoints;
        // Preview/experimental builds carry tighter quotas — usable, but only if
        // no stable build of the same generation exists.
        if (/preview|exp|latest-\d/.test(id)) score -= 15;
        return score;
    },

    async chat({ key, model, system, messages, temperature = 0.7 }) {
        const body = {
            system_instruction: { parts: [{ text: system }] },
            contents: messages.map(m => ({
                role: m.role === 'assistant' ? 'model' : 'user',
                parts: [{ text: m.content }],
            })),
            generationConfig: { temperature },
        };
        const url = `${this.base}/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(key)}`;
        const data = await request(url, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(body),
        });
        const cand = data.candidates?.[0];
        const text = (cand?.content?.parts || []).map(p => p.text).filter(Boolean).join('');
        if (!text) {
            const reason = cand?.finishReason || data.promptFeedback?.blockReason || 'empty response';
            throw new Error(`Gemini returned no text (${reason})`);
        }
        return text;
    },
};

// ── Groq ─────────────────────────────────────────────────────────────────────
// Second tier on purpose: a different vendor on different hardware, so a Google
// quota wall or outage doesn't take the advisor down with it. LPU inference is
// fast enough that the fallback doesn't feel like one.
const groq = {
    id: 'groq',
    label: 'Groq',
    keyLabel: 'Groq API key',
    keyUrl: 'https://console.groq.com/keys',
    keyHint: 'Starts with gsk_…',
    note: 'Free tier, no credit card. Very fast open-weight models.',
    base: 'https://api.groq.com/openai/v1',

    async list(key) {
        const data = await request(`${this.base}/models`, {
            headers: { Authorization: `Bearer ${key}` },
        });
        return (data.data || []).map(m => ({
            id: m.id,
            label: m.id,
            context: m.context_window || 0,
        }));
    },

    score(model) {
        const id = model.id.toLowerCase();
        if (/whisper|tts|guard|prompt-?guard|embed/.test(id)) return -1;
        const base = keywordScore(id, [
            ['gpt-oss-120b', 95],   // strong reasoning + tool use, generous free limits
            ['kimi-k2', 90],        // excellent agentic model, tighter free quota
            ['gpt-oss', 75],
            ['qwen3', 70],
            ['llama-4', 60],
            ['llama-3.3', 50],
            ['mixtral', 30],
            ['llama', 25],
        ]);
        if (base <= 0) return 1;
        return base + Math.min(paramsOf(id) / 20, 10);
    },

    chat: openAiChat('Groq'),
};

// ── OpenRouter ───────────────────────────────────────────────────────────────
// Third tier: the widest pool of $0 models behind one key, which makes it the
// best safety net when the first two are rate-limited. Free IDs come and go
// weekly, so this one leans hardest on discovery.
const openrouter = {
    id: 'openrouter',
    label: 'OpenRouter',
    keyLabel: 'OpenRouter API key',
    keyUrl: 'https://openrouter.ai/keys',
    keyHint: 'Starts with sk-or-…',
    note: 'Free tier, no credit card. Widest pool of $0 models.',
    base: 'https://openrouter.ai/api/v1',

    async list(key) {
        const data = await request(`${this.base}/models`, {
            headers: key ? { Authorization: `Bearer ${key}` } : {},
        });
        return (data.data || [])
            // Only genuinely $0 endpoints — a paid model on a keyless account
            // just returns 402.
            .filter(m => m.id.endsWith(':free') || Number(m.pricing?.prompt) === 0)
            .map(m => ({
                id: m.id,
                label: m.name || m.id,
                context: m.context_length || 0,
            }));
    },

    score(model) {
        const id = model.id.toLowerCase();
        const base = keywordScore(id, [
            ['nemotron-3-ultra', 95],  // 550B reasoning model, 1M context, at $0
            ['nemotron-3', 80],
            ['deepseek-r1', 78],
            ['laguna-s', 76],          // agentic coder, strong tool-use discipline
            ['kimi', 74],
            ['glm', 70],
            ['deepseek', 68],
            ['nemotron', 66],
            ['qwen3', 64],
            ['laguna', 62],
            ['llama-4', 55],
            ['mistral', 45],
            ['gemma', 40],
            ['llama', 35],
        ]);
        if (base <= 0) return 1;
        // A million-token context is worth real points for this app — the whole
        // financial history goes into every prompt.
        const ctxBonus = Math.min((model.context || 0) / 200000, 5);
        return base + ctxBonus + Math.min(paramsOf(id) / 100, 5);
    },

    chat: openAiChat('OpenRouter', {
        'HTTP-Referer': 'https://github.com/YaBoiZo/Financial-Recovery',
        'X-Title': 'Financial Recovery',
    }),
};

// ── Ollama (local) ───────────────────────────────────────────────────────────
// Kept in the chain, not replaced: it is the only tier where the user's
// financial data never leaves the machine.
const ollama = {
    id: 'ollama',
    label: 'Ollama (local)',
    keyLabel: null,
    keyUrl: 'https://ollama.com/download',
    note: 'Runs on your machine. Your data never leaves the device.',
    base: 'http://localhost:11434',
    local: true,

    async list() {
        const data = await request(`${this.base}/api/tags`, { timeoutMs: 4000 });
        return (data.models || []).map(m => ({ id: m.name, label: m.name, context: 0 }));
    },

    score(model) {
        const id = model.id.toLowerCase();
        if (/embed/.test(id)) return -1;
        const base = keywordScore(id, [
            ['qwen3', 70],
            ['llama3.3', 60],
            ['deepseek-r1', 58],
            ['gpt-oss', 56],
            ['mistral', 40],
            ['gemma', 35],
        ]);
        return (base || 10) + Math.min(paramsOf(id) / 4, 20);
    },

    async chat({ model, system, messages, temperature = 0.7 }) {
        // qwen3 emits chain-of-thought by default; /no_think keeps replies snappy.
        const outgoing = messages.map((m, i) =>
            i === messages.length - 1 && /qwen3/i.test(model)
                ? { ...m, content: `${m.content} /no_think` }
                : m
        );
        const data = await request(`${this.base}/api/chat`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                model,
                messages: [{ role: 'system', content: system }, ...outgoing],
                stream: false,
                options: { temperature },
            }),
        });
        const text = data.message?.content;
        if (!text) throw new Error('Ollama returned an empty response');
        return text;
    },
};

/** Groq and OpenRouter both speak the OpenAI chat-completions dialect. */
function openAiChat(label, extraHeaders = {}) {
    return async function ({ key, model, system, messages, temperature = 0.7 }) {
        const data = await request(`${this.base}/chat/completions`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                Authorization: `Bearer ${key}`,
                ...extraHeaders,
            },
            body: JSON.stringify({
                model,
                messages: [{ role: 'system', content: system }, ...messages],
                temperature,
                stream: false,
            }),
        });
        const text = data.choices?.[0]?.message?.content;
        if (!text) throw new Error(`${label} returned an empty response`);
        return text;
    };
}

export const PROVIDERS = { gemini, groq, openrouter, ollama };

/**
 * Rank a provider's models best-first. Anything scored below zero (embedding
 * models, audio models, paid-only tiers) is dropped rather than ranked last.
 */
export function rankModels(providerId, models) {
    const provider = PROVIDERS[providerId];
    if (!provider) return [];
    return models
        .map(m => ({ ...m, score: provider.score(m) }))
        .filter(m => m.score >= 0)
        .sort((a, b) => b.score - a.score || a.id.localeCompare(b.id));
}

/** List + rank in one call. Returns [] when the provider can't be reached. */
export async function discoverModels(providerId, key) {
    const provider = PROVIDERS[providerId];
    if (!provider) return [];
    if (provider.keyLabel && !key) return [];
    const models = await provider.list(key);
    return rankModels(providerId, models);
}
