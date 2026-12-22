// ── Ollama client ────────────────────────────────────────────────────────
// The advisor talks to a model running locally, so nothing about the user's
// finances ever leaves the machine. Ollama allows http://localhost:* and
// file:// origins itself, so both `npm run dev` and the packaged Electron
// build reach it without extra configuration.

export const OLLAMA_HOST = 'http://localhost:11434';

// Ollama starts llama-server with `-c 4096` unless told otherwise. The system
// prompt carries every account balance, debt and category total, so at 4096 a
// few turns of conversation push it out of the window — and the model then
// answers financial questions with no financial data in front of it, without
// ever reporting an error. 16k costs a little more memory and removes the
// entire class of problem.
export const DEFAULT_NUM_CTX = 16384;

// Preference order when no model has been chosen yet. Instruction-tuned
// general models first; coding models are poor at this job.
const PREFERRED = [/^gemma4/i, /^gemma3/i, /^qwen3(?!.*coder)/i, /^llama3/i, /^mistral/i, /^phi/i];

export async function listModels(signal) {
    const res = await fetch(`${OLLAMA_HOST}/api/tags`, { signal });
    if (!res.ok) throw new Error(`Ollama returned ${res.status}`);
    const data = await res.json();
    return (data.models || []).map(m => ({
        name: m.name,
        size: m.size,
        family: m.details?.family || '',
        params: m.details?.parameter_size || '',
        quant: m.details?.quantization_level || '',
        capabilities: m.capabilities || [],
    }));
}

export function pickDefaultModel(models) {
    if (!models.length) return null;
    // Skip models whose name marks them as coder/embedding specialists.
    const usable = models.filter(m => !/coder|embed|code-/i.test(m.name));
    const pool = usable.length ? usable : models;
    for (const re of PREFERRED) {
        const hit = pool.find(m => re.test(m.name));
        if (hit) return hit.name;
    }
    return pool[0].name;
}

/**
 * Some model families expose a reasoning phase that we do not want to show or
 * pay latency for in a chat UI.
 *  - qwen3 reads a `/no_think` marker inside the user turn.
 *  - gemma4 and newer Ollama builds take a top-level `think: false`.
 * Sending qwen's marker to gemma just leaks the literal text "/no_think" into
 * the prompt, so the two are kept apart.
 */
export function thinkingControls(model) {
    const m = (model || '').toLowerCase();
    if (/qwen3/.test(m)) return { suffix: ' /no_think', think: undefined };
    return { suffix: '', think: false };
}

/**
 * Streaming chat. Calls onToken(textChunk) as the reply is produced and
 * resolves with the complete text.
 */
export async function chat({ model, messages, numCtx = DEFAULT_NUM_CTX, temperature = 0.7, signal, onToken }) {
    const { think } = thinkingControls(model);
    const body = {
        model,
        messages,
        stream: true,
        options: { temperature, num_ctx: numCtx },
    };
    if (think !== undefined) body.think = think;

    const res = await fetch(`${OLLAMA_HOST}/api/chat`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
        signal,
    });
    if (!res.ok) {
        const text = await res.text().catch(() => '');
        throw new Error(`Ollama error ${res.status}: ${text.slice(0, 200)}`);
    }

    // Responses arrive as newline-delimited JSON, one object per token batch.
    const reader = res.body.getReader();
    const decoder = new TextDecoder();
    let buffer = '';
    let full = '';

    while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split('\n');
        buffer = lines.pop() || '';        // keep the partial line for next chunk
        for (const line of lines) {
            const trimmed = line.trim();
            if (!trimmed) continue;
            let obj;
            try { obj = JSON.parse(trimmed); } catch { continue; }
            if (obj.error) throw new Error(obj.error);
            const piece = obj.message?.content || '';
            if (piece) { full += piece; onToken?.(piece); }
        }
    }
    return full;
}

/** Is the server reachable? Used for the status pill. */
export async function ping(signal) {
    try {
        const res = await fetch(`${OLLAMA_HOST}/api/tags`, { signal });
        return res.ok;
    } catch { return false; }
}

export function formatSize(bytes) {
    if (!bytes) return '';
    return (bytes / 1e9).toFixed(1) + ' GB';
}
