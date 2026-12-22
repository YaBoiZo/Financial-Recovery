// ── Tabular PDF statement parsing ────────────────────────────────────────
// Some banks (National Bank / Desjardins / Tangerine web exports) only offer
// a PDF of the transaction table. Feeding that text through the CSV parser
// fails: the columns are separated by runs of whitespace, not commas, and the
// amount column encodes direction with a leading "+" rather than a sign.
//
// extractPDFText() already rebuilds visual rows, so columns arrive separated
// by 2+ spaces. We split on that, then read the row from both ends: the date
// is always first and the amount always last, which keeps descriptions that
// themselves contain wide gaps ("corner store   on") intact.

const DATE_PATTERNS = [
    // 2026-01-31
    { re: /^(\d{4})-(\d{2})-(\d{2})$/, to: m => `${m[1]}-${m[2]}-${m[3]}` },
    // 2026/01/31
    { re: /^(\d{4})\/(\d{2})\/(\d{2})$/, to: m => `${m[1]}-${m[2]}-${m[3]}` },
    // 01/31/2026
    { re: /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/, to: m => `${m[3]}-${m[1].padStart(2,'0')}-${m[2].padStart(2,'0')}` },
    // Jan 31, 2026
    { re: /^([A-Za-z]{3})[a-z]*\.?\s+(\d{1,2}),?\s+(\d{4})$/, to: m => {
        const MON = { jan:'01',feb:'02',mar:'03',apr:'04',may:'05',jun:'06',
                      jul:'07',aug:'08',sep:'09',oct:'10',nov:'11',dec:'12' };
        const mm = MON[m[1].toLowerCase()];
        return mm ? `${m[3]}-${mm}-${m[2].padStart(2,'0')}` : '';
    } },
];

function toISO(raw) {
    const s = (raw || '').trim();
    for (const p of DATE_PATTERNS) {
        const m = s.match(p.re);
        if (m) return p.to(m);
    }
    return '';
}

// "+$1,234.56" → 1234.56 | "$45.00" → -45 | "-$1,250.00" → -1250
// A bare amount with no sign is a charge on these statements, i.e. money out.
function parseSignedAmount(raw) {
    const s = (raw || '').trim();
    const m = s.match(/^([+-]?)\s*\$?\s*([\d,]+\.\d{2})$/);
    if (!m) return NaN;
    const v = parseFloat(m[2].replace(/,/g, ''));
    if (!Number.isFinite(v)) return NaN;
    return m[1] === '+' ? v : -v;
}

function looksLikeAmount(s) {
    return /^[+-]?\s*\$?\s*[\d,]+\.\d{2}$/.test((s || '').trim());
}

/**
 * Parse a transaction table out of extracted PDF text.
 * @returns {{transactions:Array, cardNumber:string, balance:number|undefined,
 *            skipped:Array<string>}}
 */
export function parsePDFStatementTable(rawText) {
    const lines = (rawText || '').split(/\r?\n/);
    const transactions = [];
    const skipped = [];

    let cardNumber = '';
    let balance;

    for (const line of lines) {
        const trimmed = line.trim();
        if (!trimmed) continue;

        // Header block: masked card number and the current balance.
        if (!cardNumber) {
            const cm = trimmed.match(/[*x•]{4,}\s*(\d{4})/i);
            if (cm) cardNumber = cm[1];
        }
        if (balance === undefined && /current balance/i.test(trimmed)) {
            // Balance is usually on the following line; also try this one.
            const bm = trimmed.match(/(-?)\s*\$\s*([\d,]+\.\d{2})/);
            if (bm) balance = (bm[1] === '-' ? -1 : 1) * parseFloat(bm[2].replace(/,/g, ''));
        }

        const cols = trimmed.split(/\s{2,}/).map(c => c.trim()).filter(Boolean);
        if (cols.length < 2) continue;

        const date = toISO(cols[0]);
        if (!date) {
            // Header row like "************1234  -$1,250.00  $8,750.00"
            if (balance === undefined && /^[*x•]{4,}/i.test(cols[0]) && cols[1]) {
                const b = parseSignedAmount(cols[1].replace(/^-\$/, '-$'));
                if (Number.isFinite(b)) balance = b;
            }
            continue;
        }

        // Amount is the last column that parses as money.
        let amtIdx = -1;
        for (let i = cols.length - 1; i >= 1; i--) {
            if (looksLikeAmount(cols[i])) { amtIdx = i; break; }
        }
        if (amtIdx < 0) {
            // A dated row with no amount is a wrapped/continuation line — worth
            // reporting rather than silently dropping.
            skipped.push(trimmed);
            continue;
        }

        const amount = parseSignedAmount(cols[amtIdx]);
        if (!Number.isFinite(amount)) { skipped.push(trimmed); continue; }

        // Middle columns: description + the bank's own category column.
        const middle = cols.slice(1, amtIdx);
        let bankCategory = '';
        let descParts = middle;
        if (middle.length >= 2) {
            bankCategory = middle[middle.length - 1];
            descParts = middle.slice(0, -1);
        }
        const description = descParts.join(' ').replace(/\s+/g, ' ').trim()
            || bankCategory || 'Transaction';

        transactions.push({ date, description, amount, bankCategory });
    }

    transactions.sort((a, b) => a.date.localeCompare(b.date));
    return { transactions, cardNumber, balance, skipped };
}

// Is this PDF text a transaction table we can parse directly?
export function hasStatementTable(rawText) {
    const lines = (rawText || '').split(/\r?\n/);
    let dated = 0;
    for (const l of lines) {
        const cols = l.trim().split(/\s{2,}/);
        if (cols.length >= 2 && toISO(cols[0]) && cols.some(c => looksLikeAmount(c))) dated++;
        if (dated >= 5) return true;
    }
    return false;
}
