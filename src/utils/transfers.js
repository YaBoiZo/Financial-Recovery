// ── Internal transfer detection ──────────────────────────────────────────
// Moving your own money between your own accounts is not income and not
// spending. Every such move lands in the data twice — once leaving one
// account, once arriving in another — so counting both legs inflates income
// and spending simultaneously and wrecks the savings rate.
//
// Four independent signals, strongest first. A transaction needs only one.

// Deposit-side vocabulary for a payment sent to a card or loan.
// Deliberately narrow: TD labels *every* bill payment "BILL PYMT", including
// hydro and phone, so the issuer name has to be present or genuine utility
// spending would be erased from the books.
const CARD_PAYMENT_OUT = /\b(amex|american express|visa|mastercard|\bmc\b|c\/c|credit\s*card|cibc|rbc|scotia|bmo|td\s*(visa|mc|mastercard))\b[^a-z]{0,12}(bill\s*)?(pymt|pmt|payment|pay)\b|\b(bill\s*)?(pymt|pmt|payment)\b[^a-z]{0,12}\b(amex|visa|mastercard|c\/c|credit\s*card)\b/i;

// Credit-side vocabulary: a payment *arriving* on a card or loan account.
const CARD_PAYMENT_IN = /payment\s*[-–]?\s*thank\s*you|payment\s*received|thank\s*you!?$|\bpyt\+ins\b|\bpyt\b|\bpymt\b|\bpaiement\b|payment\s*-\s*merci/i;

// General self-transfer wording used by Canadian banks.
const TRANSFER_WORDS = /transfer|trsf|xfer|\btfr\b|\btrf\b|tfr-(to|fr)|e-?transfer|\bpts\s*(to|frm)\b|\bssv\s*(to|frm)\b|from chq|to chq|from sav|to sav|sent to|received from|moved funds/i;

const DEBT_ACCOUNTS = new Set(['credit', 'loc', 'mortgage', 'vehicle']);
const DEPOSIT_ACCOUNTS = new Set(['chequing', 'savings']);

// Digit runs long enough to be an account number rather than a store number.
function digitRuns(text) {
    return (String(text || '').match(/\d{5,}/g) || []);
}

/**
 * Build the set of transaction ids that represent movement between the user's
 * own accounts.
 *
 * @param {Array} transactions
 * @param {Array} accounts  [{ id, accountType, accountNumber }]
 * @returns {{ ids:Set<string>, pairs:Array, reasons:Map<string,string> }}
 */
export function detectTransfers(transactions, accounts) {
    const ids = new Set();
    const reasons = new Map();
    const pairs = [];
    if (!transactions.length) return { ids, pairs, reasons };

    const typeOf = new Map(accounts.map(a => [a.id, a.accountType]));

    // Every known account number, plus its last 7 digits — TD writes the
    // counterpart account into the description, sometimes zero-padded with a
    // branch prefix ("SSV FRM: 00005550199" for account 5550199).
    const knownNumbers = new Set();
    accounts.forEach(a => {
        const digits = String(a.accountNumber || '').replace(/\D/g, '');
        if (digits.length >= 5) {
            knownNumbers.add(digits);
            knownNumbers.add(digits.slice(-7));
        }
    });

    const mark = (id, why) => { ids.add(id); if (!reasons.has(id)) reasons.set(id, why); };

    for (const t of transactions) {
        const desc = t.description || '';
        const accType = typeOf.get(t.accountId);

        // (1) The description names another of your accounts.
        if (knownNumbers.size) {
            const runs = digitRuns(desc);
            if (runs.some(r => knownNumbers.has(r) || knownNumbers.has(r.slice(-7)))) {
                mark(t.id, 'Names another of your accounts');
                continue;
            }
        }

        // (2) A payment arriving on a card or loan is never income — it is the
        // other half of money leaving a chequing account, whether or not that
        // account was imported.
        if (DEBT_ACCOUNTS.has(accType) && t.amount > 0 && CARD_PAYMENT_IN.test(desc)) {
            mark(t.id, 'Card/loan payment received');
            continue;
        }

        // (3) A payment leaving a deposit account toward a named card issuer.
        if (DEPOSIT_ACCOUNTS.has(accType) && t.amount < 0 && CARD_PAYMENT_OUT.test(desc)) {
            mark(t.id, 'Payment sent to your card');
            continue;
        }
    }

    // (4) Pair matching for everything the wording missed: equal and opposite
    // amounts, different accounts, close in time, with at least one side using
    // transfer language. Amounts are bucketed in cents so this stays linear
    // rather than comparing every pair.
    const creditsByCents = new Map();
    for (const t of transactions) {
        if (t.amount <= 0 || ids.has(t.id)) continue;
        const c = Math.round(t.amount * 100);
        if (!creditsByCents.has(c)) creditsByCents.set(c, []);
        creditsByCents.get(c).push(t);
    }

    const usedCredits = new Set();
    const WINDOW = 5 * 86400000;

    for (const d of transactions) {
        if (d.amount >= 0 || ids.has(d.id)) continue;
        const cents = Math.round(Math.abs(d.amount) * 100);
        const dTime = new Date(d.date).getTime();
        const dSaysTransfer = TRANSFER_WORDS.test(d.description) || CARD_PAYMENT_OUT.test(d.description);
        let matched = false;

        // ±2 cents absorbs rounding differences between two banks' exports.
        for (let delta = -2; delta <= 2 && !matched; delta++) {
            for (const c of creditsByCents.get(cents + delta) || []) {
                if (usedCredits.has(c.id) || c.accountId === d.accountId) continue;
                if (Math.abs(new Date(c.date).getTime() - dTime) > WINDOW) continue;
                const cSaysTransfer = TRANSFER_WORDS.test(c.description) || CARD_PAYMENT_IN.test(c.description);
                if (!dSaysTransfer && !cSaysTransfer) continue;
                mark(d.id, 'Matched to an incoming transfer');
                mark(c.id, 'Matched to an outgoing transfer');
                usedCredits.add(c.id);
                pairs.push({ from: d.id, to: c.id, amount: Math.abs(d.amount), date: d.date });
                matched = true;
                break;
            }
        }
    }

    return { ids, pairs, reasons };
}
