export function detectAccountType(fileName, contentSample = '') {
    const f = fileName.toLowerCase();
    const c = contentSample.toLowerCase();
    const h = c.split('\n')[0] || '';   // first line (header row)

    // Filename-based (most reliable when present)
    if (/credit|visa|mastercard|\bmc\b|amex|card/.test(f)) return 'credit';
    if (/sav|tfsa|hisa|hfsa|fhsa/.test(f)) return 'savings';
    if (/invest|rrsp|rrif|brokerage|portfolio/.test(f)) return 'investment';
    if (/loc|line.of.credit|heloc|credit.line/.test(f)) return 'loc';
    if (/mortgage|mtg/.test(f)) return 'mortgage';
    if (/vehicle|car.loan|auto.loan|lease/.test(f)) return 'vehicle';
    if (/rental|rent.income/.test(f)) return 'rental';

    // Header-row detection — column names are very reliable
    // Debit + Credit columns without a Balance column → credit card (CIBC pattern)
    if (/\bdebit\b/.test(h) && /\bcredit\b/.test(h) && !/balance/.test(h)) return 'credit';
    // "Statement Balance" / "Payment Due" in first ~500 chars → credit card
    if (/statement balance|payment due|cash advance|minimum payment|purchase interest/.test(c.slice(0, 500))) return 'credit';
    // Savings keywords in content
    if (/savings account|ssv frm|pts frm/.test(c)) return 'savings';
    // RBC credit card: account type column value will say "credit card" somewhere early
    if (/credit card/.test(c.slice(0, 300))) return 'credit';

    return 'chequing';
}

// Detect the bank and CSV format from filename + raw text (first few lines)
export function detectBankFormat(fileName, rawText) {
    const fn = fileName.toLowerCase();
    const lines = rawText.split('\n').slice(0, 3);
    const h = lines[0].replace(/"/g, '').toLowerCase().trim();

    // TD Bank — headerless: first field of line 1 is a date value
    if (/^(\d{4}-\d{2}-\d{2}|\d{1,2}\/\d{1,2}\/\d{4})/.test(lines[0].replace(/"/g, '').trim())) {
        return { bank: 'TD', format: 'headerless' };
    }
    // RBC — "Account Type,Account Number,Transaction Date,...,Description 1,Description 2,CAD$,USD$"
    if (h.includes('transaction date') && (h.includes('description 1') || h.includes('cad$'))) {
        return { bank: 'RBC', format: 'rbc' };
    }
    if (/\brbc\b|royal bank/.test(fn)) return { bank: 'RBC', format: 'rbc' };
    // Scotiabank — "Date,Description,Withdrawals,Deposits,Total Balance"
    if (h.includes('withdrawals') && h.includes('deposits') && h.includes('total balance')) {
        return { bank: 'Scotia', format: 'wd' };
    }
    if (/\bscotia\b|scotiabank/.test(fn)) return { bank: 'Scotia', format: 'wd' };
    // BMO — "Date,Description,Withdrawals ($),Deposits ($)" (no Total Balance)
    if (h.includes('withdrawals') && h.includes('deposits')) {
        return { bank: 'BMO', format: 'wd' };
    }
    if (/\bbmo\b|bank of montreal/.test(fn)) return { bank: 'BMO', format: 'wd' };
    // CIBC — "Date,Description,Debit,Credit" (short, ≤5 cols)
    if (h.includes('debit') && h.includes('credit') && h.split(',').length <= 6) {
        return { bank: 'CIBC', format: 'dc' };
    }
    if (/\bcibc\b/.test(fn)) return { bank: 'CIBC', format: 'dc' };
    // Tangerine — "Date,Transaction Description,Name,Memo,Amount"
    if (h.includes('transaction description') && h.includes('memo')) {
        return { bank: 'Tangerine', format: 'generic' };
    }
    if (/tangerine/.test(fn)) return { bank: 'Tangerine', format: 'generic' };
    // EQ Bank — "Date,Payee/Description,Debit,Credit,Balance"
    if (/\beq bank\b|eqbank/.test(fn)) return { bank: 'EQ Bank', format: 'dc' };
    // Simplii / National Bank / Meridian — filename hints
    if (/simplii/.test(fn)) return { bank: 'Simplii', format: 'generic' };
    if (/national bank|nbfc/.test(fn)) return { bank: 'National Bank', format: 'generic' };
    if (/meridian/.test(fn)) return { bank: 'Meridian', format: 'generic' };
    if (/\btd\b/.test(fn)) return { bank: 'TD', format: 'headerless' };

    return { bank: '', format: 'generic' };
}

export function guessAccountName(fileName, bank = '') {
    const fn = fileName.replace(/\.(csv|txt|ofx|qbo|qfx|pdf)$/i, '');
    // Underscores are word characters, so \bnbc\b never matches "nbc_credit_card".
    // Normalise separators to spaces before any word-boundary test runs.
    const fnL = fn.toLowerCase().replace(/[_.\-]+/g, ' ');

    // Extract bank from filename if not passed in
    if (!bank) {
        if (/\btd\b/.test(fnL)) bank = 'TD';
        else if (/\brbc\b|royal bank/.test(fnL)) bank = 'RBC';
        else if (/\bscotia\b|scotiabank/.test(fnL)) bank = 'Scotia';
        else if (/\bbmo\b/.test(fnL)) bank = 'BMO';
        else if (/\bcibc\b/.test(fnL)) bank = 'CIBC';
        else if (/tangerine/.test(fnL)) bank = 'Tangerine';
        else if (/simplii/.test(fnL)) bank = 'Simplii';
        else if (/\beq bank\b|eqbank/.test(fnL)) bank = 'EQ Bank';
        else if (/national bank|nbfc|\bnbc\b/.test(fnL)) bank = 'National Bank';
        else if (/meridian/.test(fnL)) bank = 'Meridian';
    }

    // Extract account-type label from filename
    let typeLabel = '';
    if (/credit|visa|mastercard|\bmc\b|amex/.test(fnL)) typeLabel = 'Credit Card';
    else if (/sav|tfsa|hisa|fhsa|hfsa/.test(fnL)) typeLabel = 'Savings';
    else if (/invest|rrsp|rrif|brokerage/.test(fnL)) typeLabel = 'RRSP/Invest';
    else if (/\bloc\b|line.of.credit|heloc/.test(fnL)) typeLabel = 'Line of Credit';
    else if (/chq|chequing|checking/.test(fnL)) typeLabel = 'Chequing';

    // Bank exports often carry the account's last digits and/or the holder's
    // name in the filename ("accountactivity_debit_063_Alex_savings").
    // Without them two different savings accounts both come out as "TD Savings"
    // and become impossible to tell apart in the account list.
    const digitTag = (fn.match(/[_\- ](\d{3,7})[_\- ]/) || [])[1] || '';
    const holder = (fn.match(/[_\- ]([A-Z][a-z]{2,15})[_\- ]/) || [])[1] || '';
    const suffix = [holder, digitTag ? `\u2022\u2022${digitTag}` : ''].filter(Boolean).join(' ');

    if (bank && typeLabel) return [bank, typeLabel, suffix].filter(Boolean).join(' ');
    if (bank) return [bank, 'Account', suffix].filter(Boolean).join(' ');

    // Fallback: prettify the filename itself
    return fn.replace(/[_\-.]+/g, ' ').replace(/\b\w/g, c => c.toUpperCase()).trim();
}

export async function extractPDFText(file) {
    try {
        const pdfjsLib = await import('pdfjs-dist');
        pdfjsLib.GlobalWorkerOptions.workerSrc = new URL('pdfjs-dist/build/pdf.worker.mjs', import.meta.url).href;
        const arrayBuffer = await file.arrayBuffer();
        const pdf = await pdfjsLib.getDocument({ data: arrayBuffer, enableXfa: true }).promise;
        let text = '';
        for (let i = 1; i <= Math.min(pdf.numPages, 10); i++) {
            const page = await pdf.getPage(i);
            const content = await page.getTextContent();
            // Group items by Y position using a 4pt tolerance bucket so that items on
            // the same visual row (but with slightly different baselines) stay together.
            const lineMap = {};
            content.items.forEach(item => {
                const y = Math.round(item.transform[5] / 4) * 4;
                if (!lineMap[y]) lineMap[y] = [];
                lineMap[y].push({ x: item.transform[4], str: item.str });
            });
            const sortedYs = Object.keys(lineMap).map(Number).sort((a, b) => b - a);
            sortedYs.forEach(y => {
                const row = lineMap[y].sort((a, b) => a.x - b.x).map(it => it.str).join(' ').trim();
                if (row) text += row + '\n';
            });
        }
        // ADP and some other payroll portals use XFA/image-layer PDFs where selectable
        // text is absent or minimal. If we got very little text, fall back to rendering
        // each page to canvas and running OCR on the image.
        if (text.replace(/\s/g, '').length < 150) {
            text = await extractPDFViaOCR(pdf);
        }
        return text;
    } catch(e) { return ''; }
}

export async function extractPDFViaOCR(pdf) {
    try {
        const { createWorker } = await import('tesseract.js');
        const worker = await createWorker('eng');
        let text = '';
        for (let i = 1; i <= Math.min(pdf.numPages, 3); i++) {
            const page = await pdf.getPage(i);
            // Render at 2× scale for better OCR accuracy
            const viewport = page.getViewport({ scale: 2.0 });
            const canvas = document.createElement('canvas');
            canvas.width = viewport.width;
            canvas.height = viewport.height;
            await page.render({ canvasContext: canvas.getContext('2d'), viewport }).promise;
            const blob = await new Promise(res => canvas.toBlob(res, 'image/png'));
            const url = URL.createObjectURL(blob);
            const { data: { text: pageText } } = await worker.recognize(url);
            URL.revokeObjectURL(url);
            text += pageText + '\n';
        }
        await worker.terminate();
        return text;
    } catch(e) { return ''; }
}

export async function extractImageText(file) {
    try {
        const { createWorker } = await import('tesseract.js');
        const worker = await createWorker('eng');
        const url = URL.createObjectURL(file);
        const { data: { text } } = await worker.recognize(url);
        await worker.terminate();
        URL.revokeObjectURL(url);
        return text;
    } catch(e) { return ''; }
}

export function parsePaystubText(rawText) {
    const lines = rawText.split(/\r?\n/).map(l => l.trim()).filter(l => l.length > 0);

    const extractAmounts = (str) => {
        const amounts = [];
        let m;
        const re = /\$?\s*([\d,]+\.\d{2})/g;
        while ((m = re.exec(str)) !== null) {
            const v = parseFloat(m[1].replace(/,/g, ''));
            if (v > 0) amounts.push(v);
        }
        return amounts;
    };

    const findByKeyword = (keywords) => {
        for (let i = 0; i < lines.length; i++) {
            const lineLower = lines[i].toLowerCase();
            if (keywords.some(kw => lineLower.includes(kw))) {
                // Collect amounts from this line and the next 2
                const combined = lines.slice(i, i + 3).join(' ');
                const amounts = extractAmounts(combined);
                if (amounts.length > 0) return { current: amounts[0], ytd: amounts[amounts.length - 1] };
            }
        }
        return { current: 0, ytd: 0 };
    };

    // Also try scanning adjacent lines for amounts when a keyword row has none
    const findByKeywordFlex = (keywords) => {
        const result = findByKeyword(keywords);
        if (result.current > 0) return result;
        // Check if keyword appears and amounts are on prev or next line
        for (let i = 0; i < lines.length; i++) {
            const lineLower = lines[i].toLowerCase();
            if (keywords.some(kw => lineLower.includes(kw))) {
                const window = lines.slice(Math.max(0, i - 1), i + 4).join(' ');
                const amounts = extractAmounts(window);
                if (amounts.length > 0) return { current: amounts[0], ytd: amounts[amounts.length - 1] };
            }
        }
        return { current: 0, ytd: 0 };
    };

    const grossPay    = findByKeywordFlex(['gross pay', 'gross earnings', 'total gross', 'regular earnings', 'base pay', 'gross wages', 'total earnings', 'regular pay', 'gross salary', 'earnings gross', 'current gross']);
    const netPay      = findByKeywordFlex(['net pay', 'net amount', 'take home', 'take-home', 'net wages', 'net deposit', 'direct deposit', 'amount deposited', 'net cheque', 'total net', 'your deposit']);
    const federalTax  = findByKeywordFlex(['federal tax', 'federal income tax', 'fed tax', 'can fed', 'income tax federal', 'cit federal', 'fed income', 'tax federal', 'income tax - fed', 'income tax-fed']);
    const provTax     = findByKeywordFlex(['provincial tax', 'provincial income tax', 'prov tax', 'on tax', 'bc tax', 'ab tax', 'qc tax', 'income tax provincial', 'prov income', 'income tax - prov', 'income tax-prov', 'tax ontario', 'tax alberta', 'tax bc']);
    const cpp         = findByKeywordFlex(['cpp contribution', 'canada pension', 'cpp employee', 'cpp2', 'c.p.p.', ' cpp ', 'cpp-employee', 'cpp contributions']);
    const ei          = findByKeywordFlex(['ei premium', 'employment insurance', 'e.i. premium', 'ei employee', 'e.i.', ' ei ', 'ei-employee', 'ei premiums']);
    const rrsp        = findByKeywordFlex(['rrsp', 'rsp contribution', 'group rrsp', 'rrsp deduction', 'rsp deduction']);
    const benefits    = findByKeywordFlex(['health benefit', 'dental', 'group benefit', 'medical premium', 'life insurance', 'extended health', 'benefit deduction']);
    const other       = findByKeywordFlex(['union dues', 'parking deduction', 'garnishment', 'union due']);

    // Employer name — first short all-caps line in top 12 lines
    let employerName = '';
    for (let i = 0; i < Math.min(12, lines.length); i++) {
        const l = lines[i];
        if (l.length >= 3 && l.length <= 60 && l === l.toUpperCase() && /[A-Z]/.test(l) && !/^\d/.test(l) && !/PAY|STUB|PERIOD|DATE|SLIP/.test(l)) {
            employerName = l; break;
        }
    }

    // Pay date — first date-like string near "pay date" or "period end"
    let payDate = '';
    const dateRe = /(\d{4}[-\/]\d{2}[-\/]\d{2}|\d{2}[-\/]\d{2}[-\/]\d{4})/;
    for (const l of lines.slice(0, 25)) {
        if (/pay.?date|payment.?date|cheque.?date|period.?end|pay period/i.test(l)) {
            const dm = l.match(dateRe); if (dm) { payDate = dm[0]; break; }
        }
    }
    if (!payDate) { const dm = lines.slice(0, 10).join(' ').match(dateRe); if (dm) payDate = dm[0]; }

    // Pay frequency
    let payFrequency = 'biweekly';
    const fullText = rawText.toLowerCase();
    if (/semi.?monthly|twice.?month|2x.?month/.test(fullText)) payFrequency = 'semimonthly';
    else if (/bi.?weekly|every.?two.?week|every.?2.?week/.test(fullText)) payFrequency = 'biweekly';
    else if (/\bweekly\b/.test(fullText)) payFrequency = 'weekly';
    else if (/\bmonthly\b/.test(fullText)) payFrequency = 'monthly';

    return {
        employerName,
        payDate,
        payFrequency,
        grossPay:     grossPay.current,
        netPay:       netPay.current,
        federalTax:   federalTax.current,
        provincialTax: provTax.current,
        cpp:          cpp.current,
        ei:           ei.current,
        rrsp:         rrsp.current,
        benefits:     benefits.current,
        otherDeductions: other.current,
        ytdGross:     grossPay.ytd,
        ytdCpp:       cpp.ytd,
        ytdEi:        ei.ytd,
        ytdFedTax:    federalTax.ytd,
    };
}

export function extractFinancialDataFromImage(text) {
    // Detect account / debt type
    let accountType = 'unknown';
    if (/mortgage|amortization|maturity date|home (loan|equity)|heloc/i.test(text)) accountType = 'mortgage';
    else if (/student loan|osap|nslsc|education loan|student line/i.test(text)) accountType = 'student_loan';
    else if (/auto loan|vehicle loan|car (loan|payment)|auto (loan|finance)/i.test(text)) accountType = 'vehicle';
    else if (/line of credit|\bloc\b|personal loan|heloc|credit line/i.test(text)) accountType = 'loc';
    else if (/savings|tfsa|hisa|gic|high.interest/i.test(text)) accountType = 'savings';
    else if (/chequing|checking/i.test(text)) accountType = 'chequing';

    // Extract dollar amounts with surrounding context
    const amtRe = /([^\n$]{0,50})\$\s*([\d,]+\.?\d{0,2})/g;
    const amountContexts = [];
    let m;
    while ((m = amtRe.exec(text)) !== null) {
        const val = parseFloat(m[2].replace(/,/g, ''));
        if (val > 0) amountContexts.push({ context: m[1].toLowerCase(), value: val });
    }

    // Balance
    let balance = null;
    const balCtx = amountContexts.find(a => /balance|outstanding|principal|owing|remaining|amount owed|current/i.test(a.context));
    if (balCtx) balance = balCtx.value;
    else if (amountContexts.length > 0) balance = Math.max(...amountContexts.map(a => a.value));

    // Interest rate
    let interestRate = null;
    const rateM = text.match(/(?:interest\s*rate|annual\s*rate|apr|rate)[^%\d]{0,20}([\d.]+)\s*%/i)
        || text.match(/([\d.]+)\s*%\s*(?:per annum|p\.a\.|annual|interest)/i)
        || text.match(/([\d]+\.\d+)\s*%/);
    if (rateM) interestRate = parseFloat(rateM[1]);

    // Monthly payment
    let monthlyPayment = null;
    const payCtx = amountContexts.find(a => /payment|monthly|regular|minimum|installment|due/i.test(a.context));
    if (payCtx && (!balance || payCtx.value < balance)) monthlyPayment = payCtx.value;

    // Account name
    const nameMap = { mortgage: 'Mortgage', student_loan: 'Student Loan', vehicle: 'Vehicle Loan', loc: 'Line of Credit', savings: 'Savings Account', chequing: 'Chequing Account' };
    let name = nameMap[accountType] || 'Imported Account';
    // Try to find a cleaner name from the image text
    const nameM = text.match(/(?:account name|account:|product name)[:\s]+([A-Za-z][A-Za-z\s]{2,35})/i);
    if (nameM) name = nameM[1].trim();

    const lines = text.split('\n').map(l => l.trim()).filter(l => l.length > 2 && l.length < 80);
    return { accountType, balance, interestRate, monthlyPayment, name, lines: lines.slice(0, 15) };
}

export function detectDocumentType(filename, text) {
    const fn = filename.toLowerCase();
    const t = (text || '').toLowerCase().slice(0, 3000);
    if (/pay.?stub|pay.?slip|gross.?pay|net.?pay|cpp.?deduction|ei.?premium|federal.?tax|provincial.?tax|record.?of.?employment|roe/.test(t) || /paystub|payslip|payroll/.test(fn)) return 'paystub';
    if (/credit.?card|minimum.?payment|statement.?balance|previous.?balance|cash.?advance|visa|mastercard|american.?express/.test(t) || /credit|visa|amex/.test(fn)) return 'credit_card';
    if (/mortgage|principal.?balance|amortization|maturity.?date/.test(t) || /mortgage/.test(fn)) return 'mortgage';
    if (/loan.?balance|personal.?loan|auto.?loan|vehicle.?loan/.test(t) || /loan/.test(fn)) return 'loan';
    if (/chequing|checking|savings.?account|opening.?balance|closing.?balance|deposits|withdrawals/.test(t) || /statement|chequing|savings/.test(fn)) return 'bank_statement';
    return 'unknown';
}
