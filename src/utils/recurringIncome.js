// ── Recurring income detection ───────────────────────────────────────────
// Recurring *spending* is found by grouping on the merchant name, because a
// subscription bills under the same label every month. Income does not behave
// that way. Rent arriving by e-transfer reads "MOBILE DEPOSIT" one month and
// "E-TRANSFER ***abc" the next — same payer, same amount, same day of month,
// but a different string every time, so merchant grouping scatters one steady
// stream across a dozen unrelated one-offs.
//
// Two passes, therefore, split by what actually varies:
//   • by payer, amount moving — payroll: same employer every week, different
//     net pay each time. Runs first, and *requires* the amounts to differ, so
//     it cannot swallow a fixed-sum stream.
//   • by amount, payer moving — rent and similar: identical sum on a fixed
//     cadence under whatever label the payment method happened to use.
//
// Ordering matters. Running the amount pass first shattered payroll into
// "bi-weekly $1000.00", "monthly $1100.00" and a weekly remainder, because a
// few paycheques happened to repeat a value.

const DAY = 86400000;

function medianGap(dates) {
    if (dates.length < 2) return Infinity;
    const gaps = [];
    for (let i = 1; i < dates.length; i++) {
        gaps.push(Math.round((dates[i] - dates[i - 1]) / DAY));
    }
    gaps.sort((a, b) => a - b);
    const mid = Math.floor(gaps.length / 2);
    return gaps.length % 2 ? gaps[mid] : (gaps[mid - 1] + gaps[mid]) / 2;
}

const BANDS = [
    { label: 'Weekly', min: 5, max: 9, perMonth: 4.33 },
    { label: 'Bi-weekly', min: 12, max: 16, perMonth: 2.17 },
    { label: 'Semi-monthly', min: 14, max: 17, perMonth: 2 },
    { label: 'Monthly', min: 24, max: 36, perMonth: 1 },
    { label: 'Quarterly', min: 84, max: 100, perMonth: 1 / 3 },
];

function bandFor(gap) {
    return BANDS.find(b => gap >= b.min && gap <= b.max) || null;
}

// Labels that name a payment *method*, not a payer. "E-TRANSFER ***abc" and
// "E-TRANSFER ***xyz" are different people paying you; stripping the reference
// collapses every e-transfer you have ever received into one fictitious weekly
// stream. Rows like these carry no payer identity, so they take part only in
// the amount pass, where a genuine fixed sum can still surface.
const GENERIC_LABELS = new Set([
    'e transfer', 'etransfer', 'e tfr', 'etfr', 'transfer', 'mobile deposit',
    'deposit', 'payment', 'credit', 'interac e transfer', 'interac',
    'send e tfr', 'e transfer epay', 'e tfr epay',
]);

function isGenericLabel(key) {
    if (GENERIC_LABELS.has(key)) return true;
    // "e transfer epay", "mobile deposit br" etc — a generic root plus noise.
    return /^(e ?transfer|e ?tfr|mobile deposit|deposit|transfer)\b/.test(key);
}

function normalizeMerchant(desc) {
    return (desc || '')
        .toLowerCase()
        .replace(/\*+\S+/g, ' ')       // e-transfer reference suffixes
        .replace(/#\S+/g, ' ')
        .replace(/\b\d{3,}\b/g, ' ')
        .replace(/[^a-z ]/g, ' ')
        .replace(/\s+/g, ' ')
        .trim()
        .slice(0, 22);
}

/**
 * @param {Array} transactions  full transaction list
 * @param {Function} isCashflow  category predicate — transfers and loan
 *        proceeds are money you already had or borrowed, not recurring income
 * @returns {Array<{key,label,cadence,amount,occurrences,perMonth,txIds,first,last,varying}>}
 */
export function detectRecurringIncome(transactions, isCashflow = () => true) {
    const pool = transactions.filter(t =>
        t.amount > 0 && isCashflow(t.category) && t.date);
    if (pool.length < 3) return [];

    const claimed = new Set();
    const streams = [];

    // Rate per month taken from the observed cadence rather than a nominal
    // band constant, so a stream that actually arrives every 31 days is not
    // reported as though it arrived every 30.
    const monthlyRate = (avg, gap) => avg * (30.44 / gap);

    // ── Pass 1: stable payer, moving amount (payroll) ──
    const byMerchant = new Map();
    for (const t of pool) {
        const k = normalizeMerchant(t.description);
        if (k.length < 4 || isGenericLabel(k)) continue;
        if (!byMerchant.has(k)) byMerchant.set(k, []);
        byMerchant.get(k).push(t);
    }

    for (const [k, rows] of byMerchant) {
        if (rows.length < 3) continue;
        const cents = new Set(rows.map(t => Math.round(t.amount * 100)));
        // All one value → this is a fixed-sum stream. Leave it to pass 2, which
        // identifies it by amount and can pull in copies filed under other labels.
        if (cents.size === 1) continue;

        const sorted = [...rows].sort((a, b) => a.date.localeCompare(b.date));
        const gap = medianGap(sorted.map(t => new Date(t.date).getTime()));
        const band = bandFor(gap);
        if (!band) continue;

        const avg = sorted.reduce((sum, t) => sum + t.amount, 0) / sorted.length;
        sorted.forEach(t => claimed.add(t.id));
        streams.push({
            key: `mer-${k}`,
            label: sorted[0].description.replace(/\s+/g, ' ').trim(),
            cadence: band.label,
            amount: avg,
            perMonth: monthlyRate(avg, gap),
            occurrences: sorted.length,
            txIds: sorted.map(t => t.id),
            first: sorted[0].date,
            last: sorted[sorted.length - 1].date,
            descriptions: [...new Set(sorted.map(t => t.description))].slice(0, 4),
            varying: true,
        });
    }

    // ── Pass 2: fixed amount, whatever the label says ──
    const byAmount = new Map();
    for (const t of pool) {
        if (claimed.has(t.id)) continue;
        const cents = Math.round(t.amount * 100);
        if (!byAmount.has(cents)) byAmount.set(cents, []);
        byAmount.get(cents).push(t);
    }

    for (const [cents, rows] of byAmount) {
        if (rows.length < 3) continue;
        const sorted = [...rows].sort((a, b) => a.date.localeCompare(b.date));
        const gap = medianGap(sorted.map(t => new Date(t.date).getTime()));
        const band = bandFor(gap);
        if (!band) continue;

        const labels = [...new Set(sorted.map(t => t.description.replace(/\s+/g, ' ').trim()))];
        const amount = cents / 100;
        sorted.forEach(t => claimed.add(t.id));
        streams.push({
            key: `amt-${cents}`,
            // One consistent label is worth showing; several means the amount is
            // the only stable thing about the stream, so lead with that.
            label: labels.length === 1
                ? labels[0]
                : `${band.label} deposit of $${amount.toFixed(2)}`,
            cadence: band.label,
            amount,
            perMonth: monthlyRate(amount, gap),
            occurrences: sorted.length,
            txIds: sorted.map(t => t.id),
            first: sorted[0].date,
            last: sorted[sorted.length - 1].date,
            descriptions: labels.slice(0, 4),
            varying: false,
        });
    }

    return streams.sort((a, b) => b.perMonth - a.perMonth);
}
