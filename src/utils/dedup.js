// ── Transaction de-duplication ───────────────────────────────────────────
// Re-importing an overlapping download must not double-count, but it also
// must not silently delete real repeats. Both failure modes are live here:
//
//   • Overlap — a 13-month CSV and a 6-week OFX cover the same weeks, and the
//     same transaction appears in both with identical date/description/amount.
//   • Genuine repeats — a chequing export legitimately contains the very same
//     date, description and amount several times over (two identical vending
//     machine taps in one afternoon). Set-based dedup destroys those.
//
// So matching is by *multiset*: an incoming row is a duplicate only while
// unmatched copies remain in what's already stored. Three identical stored
// rows absorb three incoming ones — a fourth is new and is kept.
//
// FITID, when the format supplies one, is an exact bank-assigned id and takes
// precedence — but it is only unique *within one account*, never globally. TD
// stamps both legs of an internal transfer with the same FITID, so treating it
// as a global id silently deletes the receiving side of every transfer between
// your own accounts. It is therefore always scoped by account number.
//
// Value keys stay unscoped so an OFX import and a CSV import of the same period
// match each other even though each import mints its own internal account id.

// FITID is unique per account, so it is only meaningful alongside the account
// it came from. `acctKey` is the bank's own account number, not our internal id.
export function txFitKey(t) {
    if (!t.fitid) return null;
    return `${t.acctKey || ''}|${t.fitid}`;
}

export function txValueKey(t) {
    const desc = (t.description || '').replace(/\s+/g, ' ').trim().toLowerCase();
    // Amounts are compared at cent precision — float noise must not split keys.
    const amt = Math.round((Number(t.amount) || 0) * 100);
    return `${t.date}|${desc}|${amt}`;
}

/**
 * Split incoming rows into those that are new and those already stored.
 *
 * `matches` records which stored transaction each duplicate hit. The same real
 * bank account re-imported in a second format arrives as a brand-new account,
 * and the only reliable evidence that it is not new is that its overlapping
 * period matches an account already present — so callers use these matches to
 * merge the two rather than listing one account twice.
 *
 * @param {Array} existing  transactions already in the profile
 * @param {Array} incoming  freshly parsed rows
 * @returns {{ fresh: Array, duplicates: Array,
 *             matches: Array<{ row: object, existingAccountId: string }> }}
 */
export function splitNewRows(existing, incoming) {
    const fitidOwner = new Map();
    const buckets = new Map();

    for (const t of existing) {
        const fk = txFitKey(t);
        if (fk) fitidOwner.set(fk, t);
        const k = txValueKey(t);
        if (!buckets.has(k)) buckets.set(k, []);
        buckets.get(k).push(t);
    }

    const fresh = [];
    const duplicates = [];
    const matches = [];

    for (const r of incoming) {
        const fit = txFitKey(r);
        if (fit && fitidOwner.has(fit)) {
            duplicates.push(r);
            matches.push({ row: r, existingAccountId: fitidOwner.get(fit).accountId });
            continue;
        }

        const bucket = buckets.get(txValueKey(r));
        if (bucket && bucket.length) {
            // Consume one stored copy; identical incoming rows beyond the stored
            // count fall through and are kept, so genuine same-day repeats live.
            const hit = bucket.shift();
            duplicates.push(r);
            matches.push({ row: r, existingAccountId: hit.accountId });
            continue;
        }

        fresh.push(r);
        if (fit) fitidOwner.set(fit, r);
    }

    return { fresh, duplicates, matches };
}

/**
 * Decide, per incoming account, whether it is really an account already held.
 * Requires a clear majority of that account's duplicates to point at one
 * stored account, and enough of them that coincidence is implausible.
 *
 * @returns {Map<string,string>} incoming accountId → existing accountId
 */
export function resolveAccountMerges(matches, { minMatches = 5, minShare = 0.6 } = {}) {
    const tally = new Map();   // incomingAccountId → Map(existingAccountId → count)
    for (const { row, existingAccountId } of matches) {
        if (!row.accountId || !existingAccountId || row.accountId === existingAccountId) continue;
        if (!tally.has(row.accountId)) tally.set(row.accountId, new Map());
        const inner = tally.get(row.accountId);
        inner.set(existingAccountId, (inner.get(existingAccountId) || 0) + 1);
    }

    const merges = new Map();
    for (const [incomingId, inner] of tally) {
        let bestId = null, bestN = 0, total = 0;
        for (const [existingId, n] of inner) {
            total += n;
            if (n > bestN) { bestN = n; bestId = existingId; }
        }
        if (bestId && bestN >= minMatches && bestN / total >= minShare) {
            merges.set(incomingId, bestId);
        }
    }
    return merges;
}
