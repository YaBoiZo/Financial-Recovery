// ── OFX / QBO / QFX parsing ──────────────────────────────────────────────
// Canadian banks hand out two very different things under these extensions:
//   • OFX 1.x — SGML. Tags are NOT closed on leaf nodes, lines are CRLF.
//     (TD "Download in other formats", most CIBC/BMO exports.)
//   • OFX 2.x — real XML with an <?OFX ...?> processing instruction.
//     (Amex .qbo, Quicken exports.)
// A single file may carry several statements — TD's all-accounts download
// packs chequing, savings AND credit cards into one file — so every parse
// returns an array of statements, never just one.

export function isOFXContent(text) {
    const head = text.slice(0, 2000);
    return /OFXHEADER\s*[:=]/i.test(head) || /<OFX>/i.test(head);
}

export function isOFXFile(fileName, text = '') {
    if (/\.(ofx|qbo|qfx)$/i.test(fileName)) return true;
    // TD's export is often saved with no extension at all, so sniff content.
    return isOFXContent(text);
}

// Leaf value: everything up to the next tag or end of line.
// Works for both `<TRNAMT>-8.99</TRNAMT>` and SGML `<TRNAMT>-8.99\r\n`.
function leaf(block, tag) {
    const m = block.match(new RegExp(`<${tag}>([^<\\r\\n]*)`, 'i'));
    return m ? m[1].trim() : '';
}

// OFX dates: YYYYMMDD, YYYYMMDDHHMMSS, YYYYMMDDHHMMSS.XXX with a bracketed timezone suffix.
// The bank already posted the transaction on the local calendar day, so we
// take the literal YYYYMMDD and deliberately ignore the timezone suffix —
// converting through UTC would shift late-evening postings to the wrong day.
export function parseOFXDate(raw) {
    const m = (raw || '').match(/^\s*(\d{4})(\d{2})(\d{2})/);
    return m ? `${m[1]}-${m[2]}-${m[3]}` : '';
}

function parseAmount(raw) {
    if (raw == null || raw === '') return NaN;
    // Some issuers use comma decimals or thousands separators.
    let s = String(raw).trim().replace(/\s/g, '');
    if (/,\d{2}$/.test(s) && !/\./.test(s)) s = s.replace(',', '.');
    s = s.replace(/,/g, '');
    return parseFloat(s);
}

// Split the file into statement blocks. Prefers well-formed closed aggregates
// and falls back to open-tag slicing for exports that omit the closing tags.
function splitStatements(text) {
    const out = [];
    const closed = /<(STMTRS|CCSTMTRS)>([\s\S]*?)<\/\1>/gi;
    let m;
    while ((m = closed.exec(text)) !== null) {
        out.push({ kind: m[1].toUpperCase(), body: m[2] });
    }
    if (out.length) return out;

    // Fallback: no closing tags. Slice from each opening tag to the next one.
    const opens = [...text.matchAll(/<(STMTRS|CCSTMTRS)>/gi)];
    opens.forEach((o, i) => {
        const start = o.index + o[0].length;
        const end = i + 1 < opens.length ? opens[i + 1].index : text.length;
        out.push({ kind: o[1].toUpperCase(), body: text.slice(start, end) });
    });
    return out;
}

function splitTransactions(body) {
    const closed = [...body.matchAll(/<STMTTRN>([\s\S]*?)<\/STMTTRN>/gi)].map(m => m[1]);
    if (closed.length) return closed;
    const opens = [...body.matchAll(/<STMTTRN>/gi)];
    return opens.map((o, i) => {
        const start = o.index + o[0].length;
        const end = i + 1 < opens.length ? opens[i + 1].index : body.length;
        return body.slice(start, end);
    });
}

// Bank name from the FI aggregate, with a fallback to the Intuit bank id
// (TD sends no <ORG>, only <INTU.BID>00002).
const INTU_BID = {
    '00002': 'TD', '00001': 'TD', '10885': 'Amex', '00003': 'RBC',
    '00004': 'Scotiabank', '00005': 'BMO', '00006': 'CIBC',
};

function detectInstitution(text) {
    const org = leaf(text, 'ORG');
    if (org && !/^\s*$/.test(org)) {
        const o = org.toUpperCase();
        if (/AMEX|AMERICAN EXPRESS/.test(o)) return 'Amex';
        if (/^TD\b|TORONTO.DOMINION/.test(o)) return 'TD';
        if (/RBC|ROYAL BANK/.test(o)) return 'RBC';
        if (/SCOTIA/.test(o)) return 'Scotiabank';
        if (/\bBMO\b|BANK OF MONTREAL/.test(o)) return 'BMO';
        if (/CIBC/.test(o)) return 'CIBC';
        if (/NATIONAL BANK|BANQUE NATIONALE|\bNBC\b/.test(o)) return 'National Bank';
        // Unrecognised but present — title-case it rather than dropping it.
        return org.replace(/\b\w/g, c => c.toUpperCase());
    }
    const bid = leaf(text, 'INTU\\.BID');
    return INTU_BID[bid] || '';
}

// Last 4 identifying digits of a possibly-masked account id
// ("400000******1234" → "1234", "5550199" → "0199").
function last4(acctId) {
    const digits = (acctId || '').replace(/[^0-9]/g, '');
    return digits.slice(-4);
}

// CCSTMTRS is used by TD for instalment loans as well as real credit cards.
// A statement whose activity is only interest / insurance / a combined
// principal+insurance payment is a loan, not a card — calling it a credit
// card would drop a five-figure loan into the credit-card debt bucket.
function looksLikeLoan(txns) {
    if (!txns.length) return false;
    const names = txns.map(t => (t.description || '').toUpperCase());
    const hasInsurance = names.some(n => /INSURANCE|PYT\+INS|ASSURANCE/.test(n));
    const onlyLoanish = names.every(n => /INTEREST|INSURANCE|PYT|PAYMENT|PRINCIPAL|INTERET/.test(n));
    return hasInsurance && onlyLoanish;
}

function classify(kind, body, acctId, txns, balance) {
    if (kind === 'CCSTMTRS') {
        return looksLikeLoan(txns) ? 'loc' : 'credit';
    }
    const acctType = leaf(body, 'ACCTTYPE').toUpperCase();
    if (/SAVINGS|MONEYMRKT/.test(acctType)) return 'savings';
    if (/CREDITLINE|LINEOFCREDIT/.test(acctType)) return 'loc';
    if (/CHECKING|CHEQUING/.test(acctType)) return 'chequing';
    // TD sends an empty <ACCTTYPE>. A bank statement carrying a negative
    // ledger balance is a borrowing product, not a deposit account.
    if (typeof balance === 'number' && balance < 0) return 'loc';
    return 'chequing';
}

/**
 * Parse an OFX/QBO/QFX file into one entry per statement.
 * @returns {Array<{accountId,accountNumber,accountName,accountType,bank,
 *                  currency,balance,balanceAsOf,dtStart,dtEnd,transactions}>}
 */
export function parseOFX(text, fileName = '') {
    if (!text || !isOFXContent(text)) return [];
    const bank = detectInstitution(text);
    const statements = splitStatements(text);
    const seenNames = new Map();

    return statements.map((st, sIdx) => {
        const { kind, body } = st;
        const acctId = leaf(body, 'ACCTID');
        const currency = leaf(body, 'CURDEF') || 'CAD';

        const balRaw = (body.match(/<LEDGERBAL>([\s\S]*?)(?:<\/LEDGERBAL>|<AVAILBAL>|$)/i) || [])[1] || '';
        const balance = parseAmount(leaf(balRaw, 'BALAMT'));
        const balanceAsOf = parseOFXDate(leaf(balRaw, 'DTASOF'));

        const tranList = (body.match(/<BANKTRANLIST>([\s\S]*?)(?:<\/BANKTRANLIST>|<LEDGERBAL>|$)/i) || [])[1] || body;
        const dtStart = parseOFXDate(leaf(tranList, 'DTSTART'));
        const dtEnd = parseOFXDate(leaf(tranList, 'DTEND'));

        const transactions = splitTransactions(tranList).map((tb, i) => {
            const name = leaf(tb, 'NAME');
            const memo = leaf(tb, 'MEMO');
            const payee = leaf(tb, 'PAYEE');
            // NAME is the merchant; MEMO often repeats the cardholder name
            // (Amex) so only append it when it adds information.
            let description = [name || payee, memo].filter(Boolean)
                .filter((v, idx, arr) => idx === 0 || !arr[0].toUpperCase().includes(v.toUpperCase()))
                .join(' ')
                .replace(/\s+/g, ' ')
                .trim();
            if (!description) description = leaf(tb, 'TRNTYPE') || 'Transaction';

            const amount = parseAmount(leaf(tb, 'TRNAMT'));
            return {
                date: parseOFXDate(leaf(tb, 'DTPOSTED')),
                description,
                // TRNAMT is already signed by the issuer: negative = money out.
                amount: Number.isFinite(amount) ? amount : 0,
                fitid: leaf(tb, 'FITID'),
                trnType: leaf(tb, 'TRNTYPE'),
                checkNum: leaf(tb, 'CHECKNUM'),
                index: i,
            };
        }).filter(t => t.date && Number.isFinite(t.amount));

        const accountType = classify(kind, body, acctId, transactions, balance);

        // Human-readable name; disambiguate if two accounts collapse to one label.
        const typeLabel = { chequing: 'Chequing', savings: 'Savings', credit: 'Credit Card',
                            loc: 'Loan / LOC', investment: 'Investment' }[accountType] || 'Account';
        const tail = last4(acctId);
        let accountName = [bank, typeLabel, tail ? `••${tail}` : ''].filter(Boolean).join(' ');
        if (seenNames.has(accountName)) {
            const n = seenNames.get(accountName) + 1;
            seenNames.set(accountName, n);
            accountName = `${accountName} (${n})`;
        } else {
            seenNames.set(accountName, 1);
        }

        transactions.sort((a, b) => a.date.localeCompare(b.date));

        return {
            statementIndex: sIdx,
            accountNumber: acctId,
            accountName,
            accountType,
            bank,
            currency,
            balance: Number.isFinite(balance) ? balance : undefined,
            balanceAsOf,
            dtStart,
            dtEnd,
            transactions,
        };
    }).filter(s => s.transactions.length > 0);
}
