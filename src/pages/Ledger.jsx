import React from 'react';
import { fmt } from '../utils/format';
import { CATEGORIES } from '../utils/categories';
import { FileText } from 'lucide-react';

const TX_PER_PAGE = 50;

const Ledger = React.memo(function Ledger({
    transactions, accounts, accountBalances,
    txSearch, txCatFilter, txDateFrom, txDateTo, txPage,
    setTxSearch, setTxCatFilter, setTxDateFrom, setTxDateTo, setTxPage, setActiveTab,
    dataRange, transferTxIds
}) {
    if (transactions.length === 0) return (
        <div className="flex flex-col items-center justify-center min-h-[60vh] text-center px-4">
            <FileText size={48} className="text-slate-600 mb-4" />
            <h2 className="text-xl font-bold text-white mb-2">Ledger is Empty</h2>
            <p className="text-slate-400 text-sm max-w-sm mb-4">Import your bank files in My Finances to see every transaction here.</p>
            <button onClick={() => setActiveTab('finances')} className="px-4 py-2 bg-emerald-500 hover:bg-emerald-400 text-black text-sm font-semibold rounded-lg transition-all">Go to My Finances</button>
        </div>
    );

    // Build per-account starting balances (currentBal - sum of all tx)
    const acctStartBals = {};
    accounts.forEach(acc => {
        const txs = transactions.filter(t => t.accountId === acc.id).sort((a, b) => a.date.localeCompare(b.date));
        const currentBal = Number(accountBalances[acc.id]) || 0;
        const sumAll = txs.reduce((s, t) => s + t.amount, 0);
        acctStartBals[acc.id] = currentBal - sumAll;
    });

    // Sort all transactions oldest → newest, assign running balance per account
    const runMap = { ...acctStartBals };
    const allRows = [...transactions]
        .sort((a, b) => { const dc = a.date.localeCompare(b.date); return dc !== 0 ? dc : (a.id || '').localeCompare(b.id || ''); })
        .map(tx => {
            runMap[tx.accountId] = (runMap[tx.accountId] || 0) + tx.amount;
            const acc = accounts.find(a => a.id === tx.accountId);
            return { ...tx, accountName: acc?.accountName || 'Unknown', accountType: acc?.accountType || 'chequing', runningBalance: runMap[tx.accountId] };
        });

    // Filter
    const filtered = allRows.filter(r => {
        if (txSearch && !r.description.toLowerCase().includes(txSearch.toLowerCase()) && !r.accountName.toLowerCase().includes(txSearch.toLowerCase())) return false;
        if (txCatFilter !== 'All' && r.category !== txCatFilter) return false;
        if (txDateFrom && r.date < txDateFrom) return false;
        if (txDateTo && r.date > txDateTo) return false;
        return true;
    });

    const totalPages = Math.ceil(filtered.length / TX_PER_PAGE);
    const paginated = filtered.slice(txPage * TX_PER_PAGE, (txPage + 1) * TX_PER_PAGE);

    // Totals for filtered set
    const filteredDebit = filtered.filter(r => r.amount < 0).reduce((s, r) => s + Math.abs(r.amount), 0);
    const filteredCredit = filtered.filter(r => r.amount > 0).reduce((s, r) => s + r.amount, 0);

    return (
        <div className="space-y-4 animate-fade-in">
            <div className="flex items-center justify-between flex-wrap gap-3">
                <div>
                    <h1 className="text-xl font-bold text-white">Full Ledger</h1>
                    <p className="text-xs text-slate-400 mt-0.5">{filtered.length.toLocaleString()} of {allRows.length.toLocaleString()} entries · all accounts</p>
                </div>
                <div className="flex gap-2 flex-wrap">
                    <input value={txSearch} onChange={e => { setTxSearch(e.target.value); setTxPage(0); }}
                        placeholder="Search…" className="bg-white/5 border border-white/10 rounded-lg px-3 py-1.5 text-sm text-white placeholder-slate-500 focus:outline-none w-40" />
                    <select value={txCatFilter} onChange={e => { setTxCatFilter(e.target.value); setTxPage(0); }}
                        className="bg-white/5 border border-white/10 rounded-lg px-2 py-1.5 text-sm text-slate-300 focus:outline-none">
                        <option value="All">All Categories</option>
                        {CATEGORIES.map(c => <option key={c.name} value={c.name}>{c.name}</option>)}
                    </select>
                    <input type="date" value={txDateFrom} onChange={e => { setTxDateFrom(e.target.value); setTxPage(0); }}
                        className="bg-white/5 border border-white/10 rounded-lg px-2 py-1.5 text-sm text-slate-300 focus:outline-none" />
                    <input type="date" value={txDateTo} onChange={e => { setTxDateTo(e.target.value); setTxPage(0); }}
                        className="bg-white/5 border border-white/10 rounded-lg px-2 py-1.5 text-sm text-slate-300 focus:outline-none" />
                    {(txSearch || txCatFilter !== 'All' || txDateFrom || txDateTo) && (
                        <button onClick={() => { setTxSearch(''); setTxCatFilter('All'); setTxDateFrom(''); setTxDateTo(''); setTxPage(0); }}
                            className="px-3 py-1.5 bg-white/5 hover:bg-white/10 rounded-lg text-xs text-slate-400">Clear</button>
                    )}
                    <button
                        onClick={() => {
                            const headers = ['Date','Description','Account','Category','Debit','Credit','Balance'];
                            const rows = filtered.map(r => [
                                r.date,
                                `"${(r.description||'').replace(/"/g,'""')}"`,
                                `"${(r.accountName||'').replace(/"/g,'""')}"`,
                                r.category,
                                r.amount < 0 ? Math.abs(r.amount).toFixed(2) : '',
                                r.amount > 0 ? r.amount.toFixed(2) : '',
                                r.runningBalance.toFixed(2)
                            ]);
                            const csv = [headers, ...rows].map(r => r.join(',')).join('\n');
                            const blob = new Blob([csv], { type: 'text/csv' });
                            const url = URL.createObjectURL(blob);
                            const a = document.createElement('a'); a.href = url; a.download = 'ledger-export.csv'; a.click();
                            URL.revokeObjectURL(url);
                        }}
                        className="px-3 py-1.5 bg-emerald-500/10 hover:bg-emerald-500/20 border border-emerald-500/25 rounded-lg text-xs text-emerald-400 font-medium transition-all flex items-center gap-1.5">
                        ↓ Export CSV
                    </button>
                </div>
            </div>

            {/* Summary row */}
            <div className="grid grid-cols-3 gap-3">
                {[
                    { label: 'Total Debits', val: filteredDebit, color: 'text-rose-400' },
                    { label: 'Total Credits', val: filteredCredit, color: 'text-emerald-400' },
                    { label: 'Net', val: filteredCredit - filteredDebit, color: filteredCredit - filteredDebit >= 0 ? 'text-emerald-400' : 'text-rose-400' },
                ].map(s => (
                    <div key={s.label} className="glass-card px-4 py-3">
                        <p className="text-[10px] text-slate-500 uppercase tracking-wider mb-1">{s.label}</p>
                        <p className={`text-base font-bold font-mono ${s.color}`}>{fmt(Math.abs(s.val))}</p>
                    </div>
                ))}
            </div>

            {/* Balance Reconciliation Panel */}
            {accounts.length > 0 && (() => {
                const reconcile = accounts.map(acc => {
                    const txs = transactions.filter(t => t.accountId === acc.id);
                    const setBalance = Number(accountBalances[acc.id]);
                    const hasBalance = !isNaN(setBalance) && accountBalances[acc.id] !== undefined && accountBalances[acc.id] !== '';
                    const lastRunning = allRows.filter(r => r.accountId === acc.id).at(-1)?.runningBalance;
                    const diff = hasBalance && lastRunning !== undefined ? lastRunning - setBalance : null;
                    const balanced = diff === null ? null : Math.abs(diff) < 0.005;
                    return { acc, txCount: txs.length, setBalance, lastRunning, diff, balanced, hasBalance };
                }).filter(r => r.txCount > 0 || r.hasBalance);
                const allBalanced = reconcile.every(r => r.balanced !== false);
                const issueCount = reconcile.filter(r => r.balanced === false).length;
                return (
                    <div className="glass-card p-4">
                        <div className="flex items-center gap-2 mb-3">
                            <span className="text-sm">{allBalanced ? '✅' : '⚠️'}</span>
                            <h3 className="text-sm font-semibold text-white">Balance Reconciliation</h3>
                            {!allBalanced && <span className="ml-auto text-[10px] text-rose-400 font-medium">{issueCount} account{issueCount !== 1 ? 's' : ''} out of balance</span>}
                            {allBalanced && <span className="ml-auto text-[10px] text-emerald-400 font-medium">All accounts balanced</span>}
                        </div>
                        <div className="space-y-2">
                            {reconcile.map(({ acc, txCount, setBalance, lastRunning, diff, balanced, hasBalance }) => (
                                <div key={acc.id} className={`flex items-center gap-3 px-3 py-2 rounded-lg border text-xs ${balanced === false ? 'border-rose-500/25 bg-rose-500/5' : balanced === true ? 'border-emerald-500/15 bg-emerald-500/[0.03]' : 'border-white/5 bg-white/[0.02]'}`}>
                                    <div className="flex-1 min-w-0">
                                        <span className="font-medium text-slate-200 truncate block">{acc.accountName}</span>
                                        <span className="text-slate-500">{txCount} transactions</span>
                                    </div>
                                    {hasBalance ? (
                                        <>
                                            <div className="text-right shrink-0">
                                                <p className="text-slate-400 text-[10px]">Set balance</p>
                                                <p className="font-mono text-slate-300">{fmt(setBalance)}</p>
                                            </div>
                                            <div className="text-right shrink-0">
                                                <p className="text-slate-400 text-[10px]">Computed</p>
                                                <p className={`font-mono ${lastRunning !== undefined ? (balanced ? 'text-emerald-400' : 'text-rose-400') : 'text-slate-500'}`}>
                                                    {lastRunning !== undefined ? fmt(lastRunning) : 'No txns'}
                                                </p>
                                            </div>
                                            {diff !== null && Math.abs(diff) >= 0.005 && (
                                                <div className="text-right shrink-0">
                                                    <p className="text-rose-400 text-[10px]">Discrepancy</p>
                                                    <p className="font-mono text-rose-400">{diff > 0 ? '+' : ''}{fmt(diff)}</p>
                                                </div>
                                            )}
                                        </>
                                    ) : (
                                        <span className="text-slate-600 text-[10px] shrink-0">No balance set — go to My Finances</span>
                                    )}
                                </div>
                            ))}
                        </div>
                        {!allBalanced && <p className="text-[10px] text-slate-600 mt-2">Discrepancies may be due to missing transactions, opening balance not matching, or transactions from before the import period.</p>}
                    </div>
                );
            })()}

            {/* Table */}
            <div className="glass-card overflow-hidden">
                <div className="overflow-x-auto">
                    <table className="w-full text-xs">
                        <thead>
                            <tr className="border-b border-white/10 bg-white/[0.02]">
                                <th className="text-left px-3 py-3 text-slate-400 font-medium w-24">Date</th>
                                <th className="text-left px-3 py-3 text-slate-400 font-medium">Description</th>
                                <th className="text-left px-3 py-3 text-slate-400 font-medium w-32 hidden md:table-cell">Account</th>
                                <th className="text-left px-3 py-3 text-slate-400 font-medium w-28 hidden sm:table-cell">Category</th>
                                <th className="text-right px-3 py-3 text-slate-400 font-medium w-24">Debit</th>
                                <th className="text-right px-3 py-3 text-slate-400 font-medium w-24">Credit</th>
                                <th className="text-right px-3 py-3 text-slate-400 font-medium w-28">Balance</th>
                            </tr>
                        </thead>
                        <tbody>
                            {(() => {
                                let lastMonth = null;
                                return paginated.flatMap((row, i) => {
                                    const rowMonth = row.date.slice(0, 7);
                                    const monthLabel = new Date(rowMonth + '-02').toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
                                    const isNewMonth = rowMonth !== lastMonth;
                                    lastMonth = rowMonth;
                                    const cat = CATEGORIES.find(c => c.name === row.category);
                                    const monthDebits = isNewMonth ? paginated.filter(r => r.date.slice(0,7) === rowMonth && r.amount < 0).reduce((s,r) => s + Math.abs(r.amount), 0) : 0;
                                    const monthCredits = isNewMonth ? paginated.filter(r => r.date.slice(0,7) === rowMonth && r.amount > 0).reduce((s,r) => s + r.amount, 0) : 0;
                                    return [
                                        isNewMonth && (
                                            <tr key={`sep-${rowMonth}`} className="bg-white/[0.025] border-y border-white/[0.07]">
                                                <td colSpan={4} className="px-3 py-2">
                                                    <span className="text-[11px] font-bold text-slate-300 uppercase tracking-wider">{monthLabel}</span>
                                                </td>
                                                <td className="px-3 py-2 text-right font-mono text-[11px] text-rose-400/80">{monthDebits > 0 ? fmt(monthDebits) : ''}</td>
                                                <td className="px-3 py-2 text-right font-mono text-[11px] text-emerald-400/80">{monthCredits > 0 ? fmt(monthCredits) : ''}</td>
                                                <td className="px-3 py-2 text-right font-mono text-[11px] text-slate-500">{fmt(monthCredits - monthDebits)}</td>
                                            </tr>
                                        ),
                                        <tr key={row.id || i} className="border-b border-white/[0.04] hover:bg-white/[0.03] transition-colors">
                                            <td className="px-3 py-2 text-slate-500 font-mono text-[11px]">{row.date}</td>
                                            <td className="px-3 py-2 text-slate-200 max-w-[180px]"><span className="truncate block">{row.description}</span></td>
                                            <td className="px-3 py-2 text-slate-400 hidden md:table-cell"><span className="truncate block max-w-[110px]">{row.accountName}</span></td>
                                            <td className="px-3 py-2 hidden sm:table-cell">
                                                <span className="text-[10px] px-1.5 py-0.5 rounded-full" style={{ color: cat?.color || '#94a3b8', background: (cat?.color || '#94a3b8') + '22' }}>{row.category}</span>
                                            </td>
                                            <td className="px-3 py-2 text-right font-mono">
                                                {row.amount < 0 ? <span className="text-rose-400">{fmt(Math.abs(row.amount))}</span> : <span className="text-slate-700">—</span>}
                                            </td>
                                            <td className="px-3 py-2 text-right font-mono">
                                                {row.amount > 0 ? <span className="text-emerald-400">{fmt(row.amount)}</span> : <span className="text-slate-700">—</span>}
                                            </td>
                                            <td className="px-3 py-2 text-right font-mono">
                                                <span className={row.runningBalance >= 0 ? 'text-slate-300' : 'text-rose-400'}>{fmt(row.runningBalance)}</span>
                                            </td>
                                        </tr>
                                    ].filter(Boolean);
                                });
                            })()}
                        </tbody>
                    </table>
                </div>
                {totalPages > 1 && (
                    <div className="flex items-center justify-between px-4 py-3 border-t border-white/10">
                        <span className="text-xs text-slate-500">{txPage * TX_PER_PAGE + 1}–{Math.min((txPage + 1) * TX_PER_PAGE, filtered.length)} of {filtered.length}</span>
                        <div className="flex gap-2">
                            <button disabled={txPage === 0} onClick={() => setTxPage(p => p - 1)} className="px-3 py-1 bg-white/5 hover:bg-white/10 disabled:opacity-30 rounded text-xs text-slate-300">Prev</button>
                            <button disabled={txPage >= totalPages - 1} onClick={() => setTxPage(p => p + 1)} className="px-3 py-1 bg-white/5 hover:bg-white/10 disabled:opacity-30 rounded text-xs text-slate-300">Next</button>
                        </div>
                    </div>
                )}
            </div>
        </div>
    );
});

export default Ledger;
