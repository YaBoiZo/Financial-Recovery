// ── Minimal markdown renderer for model output ───────────────────────────
// Local models answer in markdown, and financial answers lean on exactly the
// parts that were previously unsupported: tables of debts, italic emphasis,
// and dollar amounts. Chat-tuned models habitually escape currency as
// "\$1,234" (a LaTeX-safety habit) — rendered literally that puts a backslash
// in front of every figure in the app.
//
// Everything is HTML-escaped before any markup is added, so model output can
// never inject nodes into the page.

const ESC = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
const escapeHtml = (s) => String(s).replace(/[&<>"']/g, (c) => ESC[c]);

// Backslash-escaped punctuation is parked behind a sentinel so the inline
// parser cannot see it — that way "\*not italic\*" survives as real asterisks.
// The sentinel is printable and vanishingly unlikely to appear in a reply.
const PH_OPEN = '⁣esc';
const PH_CLOSE = '⁣';

function protectEscapes(s) {
    return s.replace(/\\([\\`*_{}[\]()#+\-.!$~|])/g, (_, ch) => `${PH_OPEN}${ch.charCodeAt(0)}${PH_CLOSE}`);
}
function restoreEscapes(s) {
    const re = new RegExp(`${PH_OPEN}(\\d+)${PH_CLOSE}`, 'g');
    return s.replace(re, (_, code) => escapeHtml(String.fromCharCode(Number(code))));
}

function inline(text) {
    let s = escapeHtml(text);
    s = protectEscapes(s);
    s = s
        .replace(/`([^`]+)`/g, '<code class="md-code">$1</code>')
        .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
        .replace(/__([^_]+)__/g, '<strong>$1</strong>')
        .replace(/(^|[\s(])\*([^*\n]+)\*(?=[\s).,;:!?]|$)/g, '$1<em>$2</em>')
        .replace(/(^|[\s(])_([^_\n]+)_(?=[\s).,;:!?]|$)/g, '$1<em>$2</em>')
        .replace(/~~([^~]+)~~/g, '<s>$1</s>');
    // Currency figures carry the meaning in this app — let them stand out.
    s = s.replace(/(?<![\w>])(\$\s?-?[\d,]+(?:\.\d{2})?)/g, '<span class="md-money">$1</span>');
    return restoreEscapes(s);
}

function splitRow(line) {
    return line.replace(/^\s*\|/, '').replace(/\|\s*$/, '').split('|').map((c) => c.trim());
}

export function renderMarkdown(input) {
    const src = String(input || '').replace(/\r\n/g, '\n');
    const lines = src.split('\n');
    const out = [];
    const listStack = [];
    let i = 0;

    const closeList = () => { while (listStack.length) out.push(listStack.pop()); };

    while (i < lines.length) {
        const line = lines[i];

        // ── Table: a header row followed by a |---|---| separator ──
        if (/^\s*\|/.test(line) && i + 1 < lines.length && /^\s*\|?[\s:|-]*-[\s:|-]*$/.test(lines[i + 1])) {
            closeList();
            const header = splitRow(line);
            const aligns = splitRow(lines[i + 1]).map((c) =>
                (/^:.*:$/.test(c) ? 'center' : /:$/.test(c) ? 'right' : 'left'));
            i += 2;
            const rows = [];
            while (i < lines.length && /^\s*\|/.test(lines[i])) { rows.push(splitRow(lines[i])); i++; }
            out.push(
                '<div class="md-table-wrap"><table class="md-table"><thead><tr>'
                + header.map((h, n) => `<th style="text-align:${aligns[n] || 'left'}">${inline(h)}</th>`).join('')
                + '</tr></thead><tbody>'
                + rows.map((r) => '<tr>' + r.map((c, n) =>
                    `<td style="text-align:${aligns[n] || 'left'}">${inline(c)}</td>`).join('') + '</tr>').join('')
                + '</tbody></table></div>'
            );
            continue;
        }

        // ── Horizontal rule ──
        if (/^\s*([-*_])\1{2,}\s*$/.test(line)) { closeList(); out.push('<hr class="md-hr" />'); i++; continue; }

        // ── Heading ──
        const h = line.match(/^\s*(#{1,6})\s+(.*)$/);
        if (h) {
            closeList();
            const level = Math.min(h[1].length, 4);
            out.push(`<h${level + 2} class="md-h md-h${level}">${inline(h[2])}</h${level + 2}>`);
            i++; continue;
        }

        // ── Blockquote ──
        const q = line.match(/^\s*>\s?(.*)$/);
        if (q) { closeList(); out.push(`<blockquote class="md-quote">${inline(q[1])}</blockquote>`); i++; continue; }

        // ── Ordered list. Anchored to the start of the line, so a sentence
        //    ending "…$3,172.62. We must…" is never taken for a list item. ──
        const ol = line.match(/^\s*(\d+)[.)]\s+(.*)$/);
        if (ol) {
            if (listStack[listStack.length - 1] !== '</ol>') { closeList(); out.push('<ol class="md-ol">'); listStack.push('</ol>'); }
            out.push(`<li>${inline(ol[2])}</li>`); i++; continue;
        }

        // ── Unordered list ──
        const ul = line.match(/^\s*[-*+•]\s+(.*)$/);
        if (ul) {
            if (listStack[listStack.length - 1] !== '</ul>') { closeList(); out.push('<ul class="md-ul">'); listStack.push('</ul>'); }
            out.push(`<li>${inline(ul[1])}</li>`); i++; continue;
        }

        // ── Blank line ends any open list ──
        if (!line.trim()) { closeList(); i++; continue; }

        closeList();
        out.push(`<p class="md-p">${inline(line)}</p>`);
        i++;
    }

    closeList();
    return out.join('');
}
