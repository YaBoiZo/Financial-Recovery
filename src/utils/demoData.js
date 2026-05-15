import { categorize } from './categories';

export function generateDemoData() {
    const CH = 'acc-demo-chq';
    const VI = 'acc-demo-visa';
    const accts = [
        { id: CH, fileName: 'td-chequing.csv', accountName: 'TD Chequing', accountType: 'chequing' },
        { id: VI, fileName: 'td-visa.csv',     accountName: 'TD Visa',     accountType: 'credit'   },
    ];
    let idx = 0;
    const txs = [];
    const add = (accountId, date, description, amount) =>
        txs.push({ id: `demo-${idx++}`, date, description, amount: Math.round(Number(amount) * 100) / 100, category: categorize(description), accountId });

    for (let mo = 1; mo <= 12; mo++) {
        const m = String(mo).padStart(2, '0');
        const y = '2025';
        const d = (day) => `${y}-${m}-${String(Math.min(day, 28)).padStart(2, '0')}`;
        // Pseudorandom variation per month (deterministic)
        const wobble = (base, lo, hi) => base + lo + ((mo * 7 + 3) % (hi - lo + 1));

        // ── CHEQUING INCOME ──
        add(CH, d(1),  'REDPATH SUGAR PAYROLL DEPOSIT', 2100);
        add(CH, d(15), 'REDPATH SUGAR PAYROLL DEPOSIT', 2100);

        // ── HOUSING ──
        add(CH, d(1), 'TSCC RENT PAYMENT', -1650);

        // ── FIXED BILLS ──
        add(CH, d(5),  'PAFCO INS MONTHLY',      -185);
        add(CH, d(10), 'ROGERS WIRELESS BILL',    -65);
        add(CH, d(14), 'METERGY SOLUTIONS EZ-PAY',-90);

        // ── SUBSCRIPTIONS ──
        add(CH, d(8),  'NETFLIX.COM',      -20.99);
        add(CH, d(8),  'SPOTIFY',          -10.99);
        add(CH, d(12), 'AMAZON PRIME',     -9.99);
        add(CH, d(20), 'ADOBE',            -29.99);
        if (mo >= 3) add(CH, d(22), 'YOUTUBE PREMIUM', -13.99);
        if (mo >= 6) add(CH, d(3),  'DISNEY+',         -14.99);

        // ── GROCERIES ──
        add(CH, d(4),  'SOBEYS STORE #1234', -wobble(280, 0, 70));
        add(CH, d(19), 'FOOD BASICS #567',   -wobble(140, 0, 50));

        // ── COFFEE / QUICK SERVICE ──
        add(CH, d(2),  'TIM HORTON S #8920', -6.75);
        add(CH, d(9),  'TIM HORTON S #8920', -8.25);
        add(CH, d(16), 'TIM HORTON S #8920', -7.50);
        add(CH, d(23), 'TIM HORTON S #8920', -9.00);
        if (mo % 2 === 0) add(CH, d(11), 'STARBUCKS #9087', -12.50);

        // ── TRANSPORT ──
        add(CH, d(1),  'PRESTO TRANSIT',  -150);
        add(CH, d(7),  'ESSO #00234',     -wobble(72, 0, 30));
        add(CH, d(21), 'ESSO #00234',     -wobble(68, 0, 28));
        if (mo % 3 === 0) add(CH, d(15), '407-ETR TOLL', -wobble(24, 0, 18));

        // ── RESTAURANTS (chequing) ──
        add(CH, d(6),  'SHAWARMA KING',          -22.50);
        add(CH, d(13), "OSMOW'S SHAWARMA",        -18.75);
        add(CH, d(20), 'PIZZA HUT CANADA',        -35.00);
        add(CH, d(25), 'SKIPTHEDISHES',           -wobble(38, 0, 22));
        if (mo % 2 === 1) add(CH, d(27), "MARY BROWN'S CHICKEN", -17.50);

        // ── TRANSFER TO VISA ──
        add(CH, d(28), 'TO:TD C/C',  -wobble(850, 0, 200));

        // ── VISA SHOPPING ──
        add(VI, d(3),  'AMAZON.CA MARKETPLACE', -wobble(68, 0, 60));
        add(VI, d(11), 'WAL-MART CANADA',        -wobble(90, 0, 55));
        if (mo % 2 === 0) add(VI, d(17), 'DOLLARAMA #456', -wobble(18, 0, 14));

        // ── VISA ENTERTAINMENT ──
        add(VI, d(14), 'CINEPLEX ODEON', -32.50);
        if (mo % 3 === 0) add(VI, d(16), 'STEAM PURCHASE', -wobble(28, 0, 30));

        // ── VISA FOOD ──
        add(VI, d(17), "MCDONALD'S #3241", -wobble(13, 0, 8));
        add(VI, d(22), 'UBER EATS',         -wobble(38, 0, 22));
        if (mo % 2 === 1) add(VI, d(26), 'DOORDASH', -wobble(32, 0, 18));

        // ── VISA HEALTHCARE ──
        add(VI, d(19), 'SHOPPERS DRUG MART', -wobble(42, 0, 30));

        // ── VISA PAYMENT (Transfer) ──
        add(VI, d(28), 'TFR-FR TD CHEQUING', wobble(850, 0, 200));
    }

    // ─── One-off / Seasonal ───
    // Summer travel
    add(CH, '2025-07-10', 'AIR CAN BOOKING',          -680);
    add(CH, '2025-07-11', 'AIRBNB RESERVATION',       -520);
    add(VI, '2025-07-13', 'CA WONDERLAND',             -138);
    add(VI, '2025-07-15', 'CLIFTON HILL ATTRACTION',  -92);

    // Back to school
    add(CH, '2025-09-05', 'CENTENNIAL COLL TUITION',  -1200);
    add(CH, '2025-09-10', 'OSAP REPAYMENT',            -200);
    add(VI, '2025-09-03', 'STAPLES CANADA',            -185);

    // Black Friday / Holiday
    add(VI, '2025-11-28', 'AMAZON.CA MARKETPLACE',    -420);
    add(VI, '2025-12-10', 'BEST BUY CANADA',           -299);
    add(VI, '2025-12-19', 'WAL-MART CANADA',           -195);
    add(CH, '2025-12-20', 'SOBEYS STORE #1234',        -380);

    // Healthcare
    add(VI, '2025-02-14', 'TRILLIUM HEALTH DENTAL',   -280);
    add(VI, '2025-08-20', 'VOGUE OPTIC GLASSES',       -340);

    // Charity / Donations
    add(CH, '2025-03-15', 'LAUNCHGOOD CAMPAIGN',       -50);
    add(CH, '2025-06-20', 'MUSLIM ASSOCIAT DONATION',  -100);
    add(CH, '2025-11-25', 'LAUNCHGOOD CAMPAIGN',       -75);

    // Refunds / Extra income
    add(CH, '2025-04-15', 'PAFCO INS REFUND',          215);
    add(VI, '2025-06-10', 'AMAZON.CA REFUND',           45);
    add(CH, '2025-05-01', 'E-TRANSFER DEPOSIT FREELANCE', 800);
    add(CH, '2025-10-01', 'E-TRANSFER DEPOSIT FREELANCE', 650);

    // ATM
    add(CH, '2025-03-08', 'ATM W/D TD BANK', -200);
    add(CH, '2025-07-05', 'ATM W/D TD BANK', -200);

    return { accounts: accts, transactions: txs };
}
