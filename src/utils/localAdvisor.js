export function localAdvisor(question, data) {
    const q = question.toLowerCase();
    const { summary, categoryData, debts, totalDebtBalance, totalDebtPayments, healthScore, savingsData, priorityStack, wins, runway } = data;
    const fmt = (n) => (Number(n) || 0).toLocaleString('en-CA', { style: 'currency', currency: 'CAD' });

    // Helper: top spending categories
    const topCats = [...(categoryData || [])].sort((a, b) => b.monthly - a.monthly).slice(0, 3);
    const highRateDebts = (debts || []).filter(d => Number(d.interestRate) >= 8 && Number(d.amount) > 0).sort((a, b) => Number(b.interestRate) - Number(a.interestRate));
    const savingsRate = summary.monthlyIncome > 0 ? ((summary.monthlyNet / summary.monthlyIncome) * 100) : 0;
    const dti = healthScore?.dti || 0;

    // ── REPORT: Comprehensive health report
    if (q.includes('report') || q.includes('health report') || q.includes('financial health') || q.includes('overview') || q.includes('comprehensive')) {
        const score = healthScore?.score || 0;
        const label = healthScore?.label || 'Unknown';
        const netPositive = summary.monthlyNet >= 0;
        const sections = [];

        sections.push(`## Your Financial Health Score: ${score}/100 — ${label}`);
        sections.push(netPositive
            ? `You're earning ${fmt(summary.monthlyIncome)}/mo and spending ${fmt(summary.monthlySpending)}/mo — that leaves **${fmt(summary.monthlyNet)} surplus every month**. That's a real foundation to build on.`
            : `You're earning ${fmt(summary.monthlyIncome)}/mo but spending ${fmt(summary.monthlySpending)}/mo — a **${fmt(Math.abs(summary.monthlyNet))}/mo shortfall**. Let's fix that.`);

        sections.push(`\n## Top 3 Things To Work On`);
        if (!netPositive) sections.push(`- **Close the gap first** — you need to find ${fmt(Math.abs(summary.monthlyNet))}/mo in cuts or extra income before anything else compounds.`);
        if (highRateDebts.length > 0) sections.push(`- **High-interest debt** — ${highRateDebts[0].name} at ${highRateDebts[0].interestRate}% is costing you money every single day. This should be your primary debt target.`);
        if (topCats.length > 0) sections.push(`- **${topCats[0].name}** is your biggest expense at ${fmt(topCats[0].monthly)}/mo (${topCats[0].pct?.toFixed(0)}% of spending). Even a 20% cut saves ${fmt(topCats[0].monthly * 0.2)}/mo.`);
        if (savingsRate < 10 && netPositive) sections.push(`- **Savings rate is ${savingsRate.toFixed(0)}%** — the goal is 15–20%. Automate a transfer on payday to make savings happen before you can spend.`);

        if (totalDebtBalance > 0) {
            sections.push(`\n## Debt Strategy`);
            if (highRateDebts.length > 0) {
                sections.push(`Use the **avalanche method** — pay minimums on everything, throw every extra dollar at ${highRateDebts[0].name} (${highRateDebts[0].interestRate}% APR). This saves the most interest.`);
            } else {
                sections.push(`Your debts appear to be lower-interest — consider the **snowball method** (smallest balance first) for motivation, or avalanche (highest rate first) to minimize total interest.`);
            }
        }

        sections.push(`\n## Savings Capacity`);
        if (savingsData.canSave > 0) {
            sections.push(`You can save approx **${fmt(savingsData.canSave)}/mo**. 3-month emergency fund target: ${fmt(savingsData.emergencyTarget3)} (${savingsData.monthsTo3 === Infinity ? 'n/a' : savingsData.monthsTo3 + ' months away'}). Start here — it stops small emergencies from becoming new debt.`);
        } else {
            sections.push(`Right now savings capacity is limited. Closing the monthly gap is step one. Even ${fmt(50)}/mo adds up — ${fmt(600)} in a year.`);
        }

        sections.push(`\n## Your Next 3 Actions`);
        sections.push(`1. **This week** — log in here daily for 5 minutes. Awareness alone reduces spending.`);
        sections.push(`2. **This month** — set up an automatic transfer of ${fmt(Math.max(50, savingsData.canSave * 0.5))}/mo to a separate savings account on payday.`);
        sections.push(highRateDebts.length > 0
            ? `3. **Ongoing** — put every extra dollar toward ${highRateDebts[0].name}. At ${highRateDebts[0].interestRate}%, it's the highest guaranteed return available to you.`
            : `3. **Ongoing** — review your top spending category (${topCats[0]?.name || 'Food & Dining'}) and set a monthly budget cap.`);

        return sections.join('\n');
    }

    // ── SPENDING / REDUCE
    if (q.includes('spending') || q.includes('reduce') || q.includes('cut') || q.includes('save more') || q.includes('budget')) {
        const lines = [`## Where Your Money Is Going\n`];
        topCats.forEach(c => {
            lines.push(`- **${c.name}**: ${fmt(c.monthly)}/mo — cutting 25% saves ${fmt(c.monthly * 0.25)}/mo`);
        });
        lines.push(`\n## Quick Wins`);
        lines.push(`- Review all subscriptions (Subscriptions tab) — cancel anything you haven't used in 30 days`);
        lines.push(`- Set a weekly cash limit for food & entertainment so spending becomes visible before it happens`);
        lines.push(`- Delay non-essential purchases by 48 hours — impulse spending drops dramatically`);
        if (summary.monthlyNet < 0) lines.push(`\n⚠️ Your spending exceeds income by ${fmt(Math.abs(summary.monthlyNet))}/mo — this is the priority to fix.`);
        return lines.join('\n');
    }

    // ── DEBT
    if (q.includes('debt') || q.includes('payoff') || q.includes('loan') || q.includes('credit card') || q.includes('interest')) {
        if (debts.length === 0 && totalDebtBalance === 0) return `You haven't added any debts yet. Head to the **Debts** tab to enter your balances, rates, and payments — then I can give you a personalized payoff plan.`;
        const lines = [`## Your Debt Payoff Plan\n`];
        lines.push(`**Total debt: ${fmt(totalDebtBalance)}** · Monthly payments: ${fmt(totalDebtPayments)}`);
        if (highRateDebts.length > 0) {
            lines.push(`\n### Avalanche Method (Saves Most Money)`);
            lines.push(`Target ${highRateDebts[0].name} first — at ${highRateDebts[0].interestRate}% APR it's costing you the most. Pay minimums on the rest.`);
            lines.push(`\nOrder of attack:`);
            highRateDebts.forEach((d, i) => lines.push(`${i + 1}. ${d.name} — ${fmt(d.amount)} at ${d.interestRate}%`));
        } else {
            lines.push(`\nYour debts look manageable in terms of interest rate. Consider the **snowball method** — pay off smallest balance first for the psychological momentum.`);
        }
        lines.push(`\n**Every extra ${fmt(100)}/mo** applied to your highest-rate debt accelerates payoff significantly.`);
        return lines.join('\n');
    }

    // ── SAVINGS
    if (q.includes('sav') || q.includes('emergency') || q.includes('tfsa') || q.includes('rrsp') || q.includes('invest')) {
        const lines = [`## Building Your Safety Net\n`];
        lines.push(`**Emergency fund targets:**`);
        lines.push(`- 1-month: ${fmt(summary.monthlySpending)} — starter buffer`);
        lines.push(`- 3-month: ${fmt(savingsData.emergencyTarget3)} — covers most emergencies`);
        lines.push(`- 6-month: ${fmt(savingsData.emergencyTarget6)} — full safety net`);
        if (savingsData.canSave > 0) {
            lines.push(`\nAt your current savings capacity of ${fmt(savingsData.canSave)}/mo:`);
            lines.push(`- 3-month fund: ${savingsData.monthsTo3 === Infinity ? 'increase savings rate first' : savingsData.monthsTo3 + ' months'}`);
            lines.push(`- 6-month fund: ${savingsData.monthsTo6 === Infinity ? 'increase savings rate first' : savingsData.monthsTo6 + ' months'}`);
        }
        lines.push(`\n**Where to keep it:** HISA (High Interest Savings Account) or TFSA. Keeps it accessible but earns interest. Don't invest emergency funds — you need them liquid.`);
        if (totalDebtBalance > 0 && highRateDebts.length > 0) {
            lines.push(`\n**Note:** With ${highRateDebts[0].interestRate}% debt active, build a $1,000 buffer first, then focus on debt before growing savings — the math favours debt payoff.`);
        }
        return lines.join('\n');
    }

    // ── HEALTH SCORE
    if (q.includes('score') || q.includes('health') || q.includes('rating') || q.includes('how am i doing')) {
        return `## Financial Health Score: ${healthScore?.score || 0}/100 — ${healthScore?.label || 'Calculating...'}

**What goes into it:**
- **Cash flow** (35%) — are you earning more than you spend? You're at ${summary.monthlyNet >= 0 ? `+${fmt(summary.monthlyNet)}/mo` : `${fmt(summary.monthlyNet)}/mo`}
- **Savings rate** (25%) — target is 15%+. Yours: ${savingsRate.toFixed(0)}%
- **Debt load** (25%) — debt-to-income ratio. Yours: ${dti.toFixed(0)}% (under 15% is healthy)
- **Diversity** (15%) — having multiple accounts and data sources

**To improve your score:**
${savingsRate < 15 ? `- Increase savings rate to 15% — add ${fmt(summary.monthlyIncome * 0.15 - Math.max(0, summary.monthlyNet))}/mo to savings\n` : '- Savings rate is solid ✓\n'}${dti > 20 ? `- Reduce debt payments (DTI too high at ${dti.toFixed(0)}%) — paying off debt will drop this\n` : '- Debt load is manageable ✓\n'}${summary.monthlyNet < 0 ? `- Close the spending gap — you need to earn more or spend less by ${fmt(Math.abs(summary.monthlyNet))}/mo\n` : '- Positive cash flow ✓\n'}`;
    }

    // ── DEFAULT / GENERAL
    const netLine = summary.monthlyNet >= 0
        ? `You have a ${fmt(summary.monthlyNet)}/mo surplus — that's real money to work with.`
        : `There's a ${fmt(Math.abs(summary.monthlyNet))}/mo shortfall to close — but it's fixable.`;

    return `## Here's Where Things Stand\n\n${netLine}

**Income:** ${fmt(summary.monthlyIncome)}/mo · **Spending:** ${fmt(summary.monthlySpending)}/mo · **Net:** ${fmt(summary.monthlyNet)}/mo
**Total debt:** ${fmt(totalDebtBalance)} · **Savings capacity:** ${fmt(savingsData.canSave)}/mo

${wins.length > 0 ? `**What's going well:** ${wins.map(w => w.text).join('; ')}\n\n` : ''}Try asking me:
- "How can I reduce my spending?"
- "What's the best debt payoff strategy?"
- "Am I saving enough?"
- "Generate my financial health report"`;
}
