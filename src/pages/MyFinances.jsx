import React, { useMemo, useState } from 'react';
import { fmt } from '../utils/format';
import { ACCOUNT_TYPES, CATEGORIES, ADVISOR_CHECKLIST } from '../utils/categories';
import {
    Upload, Plus, Trash2, CreditCard, ChevronRight, AlertTriangle, CheckCircle,
    Wallet, FileText, Target, ChevronLeft, X, Loader2, Search, MessageCircle
} from 'lucide-react';

const TX_PER_PAGE = 50;

const DEBT_CATEGORIES = ['credit_card','personal_loan','student_loan','car_loan','mortgage','line_of_credit','medical','payday_loan','buy_now_pay_later','other'];

const MyFinances = React.memo(function MyFinances({
    // data props
    transferTxIds, suspiciousFlags, recurringPayments, dataRange,
    savingsData, debtStrategies, totalDebtBalance, totalDebtPayments,
    // state props
    transactions, accounts, accountBalances, debts, isDemoMode,
    txSearch, txCatFilter, txPage, txSort, txDateFrom, txDateTo,
    txAccountFilter, txNotes, expandedNoteTxId, showManualTxForm, manualTxForm,
    importSummary, csvError, unsupportedFileMsg, showCsvGuide, expandedAccountId,
    dismissedAdvisorItems, ghostManualModal, ghostManualForm, ghostUploadType,
    dupWarning, dragActive, csvLoading, pendingUpload, sameCardPrompt,
    financesSubTab, editingDebtId, dismissedDebtPrompts, debtCelebration,
    extraPaymentInput, merchantOverrides, debtForm,
    // setter props
    setTxSearch, setTxCatFilter, setTxPage, setTxDateFrom, setTxDateTo,
    setTxAccountFilter, setTxSort, setExpandedNoteTxId, setShowManualTxForm,
    setManualTxForm, setImportSummary, setCsvError, setUnsupportedFileMsg,
    setShowCsvGuide, setDismissedAdvisorItems, setGhostManualModal,
    setGhostManualForm, setGhostUploadType, setDragActive, setPendingUpload,
    setFinancesSubTab, setEditingDebtId, setDismissedDebtPrompts,
    setDebtCelebration, setExtraPaymentInput, setSameCardPrompt, setDupWarning,
    setMerchantOverrides, setActiveTab, setAccountBalances, setDebtForm,
    // callback props
    updateAccount, removeAccount, reassignCategory, removeTransaction,
    addManualTransaction, submitGhostManual, handleFiles, addDebt, editDebt, removeDebt,
    saveNote, clearAllData, loadDemoData,
    openAccountDetailProp, closeAccountDetailProp,
    // refs
    fileInputRef, ghostFileInputRef,
    // drag handlers
    onDrop, onDragOver, onDragLeave,
    // recurring
    recurringTxKeys,
}) {
    // ── Local derived state (previously useMemo in App.jsx) ──
    const filteredTx = useMemo(() => {
        let list = transactions;
        if (txAccountFilter !== 'All') list = list.filter(t => t.accountId === txAccountFilter);
        if (txSearch) {
            const q = txSearch.toLowerCase();
            list = list.filter(t =>
                t.description.toLowerCase().includes(q) ||
                t.date.includes(q) ||
                Math.abs(t.amount).toFixed(2).includes(q) ||
                fmt(t.amount).toLowerCase().includes(q)
            );
        }
        if (txCatFilter !== 'All') list = list.filter(t => t.category === txCatFilter);
        if (txDateFrom) list = list.filter(t => t.date >= txDateFrom);
        if (txDateTo) list = list.filter(t => t.date <= txDateTo);
        // Sort
        list = [...list].sort((a, b) => {
            let cmp = 0;
            if (txSort.key === 'date') cmp = a.date.localeCompare(b.date);
            else if (txSort.key === 'amount') cmp = a.amount - b.amount;
            else if (txSort.key === 'category') cmp = (a.category || '').localeCompare(b.category || '');
            else if (txSort.key === 'description') cmp = a.description.localeCompare(b.description);
            return txSort.dir === 'asc' ? cmp : -cmp;
        });
        return list;
    }, [transactions, txAccountFilter, txSearch, txCatFilter, txDateFrom, txDateTo, txSort]);

    const filteredSum = useMemo(() => filteredTx.reduce((s, t) => s + t.amount, 0), [filteredTx]);
    const txPageCount = Math.ceil(filteredTx.length / TX_PER_PAGE);
    const pagedTx = filteredTx.slice(txPage * TX_PER_PAGE, (txPage + 1) * TX_PER_PAGE);

    const toggleSort = (key) => {
        setTxSort(prev => prev.key === key ? { key, dir: prev.dir === 'asc' ? 'desc' : 'asc' } : { key, dir: 'asc' });
        setTxPage(0);
    };

    /* ── renderTransactions (Accounts & Transactions sub-tab) ── */
    const renderTransactions = () => {

        /* ── DETAIL VIEW ── */
        if (expandedAccountId) {
            const isAll = expandedAccountId === 'all';
            const acc = isAll ? null : accounts.find(a => a.id === expandedAccountId);
            const cfg = acc ? (ACCOUNT_TYPES[acc.accountType] || ACCOUNT_TYPES.chequing) : null;
            const scopeTxs = isAll ? transactions : transactions.filter(t => t.accountId === expandedAccountId);
            const ytdIncome = scopeTxs.filter(t => t.amount > 0).reduce((s, t) => s + t.amount, 0);
            const ytdExpenses = scopeTxs.filter(t => t.amount < 0).reduce((s, t) => s + Math.abs(t.amount), 0);
            const ytdNet = ytdIncome - ytdExpenses;
            const datesSorted = [...scopeTxs].sort((a, b) => a.date.localeCompare(b.date));
            const dateRangeStr = scopeTxs.length > 0 ? `${datesSorted[0].date} → ${datesSorted[datesSorted.length - 1].date}` : 'No data';
            // Category breakdown for this account
            const catMap = {};
            scopeTxs.filter(t => t.amount < 0).forEach(t => { catMap[t.category] = (catMap[t.category] || 0) + Math.abs(t.amount); });
            const catBreakdown = Object.entries(catMap).sort((a, b) => b[1] - a[1]).slice(0, 6).map(([name, total]) => {
                const catDef = CATEGORIES.find(c => c.name === name);
                return { name, total, color: catDef?.color || '#94a3b8', pct: ytdExpenses > 0 ? (total / ytdExpenses * 100) : 0 };
            });
            const typeIcons = { chequing: '🏦', savings: '💰', credit: '💳', investment: '📈' };

            return (
                <div className="space-y-5 animate-fade-in">
                    {/* Back + Header */}
                    <div className="flex items-center gap-3">
                        <button onClick={closeAccountDetailProp}
                            className="flex items-center gap-1.5 text-sm text-slate-400 hover:text-white transition-colors">
                            <ChevronLeft size={16} /> Back
                        </button>
                        <div className="h-4 w-px bg-white/10" />
                        <div className="flex items-center gap-3 flex-1 min-w-0">
                            <span className="text-xl">{isAll ? '📂' : (typeIcons[acc?.accountType] || '🏦')}</span>
                            <div className="min-w-0">
                                {acc ? (
                                    <input value={acc.accountName}
                                        onChange={e => updateAccount(acc.id, { accountName: e.target.value })}
                                        className="bg-transparent text-base font-semibold text-white border-b border-transparent hover:border-white/20 focus:border-emerald-500 outline-none transition-colors"
                                    />
                                ) : (
                                    <h2 className="text-base font-semibold text-white">All Accounts</h2>
                                )}
                                <p className="text-xs text-slate-500 mt-0.5">{dateRangeStr} · {scopeTxs.length} transactions</p>
                            </div>
                            {cfg && (
                                <select value={acc.accountType}
                                    onChange={e => updateAccount(acc.id, { accountType: e.target.value })}
                                    className={`text-[10px] px-2 py-0.5 rounded-full border font-medium cursor-pointer bg-transparent ${cfg.badge}`}>
                                    {Object.entries(ACCOUNT_TYPES).map(([k, v]) => <option key={k} value={k} className="bg-[#0c0e18] text-white">{v.label}</option>)}
                                </select>
                            )}
                        </div>
                        {acc && (
                            <button onClick={() => { closeAccountDetailProp(); removeAccount(acc.id); }}
                                className="text-slate-600 hover:text-rose-400 transition-colors ml-auto"><Trash2 size={14} /></button>
                        )}
                    </div>

                    {/* YTD Stats */}
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                        {[
                            { label: 'YTD Income', value: fmt(ytdIncome), color: 'text-emerald-400', sub: `${scopeTxs.filter(t => t.amount > 0).length} deposits` },
                            { label: 'YTD Expenses', value: fmt(ytdExpenses), color: 'text-rose-400', sub: `${scopeTxs.filter(t => t.amount < 0).length} transactions` },
                            { label: 'YTD Net', value: fmt(ytdNet), color: ytdNet >= 0 ? 'text-emerald-400' : 'text-rose-400', sub: ytdNet >= 0 ? 'In the black' : 'In the red' },
                            { label: 'Transactions', value: scopeTxs.length, color: 'text-sky-400', sub: dateRangeStr },
                        ].map(s => (
                            <div key={s.label} className="glass-card p-4">
                                <p className="text-[10px] text-slate-500 uppercase tracking-wider mb-1">{s.label}</p>
                                <p className={`text-lg font-bold font-mono ${s.color}`}>{s.value}</p>
                                <p className="text-[10px] text-slate-600 mt-0.5 truncate">{s.sub}</p>
                            </div>
                        ))}
                    </div>

                    {/* Category Breakdown */}
                    {catBreakdown.length > 0 && (
                        <div className="glass-card p-5">
                            <h3 className="text-sm font-semibold text-white mb-4">Spending Breakdown</h3>
                            <div className="space-y-2.5">
                                {catBreakdown.map(c => (
                                    <div key={c.name} className="flex items-center gap-3">
                                        <span className="text-xs text-slate-300 w-28 shrink-0 truncate">{c.name}</span>
                                        <div className="flex-1 h-2 bg-white/5 rounded-full overflow-hidden">
                                            <div className="h-full rounded-full transition-all" style={{ width: `${c.pct}%`, background: c.color }} />
                                        </div>
                                        <span className="text-xs font-mono text-slate-400 w-20 text-right shrink-0">{fmt(c.total)}</span>
                                        <span className="text-[10px] text-slate-600 w-8 text-right shrink-0">{c.pct.toFixed(0)}%</span>
                                    </div>
                                ))}
                            </div>
                        </div>
                    )}

                    {/* Balance input for specific account */}
                    {acc && (
                        <div className="flex items-center gap-3 px-4 py-3 glass-card">
                            <span className="text-xs text-slate-500">Current Balance:</span>
                            <input type="number" placeholder="Enter current balance"
                                value={accountBalances[acc.id] ?? ''}
                                onChange={e => setAccountBalances(prev => ({ ...prev, [acc.id]: parseFloat(e.target.value) || 0 }))}
                                className="flex-1 bg-white/5 border border-white/10 rounded-lg px-3 py-1.5 text-sm text-right text-emerald-400 focus:border-emerald-500 outline-none font-mono max-w-xs" />
                        </div>
                    )}

                    {/* Duplicate warning */}
                    {dupWarning && (
                        <div className="flex items-center gap-2 px-4 py-2 bg-amber-500/10 border border-amber-500/20 rounded-xl text-sm text-amber-300">
                            <AlertTriangle size={14} /> {dupWarning}
                            <button onClick={() => setDupWarning(null)} className="ml-auto text-amber-400 hover:text-white"><X size={14} /></button>
                        </div>
                    )}

                    {/* Search + Filter */}
                    <div className="space-y-2">
                        <div className="flex flex-wrap gap-3 items-center">
                            <div className="relative flex-1 min-w-[200px]">
                                <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" />
                                <input type="text" placeholder="Search description, date, or amount…" value={txSearch}
                                    onChange={e => { setTxSearch(e.target.value); setTxPage(0); }}
                                    className="w-full bg-surface border border-white/10 rounded-xl pl-9 pr-4 py-2.5 text-sm text-white placeholder:text-slate-500" />
                            </div>
                            {isAll && accounts.length > 1 && (
                                <select value={txAccountFilter} onChange={e => { setTxAccountFilter(e.target.value); setTxPage(0); }}
                                    className="bg-surface border border-white/10 rounded-xl px-4 py-2.5 text-sm text-slate-300 cursor-pointer">
                                    <option value="All">All Accounts</option>
                                    {accounts.map(a => <option key={a.id} value={a.id}>{a.accountName}</option>)}
                                </select>
                            )}
                            <select value={txCatFilter} onChange={e => { setTxCatFilter(e.target.value); setTxPage(0); }}
                                className="bg-surface border border-white/10 rounded-xl px-4 py-2.5 text-sm text-slate-300 cursor-pointer">
                                <option value="All">All Categories</option>
                                {CATEGORIES.map(c => <option key={c.name} value={c.name}>{c.name}</option>)}
                            </select>
                            <input type="date" value={txDateFrom} onChange={e => { setTxDateFrom(e.target.value); setTxPage(0); }}
                                className="bg-surface border border-white/10 rounded-xl px-3 py-2.5 text-sm text-slate-300" />
                            <span className="text-slate-500 text-xs">to</span>
                            <input type="date" value={txDateTo} onChange={e => { setTxDateTo(e.target.value); setTxPage(0); }}
                                className="bg-surface border border-white/10 rounded-xl px-3 py-2.5 text-sm text-slate-300" />
                        </div>
                        <div className="flex items-center gap-4 text-xs text-slate-500">
                            <span>{filteredTx.length} results</span>
                            <span>Sum: <span className={`font-mono ${filteredSum >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>{fmt(filteredSum)}</span></span>
                            {Object.keys(merchantOverrides).length > 0 && (
                                <span className="text-emerald-600">{Object.keys(merchantOverrides).length} category rules learned</span>
                            )}
                            {(txSearch || txCatFilter !== 'All' || txDateFrom || txDateTo || (isAll && txAccountFilter !== 'All')) && (
                                <button onClick={() => { setTxSearch(''); setTxCatFilter('All'); setTxDateFrom(''); setTxDateTo(''); if (isAll) setTxAccountFilter('All'); setTxPage(0); }}
                                    className="text-slate-400 hover:text-white transition-colors">Clear filters</button>
                            )}
                        </div>
                    </div>

                    {/* Transaction Table */}
                    <div className="glass-card overflow-hidden">
                        <div className="overflow-x-auto">
                            <table className="w-full text-sm">
                                <thead>
                                    <tr className="border-b border-white/5">
                                        {[{ key: 'date', label: 'Date', align: 'left' }, { key: 'description', label: 'Description', align: 'left' }, { key: 'amount', label: 'Amount', align: 'right' }, { key: 'category', label: 'Category', align: 'left' }].map(col => (
                                            <th key={col.key} className={`text-${col.align} p-4 text-xs font-medium text-slate-400 uppercase tracking-wider cursor-pointer hover:text-white transition-colors select-none`}
                                                onClick={() => toggleSort(col.key)}>
                                                {col.label} {txSort.key === col.key && (txSort.dir === 'asc' ? '↑' : '↓')}
                                            </th>
                                        ))}
                                        <th className="p-4 w-10"></th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {pagedTx.map(t => (
                                        <React.Fragment key={t.id}>
                                        <tr className="table-row border-b border-white/[0.03]">
                                            <td className="p-4 font-mono text-xs text-slate-400">{t.date}</td>
                                            <td className="p-4 text-slate-200 max-w-[280px]">
                                                <div className="flex items-center gap-2 flex-wrap">
                                                    <span className="truncate">{t.description}</span>
                                                    {transferTxIds.has(t.id) && <span className="text-[10px] px-1.5 py-0.5 bg-sky-500/20 text-sky-400 rounded-full border border-sky-500/20 shrink-0">↔ Transfer</span>}
                                                    {recurringTxKeys.has(t.id) && <span className="text-[10px] px-1.5 py-0.5 bg-violet-500/20 text-violet-300 rounded-full shrink-0">🔁 Recurring</span>}
                                                    {isAll && t.accountId && (() => {
                                                        const txAcc = accounts.find(a => a.id === t.accountId);
                                                        const txCfg = txAcc ? ACCOUNT_TYPES[txAcc.accountType] : null;
                                                        return txAcc ? <span className={`text-[10px] px-1.5 py-0.5 rounded-full border shrink-0 ${txCfg?.badge || ''}`}>{txAcc.accountName}</span> : null;
                                                    })()}
                                                    {txNotes[t.id] && <span className="text-[10px] px-1.5 py-0.5 bg-amber-500/20 text-amber-300 rounded-full shrink-0 max-w-[120px] truncate" title={txNotes[t.id]}>📝 {txNotes[t.id]}</span>}
                                                    {suspiciousFlags.has(t.id) && (() => {
                                                        const f = suspiciousFlags.get(t.id);
                                                        return (
                                                            <span title={f.reason} className={`text-[10px] px-1.5 py-0.5 rounded-full border shrink-0 cursor-help ${f.severity === 'warn' ? 'bg-rose-500/15 text-rose-400 border-rose-500/25' : 'bg-amber-500/10 text-amber-400 border-amber-500/20'}`}>
                                                                {f.severity === 'warn' ? '⚠' : 'ℹ'} {f.reason}
                                                            </span>
                                                        );
                                                    })()}
                                                </div>
                                            </td>
                                            <td className={`p-4 text-right font-mono font-medium ${t.amount >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>{fmt(t.amount)}</td>
                                            <td className="p-4">
                                                <select value={t.category} onChange={(e) => reassignCategory(t.id, e.target.value)}
                                                    className="bg-surface border border-white/10 rounded-lg px-2 py-1 text-xs text-slate-300 cursor-pointer">
                                                    {CATEGORIES.map(c => <option key={c.name} value={c.name}>{c.name}</option>)}
                                                </select>
                                            </td>
                                            <td className="p-4">
                                                <div className="flex items-center gap-2">
                                                    <button onClick={() => setExpandedNoteTxId(v => v === t.id ? null : t.id)}
                                                        className={`transition-colors ${txNotes[t.id] ? 'text-amber-400' : 'text-slate-600 hover:text-slate-400'}`}
                                                        title={txNotes[t.id] ? 'Edit note' : 'Add note'}>
                                                        <MessageCircle size={13} />
                                                    </button>
                                                    <button onClick={() => removeTransaction(t.id)} className="text-slate-500 hover:text-rose-400 transition-colors"><X size={14} /></button>
                                                </div>
                                            </td>
                                        </tr>
                                        {expandedNoteTxId === t.id && (
                                            <tr className="border-b border-white/[0.03] bg-amber-500/5">
                                                <td colSpan={5} className="px-4 py-2">
                                                    <div className="flex items-center gap-2">
                                                        <span className="text-xs text-amber-400 shrink-0">📝 Note:</span>
                                                        <input
                                                            autoFocus
                                                            defaultValue={txNotes[t.id] || ''}
                                                            onBlur={e => { saveNote(t.id, e.target.value); setExpandedNoteTxId(null); }}
                                                            onKeyDown={e => { if (e.key === 'Enter') { saveNote(t.id, e.target.value); setExpandedNoteTxId(null); } if (e.key === 'Escape') setExpandedNoteTxId(null); }}
                                                            placeholder="Add a note… (Enter to save, Esc to cancel)"
                                                            className="flex-1 bg-transparent text-xs text-white border-b border-amber-500/30 focus:border-amber-400 outline-none py-1 placeholder-slate-600"
                                                        />
                                                    </div>
                                                </td>
                                            </tr>
                                        )}
                                        </React.Fragment>
                                    ))}
                                    {pagedTx.length === 0 && (
                                        <tr><td colSpan={5} className="p-8 text-center text-slate-500 text-sm">No transactions match your filters.</td></tr>
                                    )}
                                </tbody>
                            </table>
                        </div>
                        {txPageCount > 1 && (
                            <div className="p-3 flex items-center justify-between border-t border-white/5">
                                <button onClick={() => setTxPage(p => Math.max(0, p - 1))} disabled={txPage === 0}
                                    className="flex items-center gap-1 text-xs text-slate-400 hover:text-white disabled:opacity-30 disabled:cursor-not-allowed transition-colors">
                                    <ChevronLeft size={14} /> Previous
                                </button>
                                <span className="text-xs text-slate-500">Page {txPage + 1} of {txPageCount}</span>
                                <button onClick={() => setTxPage(p => Math.min(txPageCount - 1, p + 1))} disabled={txPage >= txPageCount - 1}
                                    className="flex items-center gap-1 text-xs text-slate-400 hover:text-white disabled:opacity-30 disabled:cursor-not-allowed transition-colors">
                                    Next <ChevronRight size={14} />
                                </button>
                            </div>
                        )}
                    </div>
                </div>
            );
        }

        /* ── OVERVIEW / CARDS VIEW ── */
        return (
        <div className="space-y-6 animate-fade-in">
            {/* Demo mode banner */}
            {isDemoMode && (
                <div className="flex items-center gap-3 px-4 py-3 bg-violet-500/10 border border-violet-500/30 rounded-xl text-sm">
                    <span className="text-lg">🧪</span>
                    <div className="flex-1">
                        <span className="text-violet-300 font-medium">Demo mode active</span>
                        <span className="text-slate-400 ml-2">— 12 months of synthetic data (Jan–Dec 2025)</span>
                    </div>
                    <button onClick={clearAllData} className="text-xs text-violet-400 hover:text-white border border-violet-500/30 px-3 py-1 rounded-lg transition-colors">Exit Demo</button>
                </div>
            )}

            {/* ── Upload + Quick Actions ── */}
            {/* Hidden input for ghost card targeted uploads */}
            <input ref={ghostFileInputRef} type="file" multiple className="hidden"
                onChange={(e) => {
                    const all = Array.from(e.target.files || []);
                    const csvTxt = all.filter(f => /\.(csv|txt)$/i.test(f.name));
                    const others = all.filter(f => !/\.(csv|txt)$/i.test(f.name));
                    if (csvTxt.length) setPendingUpload({ files: csvTxt, forcedType: ghostUploadType });
                    if (others.length) handleFiles(others, false, ghostUploadType);
                    e.target.value = '';
                }} />
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className={`sm:col-span-2 drop-zone p-6 text-center cursor-pointer ${dragActive ? 'active' : ''}`}
                    onDrop={onDrop} onDragOver={onDragOver} onDragLeave={onDragLeave}
                    onClick={() => fileInputRef.current?.click()}>
                    {/* No accept filter on purpose. TD's OFX download arrives with no file
                        extension at all, and macOS greys out extension-less files when an
                        accept list is present — making the bank's own export impossible to
                        pick. handleFiles sniffs content and reports anything it cannot read. */}
                    <input ref={fileInputRef} type="file" multiple className="hidden"
                        onChange={(e) => {
                            const files = Array.from(e.target.files || []);
                            if (files.length) {
                                // Plain CSV/TXT needs the "is this really your bank's export?"
                                // prompt because its columns must be guessed. Everything else —
                                // OFX/QBO/QFX, PDF, images, and TD's extension-less download —
                                // is self-describing, so hand it straight to the importer.
                                const csvTxt = files.filter(f => /\.(csv|txt)$/i.test(f.name));
                                const others = files.filter(f => !/\.(csv|txt)$/i.test(f.name));
                                if (csvTxt.length) setPendingUpload({ files: csvTxt });
                                if (others.length) handleFiles(others, false, null);
                            }
                            e.target.value = '';
                        }} />
                    {csvLoading ? (
                        <Loader2 size={28} className="text-emerald-400 animate-spin mx-auto mb-2" />
                    ) : (
                        <Upload size={28} className="text-slate-400 mx-auto mb-2" />
                    )}
                    <p className="text-white font-medium text-sm">{csvLoading ? 'Parsing...' : 'Drop files or click to upload'}</p>
                    <p className="text-xs text-slate-500 mt-1">CSV · OFX · QBO · QFX · PDF · Multiple files at once</p>
                </div>
                <div className="flex flex-col gap-3">
                    <button onClick={() => setShowManualTxForm(v => !v)}
                        className="flex-1 flex flex-col items-center justify-center gap-2 p-4 bg-white/[0.03] border border-white/10 hover:border-emerald-500/30 hover:bg-emerald-500/5 rounded-2xl transition-all cursor-pointer">
                        <Plus size={22} className="text-emerald-400" />
                        <span className="text-sm text-slate-300 font-medium">Manual Entry</span>
                        <span className="text-[10px] text-slate-500">Add a single transaction</span>
                    </button>
                    {transactions.length === 0 && (
                        <button onClick={loadDemoData}
                            className="flex-1 flex flex-col items-center justify-center gap-2 p-4 bg-violet-500/5 border border-violet-500/20 hover:bg-violet-500/10 rounded-2xl transition-all cursor-pointer">
                            <span className="text-2xl">🧪</span>
                            <span className="text-sm text-violet-300 font-medium">Try Demo Data</span>
                            <span className="text-[10px] text-slate-500">1 year of sample data</span>
                        </button>
                    )}
                </div>
            </div>

            {/* ── Import Success Banner ── */}
            {importSummary && (
                <div className="flex items-start gap-3 p-4 rounded-xl bg-emerald-500/8 border border-emerald-500/25 animate-fade-in">
                    <CheckCircle size={18} className="text-emerald-400 shrink-0 mt-0.5" />
                    <div className="flex-1 min-w-0">
                        <p className="text-sm font-semibold text-emerald-300">Import successful — {importSummary.count} transactions loaded</p>
                        <p className="text-xs text-slate-400 mt-0.5">
                            {importSummary.accounts.join(', ')} · {fmt(importSummary.income)} income, {fmt(importSummary.spending)} spending detected
                        </p>
                    </div>
                    <button onClick={() => setImportSummary(null)} className="text-slate-600 hover:text-slate-400 shrink-0 mt-0.5"><X size={14} /></button>
                </div>
            )}

            {/* ── CSV Error Banner ── */}
            {csvError && (
                <div className="flex items-start gap-3 p-4 rounded-xl bg-rose-500/8 border border-rose-500/25 animate-fade-in">
                    <span className="text-lg shrink-0">⚠️</span>
                    <div className="flex-1 min-w-0">
                        <p className="text-sm font-semibold text-rose-300 mb-0.5">Could not read file</p>
                        <p className="text-xs text-slate-400 leading-relaxed">{csvError}</p>
                    </div>
                    <button onClick={() => setCsvError(null)} className="text-slate-600 hover:text-slate-400 shrink-0 mt-0.5"><X size={14} /></button>
                </div>
            )}

            {/* ── Unsupported File Banner ── */}
            {unsupportedFileMsg && (
                <div className="flex items-start gap-3 p-4 rounded-xl bg-amber-500/8 border border-amber-500/25 animate-fade-in">
                    <span className="text-lg shrink-0">📷</span>
                    <div className="flex-1 min-w-0">
                        <p className="text-sm font-semibold text-amber-300 mb-0.5">Image files need manual conversion</p>
                        <p className="text-xs text-slate-400 leading-relaxed">{unsupportedFileMsg}</p>
                    </div>
                    <button onClick={() => setUnsupportedFileMsg(null)} className="text-slate-600 hover:text-slate-400 shrink-0"><X size={14} /></button>
                </div>
            )}

            {/* ── Manual Transaction Form ── */}
            {showManualTxForm && (
                <div className="glass-card p-5 animate-fade-in">
                    <div className="flex items-center justify-between mb-4">
                        <h3 className="text-sm font-semibold text-white flex items-center gap-2"><Plus size={14} className="text-emerald-400" /> Add Manual Transaction</h3>
                        <button onClick={() => setShowManualTxForm(false)} className="text-slate-500 hover:text-white"><X size={14} /></button>
                    </div>
                    <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
                        <div>
                            <label className="text-[10px] text-slate-400 uppercase tracking-wider mb-1 block">Date</label>
                            <input type="date" value={manualTxForm.date} onChange={e => setManualTxForm(f => ({ ...f, date: e.target.value }))}
                                className="w-full bg-white/5 border border-white/10 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-emerald-500/50" />
                        </div>
                        <div className="col-span-2">
                            <label className="text-[10px] text-slate-400 uppercase tracking-wider mb-1 block">Description</label>
                            <input value={manualTxForm.description} onChange={e => setManualTxForm(f => ({ ...f, description: e.target.value }))} placeholder="e.g. Coffee shop"
                                className="w-full bg-white/5 border border-white/10 rounded-lg px-3 py-2 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-emerald-500/50" />
                        </div>
                        <div>
                            <label className="text-[10px] text-slate-400 uppercase tracking-wider mb-1 block">Amount ($)</label>
                            <input type="number" value={manualTxForm.amount} onChange={e => setManualTxForm(f => ({ ...f, amount: e.target.value }))} placeholder="0.00"
                                className="w-full bg-white/5 border border-white/10 rounded-lg px-3 py-2 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-emerald-500/50 font-mono" />
                        </div>
                        <div>
                            <label className="text-[10px] text-slate-400 uppercase tracking-wider mb-1 block">Type</label>
                            <select value={manualTxForm.type} onChange={e => setManualTxForm(f => ({ ...f, type: e.target.value }))}
                                className="w-full bg-white/5 border border-white/10 rounded-lg px-3 py-2 text-sm text-slate-300 focus:outline-none">
                                <option value="expense" className="bg-[#0c0e18]">Expense (-)</option>
                                <option value="income" className="bg-[#0c0e18]">Income (+)</option>
                            </select>
                        </div>
                        <div>
                            <label className="text-[10px] text-slate-400 uppercase tracking-wider mb-1 block">Category</label>
                            <select value={manualTxForm.category} onChange={e => setManualTxForm(f => ({ ...f, category: e.target.value }))}
                                className="w-full bg-white/5 border border-white/10 rounded-lg px-3 py-2 text-sm text-slate-300 focus:outline-none">
                                {CATEGORIES.map(c => <option key={c.name} value={c.name} className="bg-[#0c0e18]">{c.name}</option>)}
                            </select>
                        </div>
                        {accounts.length > 0 && (
                            <div>
                                <label className="text-[10px] text-slate-400 uppercase tracking-wider mb-1 block">Account</label>
                                <select value={manualTxForm.accountId} onChange={e => setManualTxForm(f => ({ ...f, accountId: e.target.value }))}
                                    className="w-full bg-white/5 border border-white/10 rounded-lg px-3 py-2 text-sm text-slate-300 focus:outline-none">
                                    <option value="" className="bg-[#0c0e18]">Auto</option>
                                    {accounts.map(a => <option key={a.id} value={a.id} className="bg-[#0c0e18]">{a.accountName}</option>)}
                                </select>
                            </div>
                        )}
                    </div>
                    <div className="flex gap-2 mt-4">
                        <button onClick={addManualTransaction} className="btn-primary px-5 py-2 text-white text-sm">Add Transaction</button>
                        <button onClick={() => setShowManualTxForm(false)} className="px-4 py-2 bg-white/5 hover:bg-white/10 rounded-xl text-slate-400 text-sm transition-all">Cancel</button>
                    </div>
                </div>
            )}

            {/* ── Account Cards (folder-style) ── */}
            {accounts.length > 0 && (
                <div className="space-y-3">
                    <h3 className="text-xs font-semibold text-slate-400 uppercase tracking-wider flex items-center gap-2">
                        <Wallet size={13} className="text-emerald-400" /> Accounts ({accounts.length})
                    </h3>
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                        {accounts.map(acc => {
                            const cfg = ACCOUNT_TYPES[acc.accountType] || ACCOUNT_TYPES.chequing;
                            const accTxs = transactions.filter(t => t.accountId === acc.id);
                            const income = accTxs.filter(t => t.amount > 0).reduce((s, t) => s + t.amount, 0);
                            const expenses = accTxs.filter(t => t.amount < 0).reduce((s, t) => s + Math.abs(t.amount), 0);
                            const typeIcons = { chequing: '🏦', savings: '💰', credit: '💳', investment: '📈' };
                            const dates = [...accTxs].sort((a, b) => a.date.localeCompare(b.date));
                            const dateRange = accTxs.length > 0 ? `${dates[0].date.slice(0, 7)} – ${dates[dates.length-1].date.slice(0, 7)}` : 'No data';
                            return (
                                <div key={acc.id}
                                    className="glass-card border border-white/[0.04] hover:border-emerald-500/30 cursor-pointer transition-all group"
                                    onClick={() => openAccountDetailProp(acc.id)}>
                                    <div className="p-5">
                                        <div className="flex items-start justify-between mb-4">
                                            <div className="flex items-center gap-3">
                                                <div className="w-11 h-11 rounded-xl bg-white/5 border border-white/10 flex items-center justify-center text-2xl group-hover:border-emerald-500/20 transition-colors">
                                                    {typeIcons[acc.accountType] || '🏦'}
                                                </div>
                                                <div className="min-w-0">
                                                    <p className="text-sm font-semibold text-white truncate">{acc.accountName}</p>
                                                    <span className={`text-[10px] px-1.5 py-0.5 rounded-full border font-medium ${cfg.badge}`}>{cfg.label}</span>
                                                </div>
                                            </div>
                                            <ChevronRight size={14} className="text-slate-600 group-hover:text-emerald-400 transition-colors mt-1 shrink-0" />
                                        </div>
                                        <div className="grid grid-cols-3 gap-2 text-center">
                                            <div>
                                                <p className="text-[10px] text-slate-500 mb-0.5">Transactions</p>
                                                <p className="text-sm font-semibold text-white">{accTxs.length}</p>
                                            </div>
                                            <div>
                                                <p className="text-[10px] text-slate-500 mb-0.5">Income</p>
                                                <p className="text-sm font-semibold text-emerald-400 font-mono">{fmt(income)}</p>
                                            </div>
                                            <div>
                                                <p className="text-[10px] text-slate-500 mb-0.5">Spent</p>
                                                <p className="text-sm font-semibold text-rose-400 font-mono">{fmt(expenses)}</p>
                                            </div>
                                        </div>
                                        <p className="text-[10px] text-slate-600 mt-3 text-center">{dateRange}</p>
                                    </div>
                                </div>
                            );
                        })}

                        {/* All Accounts card */}
                        {transactions.length > 0 && (
                            <div className="glass-card border border-dashed border-white/10 hover:border-sky-500/30 cursor-pointer transition-all group"
                                onClick={() => openAccountDetailProp('all')}>
                                <div className="p-5 flex flex-col items-center justify-center h-full min-h-[140px] gap-3">
                                    <div className="w-11 h-11 rounded-xl bg-sky-500/10 border border-sky-500/20 flex items-center justify-center text-2xl group-hover:border-sky-500/40 transition-colors">
                                        📂
                                    </div>
                                    <div className="text-center">
                                        <p className="text-sm font-semibold text-white">All Transactions</p>
                                        <p className="text-[10px] text-slate-500 mt-0.5">{transactions.length} total · {dataRange.label}</p>
                                    </div>
                                    <ChevronRight size={14} className="text-slate-600 group-hover:text-sky-400 transition-colors" />
                                </div>
                            </div>
                        )}
                    </div>
                </div>
            )}

            {/* ── CSV Export Guide ── */}
            <div className="rounded-xl border border-white/[0.06] overflow-hidden">
                <button onClick={() => setShowCsvGuide(v => !v)}
                    className="w-full flex items-center justify-between px-4 py-3 text-sm text-slate-400 hover:text-white hover:bg-white/[0.02] transition-all">
                    <span className="flex items-center gap-2">
                        <FileText size={13} className="text-sky-400" />
                        <span className="font-medium">How to export your bank CSV</span>
                        <span className="text-[10px] text-slate-600 font-normal hidden sm:inline">— step-by-step guide for major Canadian banks</span>
                    </span>
                    <span className="text-slate-600 text-xs">{showCsvGuide ? '▲ Hide' : '▼ Show'}</span>
                </button>
                {showCsvGuide && (
                    <div className="px-4 pb-4 pt-1 border-t border-white/[0.05]">
                        <p className="text-xs text-slate-500 mb-4">Log into your bank's website (not app) on a computer, then follow the steps below. Download the CSV and drag it into the upload zone above.</p>
                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                            {[
                                { bank: 'TD Bank', color: '#2a7d4f', steps: ['Log in at td.com', 'Select your account', 'Click "Download" or "Statement"', 'Choose "CSV" format & date range', 'Save and upload here'] },
                                { bank: 'RBC', color: '#005daa', steps: ['Log in at rbcroyalbank.com', 'Go to your account', 'Click "Download Transactions"', 'Select CSV and date range', 'Download and upload here'] },
                                { bank: 'Scotiabank', color: '#cc0000', steps: ['Log in at scotiabank.com', 'Click account name', '"Download Transactions" button', 'Pick CSV format & range', 'Save and upload here'] },
                                { bank: 'BMO', color: '#0075be', steps: ['Log in at bmo.com', 'Select account', 'Click "Download" icon', 'Choose CSV, set date range', 'Download and upload here'] },
                                { bank: 'CIBC', color: '#c41b1b', steps: ['Log in at cibc.com', 'Go to your account', '"Download transactions" link', 'Select CSV & date range', 'Save and upload here'] },
                                { bank: 'Other Banks', color: '#64748b', steps: ['Log into online banking', 'Find transaction history', 'Look for Download / Export', 'Choose CSV or Spreadsheet', 'Upload the .csv file here'] },
                            ].map(b => (
                                <div key={b.bank} className="bg-white/[0.02] border border-white/[0.05] rounded-xl p-3">
                                    <div className="flex items-center gap-2 mb-2.5">
                                        <div className="w-2 h-2 rounded-full shrink-0" style={{ background: b.color }} />
                                        <span className="text-xs font-semibold text-white">{b.bank}</span>
                                    </div>
                                    <ol className="space-y-1">
                                        {b.steps.map((s, i) => (
                                            <li key={i} className="flex items-start gap-2 text-[11px] text-slate-400">
                                                <span className="text-[9px] font-bold text-slate-600 mt-0.5 shrink-0 w-3">{i + 1}.</span>
                                                <span>{s}</span>
                                            </li>
                                        ))}
                                    </ol>
                                </div>
                            ))}
                        </div>
                        <p className="text-[10px] text-slate-600 mt-3">💡 Tip: Export 12 months of history for the most accurate insights. Your data never leaves your device.</p>
                    </div>
                )}
            </div>

            {/* ── Transfer Detection Banner ── */}
            {transferTxIds.size > 0 && (
                <div className="px-4 py-3 bg-sky-500/10 border border-sky-500/20 rounded-xl flex items-start gap-3">
                    <span className="text-lg mt-0.5">↔️</span>
                    <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium text-sky-300">{Math.floor(transferTxIds.size / 2)} inter-account transfer{Math.floor(transferTxIds.size / 2) !== 1 ? 's' : ''} detected and excluded from totals</p>
                        <p className="text-xs text-slate-400 mt-0.5">Transactions tagged as transfers between your accounts are hidden from income/expense calculations so they don't inflate your numbers. Open any account to see them tagged <span className="text-sky-400">↔ Transfer</span>.</p>
                    </div>
                </div>
            )}

            {/* ── Financial Advisor Checklist (Ghost Cards) ── */}
            <div className="space-y-3">
                <div className="flex items-center justify-between">
                    <div>
                        <h3 className="text-xs font-semibold text-slate-400 uppercase tracking-wider flex items-center gap-2">
                            <FileText size={13} className="text-violet-400" /> Financial Picture Checklist
                        </h3>
                        <p className="text-[10px] text-slate-600 mt-0.5">What a financial advisor would request for a complete view</p>
                    </div>
                    {[...dismissedAdvisorItems].length > 0 && (
                        <button onClick={() => setDismissedAdvisorItems(new Set())} className="text-[10px] text-slate-500 hover:text-white transition-colors">
                            Restore skipped items
                        </button>
                    )}
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    {ADVISOR_CHECKLIST.filter(item => !dismissedAdvisorItems.has(item.id)).map(item => {
                        const covered = accounts.some(a => a.accountType === item.accountType);
                        return (
                            <div key={item.id} className={`relative rounded-xl border transition-all ${
                                covered
                                    ? 'border-emerald-500/20 bg-emerald-500/5'
                                    : 'border-dashed border-white/10 bg-white/[0.02] hover:border-violet-500/30 hover:bg-violet-500/5'
                            }`}>
                                <div className="p-3">
                                    <div className="flex items-start justify-between mb-2">
                                        <span className="text-xl">{item.icon}</span>
                                        {covered ? (
                                            <span className="text-[9px] px-1.5 py-0.5 rounded-full bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 font-medium">✓ Loaded</span>
                                        ) : (
                                            <button
                                                onClick={() => setDismissedAdvisorItems(prev => new Set([...prev, item.id]))}
                                                className="text-slate-600 hover:text-slate-400 transition-colors" title="I don't have this">
                                                <X size={11} />
                                            </button>
                                        )}
                                    </div>
                                    <p className={`text-xs font-medium mb-0.5 ${covered ? 'text-emerald-300' : 'text-slate-300'}`}>{item.label}</p>
                                    <p className="text-[9px] text-slate-600 leading-tight">{item.description}</p>
                                    {!covered && (
                                        <div className="flex flex-col gap-1 mt-2.5">
                                            <div className="flex gap-1">
                                                <button
                                                    onClick={() => { setGhostUploadType(item.accountType); setTimeout(() => ghostFileInputRef.current?.click(), 50); }}
                                                    className="flex-1 text-[10px] py-1 px-1.5 rounded-lg bg-violet-500/15 text-violet-300 hover:bg-violet-500/25 border border-violet-500/20 transition-all font-medium">
                                                    Upload CSV
                                                </button>
                                                <button
                                                    onClick={() => { setGhostManualForm({ name: item.label, balance: '', interestRate: '', monthlyPayment: '', notes: '' }); setGhostManualModal({ item }); }}
                                                    className="flex-1 text-[10px] py-1 px-1.5 rounded-lg bg-sky-500/10 text-sky-400 hover:bg-sky-500/20 border border-sky-500/20 transition-all font-medium">
                                                    Enter Manually
                                                </button>
                                            </div>
                                            <button
                                                onClick={() => setDismissedAdvisorItems(prev => new Set([...prev, item.id]))}
                                                className="text-[10px] py-1 px-2 rounded-lg bg-white/5 text-slate-400 hover:text-slate-300 border border-white/10 transition-all">
                                                I don't have this
                                            </button>
                                        </div>
                                    )}
                                </div>
                                {item.required && !covered && (
                                    <div className="absolute top-2 left-2 w-1.5 h-1.5 rounded-full bg-amber-400" title="Recommended" />
                                )}
                            </div>
                        );
                    })}
                    {/* All dismissed */}
                    {ADVISOR_CHECKLIST.every(item => dismissedAdvisorItems.has(item.id) || accounts.some(a => a.accountType === item.accountType)) && (
                        <div className="col-span-full text-center py-3 text-xs text-emerald-400 flex items-center justify-center gap-2">
                            <CheckCircle size={14} /> Financial picture is complete — all accounts loaded or marked N/A
                        </div>
                    )}
                </div>
            </div>

            {/* Empty state when no transactions */}
            {transactions.length === 0 && !isDemoMode && (
                <div className="text-center py-16 text-slate-500">
                    <FileText size={40} className="mx-auto mb-3 opacity-20" />
                    <p className="text-sm">No accounts yet. Upload a CSV file or add a manual transaction to get started.</p>
                </div>
            )}
        </div>
        ); // end overview return
    }; // end renderTransactions

    /* ── renderDebts (Debts & Loans sub-tab) ── */
    const renderDebts = () => (
        <div className="space-y-6 animate-fade-in">
            <div className="glass-card p-6">
                <h3 className="text-base font-semibold text-white mb-4 flex items-center gap-2"><Plus size={18} className="text-emerald-400" /> {editingDebtId ? 'Edit Debt' : 'Add Debt'}</h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                    <div>
                        <label className="text-[10px] text-slate-400 uppercase tracking-wider mb-1 block">Debt Name *</label>
                        <input placeholder="e.g. TD Visa Card" value={debtForm.name} onChange={e => setDebtForm(p => ({ ...p, name: e.target.value }))}
                            className="w-full bg-surface-light border border-white/10 rounded-xl px-4 py-2.5 text-sm text-white placeholder:text-slate-500" />
                    </div>
                    <div>
                        <label className="text-[10px] text-slate-400 uppercase tracking-wider mb-1 block">Lender / Bank</label>
                        <input placeholder="e.g. TD Bank" value={debtForm.lender} onChange={e => setDebtForm(p => ({ ...p, lender: e.target.value }))}
                            className="w-full bg-surface-light border border-white/10 rounded-xl px-4 py-2.5 text-sm text-white placeholder:text-slate-500" />
                    </div>
                    <div>
                        <label className="text-[10px] text-slate-400 uppercase tracking-wider mb-1 block">Debt Type</label>
                        <select value={debtForm.debtCategory} onChange={e => setDebtForm(p => ({ ...p, debtCategory: e.target.value }))}
                            className="w-full bg-surface-light border border-white/10 rounded-xl px-4 py-2.5 text-sm text-slate-300 cursor-pointer">
                            {DEBT_CATEGORIES.map(k => <option key={k} value={k} className="bg-[#0c0e18]">{k.replace(/_/g, ' ').replace(/\b\w/g, c => c.toUpperCase())}</option>)}
                        </select>
                    </div>
                    <div>
                        <label className="text-[10px] text-slate-400 uppercase tracking-wider mb-1 block">Current Balance ($) *</label>
                        <input type="number" placeholder="5000" value={debtForm.amount} onChange={e => setDebtForm(p => ({ ...p, amount: e.target.value }))}
                            className="w-full bg-surface-light border border-white/10 rounded-xl px-4 py-2.5 text-sm text-white placeholder:text-slate-500 font-mono" />
                    </div>
                    <div>
                        <label className="text-[10px] text-slate-400 uppercase tracking-wider mb-1 block">Interest Rate (APR %)</label>
                        <input type="number" placeholder="19.99" value={debtForm.interestRate} onChange={e => setDebtForm(p => ({ ...p, interestRate: e.target.value }))}
                            className="w-full bg-surface-light border border-white/10 rounded-xl px-4 py-2.5 text-sm text-white placeholder:text-slate-500 font-mono" />
                    </div>
                    <div>
                        <label className="text-[10px] text-slate-400 uppercase tracking-wider mb-1 block">Minimum Payment ($)</label>
                        <input type="number" placeholder="25" value={debtForm.minimumPayment} onChange={e => setDebtForm(p => ({ ...p, minimumPayment: e.target.value }))}
                            className="w-full bg-surface-light border border-white/10 rounded-xl px-4 py-2.5 text-sm text-white placeholder:text-slate-500 font-mono" />
                    </div>
                    <div>
                        <label className="text-[10px] text-slate-400 uppercase tracking-wider mb-1 block">Current Payment ($)</label>
                        <input type="number" placeholder="200" value={debtForm.monthlyPayment} onChange={e => setDebtForm(p => ({ ...p, monthlyPayment: e.target.value }))}
                            className="w-full bg-surface-light border border-white/10 rounded-xl px-4 py-2.5 text-sm text-white placeholder:text-slate-500 font-mono" />
                    </div>
                    <div>
                        <label className="text-[10px] text-slate-400 uppercase tracking-wider mb-1 block">Months Remaining</label>
                        <input type="number" placeholder="36" value={debtForm.monthsRemaining} onChange={e => setDebtForm(p => ({ ...p, monthsRemaining: e.target.value }))}
                            className="w-full bg-surface-light border border-white/10 rounded-xl px-4 py-2.5 text-sm text-white placeholder:text-slate-500 font-mono" />
                    </div>
                    <div>
                        <label className="text-[10px] text-slate-400 uppercase tracking-wider mb-1 block">Priority</label>
                        <select value={debtForm.priority} onChange={e => setDebtForm(p => ({ ...p, priority: e.target.value }))}
                            className="w-full bg-surface-light border border-white/10 rounded-xl px-4 py-2.5 text-sm text-slate-300 cursor-pointer">
                            <option value="high">🔴 High Priority</option>
                            <option value="medium">🟡 Medium Priority</option>
                            <option value="low">🟢 Low Priority</option>
                        </select>
                    </div>
                    <div className="lg:col-span-2">
                        <label className="text-[10px] text-slate-400 uppercase tracking-wider mb-1 block">Notes (optional)</label>
                        <input placeholder="e.g. 0% promo ends June 2026" value={debtForm.notes} onChange={e => setDebtForm(p => ({ ...p, notes: e.target.value }))}
                            className="w-full bg-surface-light border border-white/10 rounded-xl px-4 py-2.5 text-sm text-white placeholder:text-slate-500" />
                    </div>
                    <div className="flex items-end gap-2">
                        <button onClick={addDebt} className="btn-primary flex-1 text-white px-4 py-2.5 text-sm flex items-center justify-center gap-2">
                            <Plus size={16} /> {editingDebtId ? 'Update Debt' : 'Add Debt'}
                        </button>
                        {editingDebtId && (
                            <button onClick={() => { setEditingDebtId(null); setDebtForm({ name: '', amount: '', monthlyPayment: '', minimumPayment: '', interestRate: '', type: 'debt', debtCategory: 'credit_card', monthsRemaining: '', priority: 'medium', lender: '', notes: '' }); }}
                                className="px-3 py-2.5 bg-white/5 hover:bg-white/10 text-slate-400 rounded-xl text-sm transition-all">Cancel</button>
                        )}
                    </div>
                </div>
            </div>

            {/* ── Debt Checklist (Ghost Prompts) ── */}
            {(() => {
                const DEBT_CHECKLIST = [
                    { id: 'dc_credit',   label: 'Credit Card(s)',      icon: '💳', cat: 'credit_card',     hint: 'Any Visa, Mastercard, Amex balance' },
                    { id: 'dc_loc',      label: 'Line of Credit',      icon: '📋', cat: 'line_of_credit',  hint: 'Personal LOC or HELOC' },
                    { id: 'dc_mortgage', label: 'Mortgage',            icon: '🏠', cat: 'mortgage',         hint: 'Remaining mortgage balance' },
                    { id: 'dc_vehicle',  label: 'Vehicle Loan/Lease',  icon: '🚗', cat: 'car_loan',         hint: 'Car, truck, or lease balance' },
                    { id: 'dc_student',  label: 'Student Loan',        icon: '🎓', cat: 'student_loan',     hint: 'OSAP, bank student loan, etc.' },
                    { id: 'dc_medical',  label: 'Medical Debt',        icon: '🏥', cat: 'medical',          hint: 'Hospital bills, dental plans' },
                    { id: 'dc_bnpl',     label: 'Buy Now Pay Later',   icon: '🛍️', cat: 'buy_now_pay_later', hint: 'Klarna, Afterpay, PayBright' },
                    { id: 'dc_other',    label: 'Other Debt',          icon: '📑', cat: 'other',            hint: 'Personal loans, family debt, etc.' },
                ];
                const coveredCats = new Set(debts.map(d => d.debtCategory));
                const visible = DEBT_CHECKLIST.filter(i => !dismissedDebtPrompts.has(i.id) && !coveredCats.has(i.cat));
                if (visible.length === 0) return null;
                return (
                    <div className="space-y-2">
                        <div className="flex items-center justify-between">
                            <p className="text-xs font-semibold text-slate-400 uppercase tracking-wider flex items-center gap-2">
                                <CreditCard size={12} className="text-rose-400" /> Common debt types — are any of these missing?
                            </p>
                            {dismissedDebtPrompts.size > 0 && <button onClick={() => setDismissedDebtPrompts(new Set())} className="text-[10px] text-slate-600 hover:text-slate-400">Restore hidden</button>}
                        </div>
                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                            {visible.map(item => (
                                <div key={item.id} className="rounded-xl border border-dashed border-white/10 bg-white/[0.02] hover:border-rose-500/20 hover:bg-rose-500/5 transition-all p-3 group">
                                    <div className="flex items-start justify-between mb-1.5">
                                        <span className="text-lg">{item.icon}</span>
                                        <button onClick={() => setDismissedDebtPrompts(prev => new Set([...prev, item.id]))}
                                            className="text-slate-700 hover:text-slate-400 transition-colors opacity-0 group-hover:opacity-100"><X size={11} /></button>
                                    </div>
                                    <p className="text-xs font-medium text-slate-300 mb-0.5">{item.label}</p>
                                    <p className="text-[9px] text-slate-600 leading-tight mb-2">{item.hint}</p>
                                    <button
                                        onClick={() => setDebtForm(f => ({ ...f, name: item.label, debtCategory: item.cat }))}
                                        className="w-full text-[10px] py-1 px-2 rounded-lg bg-rose-500/10 text-rose-400 hover:bg-rose-500/20 border border-rose-500/20 transition-all font-medium">
                                        + Add this debt
                                    </button>
                                </div>
                            ))}
                        </div>
                    </div>
                );
            })()}

            {/* Debt Cards */}
            {debts.length > 0 ? (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                    {debts.map(d => {
                        const priorityColors = { high: 'border-rose-500/30 bg-rose-500/5', medium: 'border-amber-500/30 bg-amber-500/5', low: 'border-emerald-500/30 bg-emerald-500/5' };
                        const proj = savingsData.debtProjections?.find(p => p.id === d.id);
                        const payoffProgress = proj && !isNaN(proj.monthsToPayoff) && proj.monthsToPayoff < 600 ? ((d.monthsRemaining > 0 ? (d.monthsRemaining - proj.monthsToPayoff) / d.monthsRemaining : 0) * 100) : null;
                        return (
                            <div key={d.id} className={`glass-card p-5 border-l-2 ${priorityColors[d.priority] || ''}`}>
                                <div className="flex justify-between items-start mb-3">
                                    <div className="min-w-0">
                                        <h4 className="text-white font-semibold truncate">{d.name}</h4>
                                        <div className="flex items-center gap-1.5 flex-wrap mt-0.5">
                                            {d.lender && <span className="text-xs text-slate-500">{d.lender}</span>}
                                            {d.debtCategory && <span className="text-[10px] px-1.5 py-0.5 bg-white/5 text-slate-400 rounded-full">{d.debtCategory.replace(/_/g, ' ')}</span>}
                                        </div>
                                    </div>
                                    <div className="flex gap-2 shrink-0">
                                        <button onClick={() => {
                                            setDebtCelebration({ name: d.name, amount: Number(d.amount) });
                                            setTimeout(() => { removeDebt(d.id); setDebtCelebration(null); }, 2400);
                                        }} className="text-slate-500 hover:text-emerald-400 transition-colors" title="Mark as paid off">
                                            <CheckCircle size={15} />
                                        </button>
                                        <button onClick={() => editDebt(d)} className="text-slate-500 hover:text-cyan-400 transition-colors" title="Edit"><FileText size={15} /></button>
                                        <button onClick={() => removeDebt(d.id)} className="text-slate-500 hover:text-rose-400 transition-colors" title="Delete"><Trash2 size={15} /></button>
                                    </div>
                                </div>
                                <div className="space-y-1.5 text-sm mb-3">
                                    <div className="flex justify-between"><span className="text-slate-400">Balance</span><span className="font-mono text-rose-400 font-bold">{fmt(d.amount)}</span></div>
                                    <div className="flex justify-between"><span className="text-slate-400">Current payment</span><span className="font-mono text-white">{fmt(d.monthlyPayment)}/mo</span></div>
                                    {d.minimumPayment > 0 && Number(d.minimumPayment) !== Number(d.monthlyPayment) && (
                                        <div className="flex justify-between"><span className="text-slate-400">Minimum</span><span className="font-mono text-slate-400">{fmt(d.minimumPayment)}/mo</span></div>
                                    )}
                                    {d.interestRate > 0 && <div className="flex justify-between"><span className="text-slate-400">Rate</span><span className="font-mono text-amber-400">{d.interestRate}% APR</span></div>}
                                    {proj && proj.monthsToPayoff < 600 && (
                                        <>
                                            <div className="flex justify-between"><span className="text-slate-400">Debt-free</span><span className="font-mono text-emerald-400 text-xs">{new Date(Date.now() + proj.monthsToPayoff * 30.44 * 86400000).toLocaleDateString('en-CA', { month: 'short', year: 'numeric' })}</span></div>
                                            {proj.totalInterest > 0 && <div className="flex justify-between"><span className="text-slate-400">Total interest</span><span className="font-mono text-rose-300 text-xs">{fmt(proj.totalInterest)}</span></div>}
                                        </>
                                    )}
                                </div>
                                {/* Interest rate bar */}
                                {d.interestRate > 0 && (
                                    <div>
                                        <div className="h-1 bg-slate-700/50 rounded-full overflow-hidden">
                                            <div className={`h-full rounded-full ${d.interestRate >= 20 ? 'bg-rose-500' : d.interestRate >= 12 ? 'bg-amber-500' : 'bg-emerald-500'}`}
                                                style={{ width: `${Math.min(100, (d.interestRate / 30) * 100)}%` }} />
                                        </div>
                                        <p className="text-[9px] text-slate-600 mt-0.5">{d.interestRate >= 20 ? 'High-rate — attack first' : d.interestRate >= 12 ? 'Moderate rate' : 'Low rate'}</p>
                                    </div>
                                )}
                                {d.notes && <p className="text-xs text-slate-500 mt-2 italic">{d.notes}</p>}
                            </div>
                        );
                    })}
                </div>
            ) : (
                <div className="glass-card p-10 text-center">
                    <CreditCard size={36} className="text-slate-500 mx-auto mb-3" />
                    <p className="text-slate-400">No debts added yet.</p>
                    <p className="text-xs text-slate-500 mt-1">Add your credit cards, loans, and outstanding balances above.</p>
                </div>
            )}

            {/* Summary */}
            {debts.length > 0 && (
                <div className="glass-card p-5 flex flex-wrap gap-6 items-center justify-center">
                    <div className="text-center">
                        <p className="text-xs text-slate-400 uppercase tracking-wider">Total Debt</p>
                        <p className="font-mono text-xl text-rose-400 font-bold">{fmt(totalDebtBalance)}</p>
                    </div>
                    <div className="w-px h-10 bg-white/10" />
                    <div className="text-center">
                        <p className="text-xs text-slate-400 uppercase tracking-wider">Monthly Payments</p>
                        <p className="font-mono text-xl text-amber-400 font-bold">{fmt(totalDebtPayments)}</p>
                    </div>
                    <div className="w-px h-10 bg-white/10" />
                    <div className="text-center">
                        <p className="text-xs text-slate-400 uppercase tracking-wider">Items</p>
                        <p className="font-mono text-xl text-white font-bold">{debts.length}</p>
                    </div>
                </div>
            )}

            {/* ── ATTACK THIS FIRST ── */}
            {debtStrategies && debts.length > 0 && (() => {
                const target = [...debts].filter(d => Number(d.amount) > 0 && Number(d.interestRate) > 0).sort((a, b) => Number(b.interestRate) - Number(a.interestRate))[0]
                    || [...debts].filter(d => Number(d.amount) > 0).sort((a, b) => Number(b.amount) - Number(a.amount))[0];
                if (!target) return null;
                const bal = Number(target.amount);
                const rate = Number(target.interestRate) / 100 / 12;
                const currentPmt = Number(target.monthlyPayment) || Number(target.minimumPayment) || 0;
                const recommended = Math.max(currentPmt, Math.round(currentPmt + Math.max(0, savingsData.canSave) * 0.7));
                const moPayoffRec = (() => {
                    if (recommended <= 0) return null;
                    if (rate <= 0) return Math.ceil(bal / recommended);
                    if (recommended <= bal * rate) return null;
                    return Math.ceil(-Math.log(1 - (rate * bal / recommended)) / Math.log(1 + rate));
                })();
                const monthlySavings = recommended - currentPmt;
                const payoffDate = moPayoffRec ? new Date(Date.now() + moPayoffRec * 30.44 * 86400000).toLocaleDateString('en-CA', { month: 'long', year: 'numeric' }) : null;
                return (
                    <div className="glass-card p-6 border border-rose-500/25" style={{ boxShadow: '0 0 28px rgba(255,92,122,0.08)' }}>
                        <div className="flex items-center gap-2 mb-4">
                            <span className="text-lg">🎯</span>
                            <h3 className="text-base font-semibold text-white">Attack This First</h3>
                            <span className="text-[10px] px-2 py-0.5 rounded-full bg-rose-500/15 text-rose-400 border border-rose-500/25 font-medium ml-1">Recommended</span>
                        </div>
                        <div className="flex flex-col sm:flex-row items-start sm:items-center gap-5">
                            <div className="flex-1 space-y-2">
                                <div>
                                    <p className="text-xl font-bold text-white">{target.name}</p>
                                    <p className="text-sm text-slate-400 mt-0.5">
                                        {fmt(bal)} balance
                                        {Number(target.interestRate) > 0 && <span className="text-rose-400 font-mono ml-2">{target.interestRate}% APR</span>}
                                        {target.lender && <span className="text-slate-500"> · {target.lender}</span>}
                                    </p>
                                </div>
                                <div className="flex flex-wrap gap-4 text-sm">
                                    <div>
                                        <p className="text-[10px] text-slate-500 uppercase tracking-wider">Current payment</p>
                                        <p className="font-mono text-white font-semibold">{fmt(currentPmt)}/mo</p>
                                    </div>
                                    <div>
                                        <p className="text-[10px] text-slate-500 uppercase tracking-wider">Recommended payment</p>
                                        <p className="font-mono text-emerald-400 font-semibold">{fmt(recommended)}/mo</p>
                                    </div>
                                    {payoffDate && (
                                        <div>
                                            <p className="text-[10px] text-slate-500 uppercase tracking-wider">Debt-free by</p>
                                            <p className="font-mono text-cyan-400 font-semibold">{payoffDate}</p>
                                        </div>
                                    )}
                                </div>
                            </div>
                            {monthlySavings > 0 && (
                                <div className="shrink-0 p-4 bg-emerald-500/8 border border-emerald-500/20 rounded-2xl text-center">
                                    <p className="text-[10px] text-emerald-400/70 uppercase tracking-wider mb-1">Extra to add</p>
                                    <p className="text-2xl font-bold font-mono text-emerald-400">+{fmt(monthlySavings)}</p>
                                    <p className="text-[10px] text-slate-500 mt-0.5">per month</p>
                                </div>
                            )}
                        </div>
                        <div className="mt-4 pt-4 border-t border-white/[0.05]">
                            <p className="text-xs text-slate-500">
                                <span className="text-white font-medium">This week:</span> Log into your bank and increase the automatic payment on {target.name} to {fmt(recommended)}/mo.
                                {Number(target.interestRate) > 0 && ` At ${target.interestRate}% APR, every extra dollar is a guaranteed ${target.interestRate}% return.`}
                            </p>
                        </div>
                    </div>
                );
            })()}

            {/* ── "What If I Pay Extra?" Scenario Calculator ── */}
            {debts.length > 0 && totalDebtBalance > 0 && (
                <div className="glass-card p-6 space-y-4">
                    <div className="flex items-center gap-2">
                        <span className="text-lg">🧮</span>
                        <h3 className="text-base font-semibold text-white">What If I Pay Extra?</h3>
                    </div>
                    <div className="flex items-center gap-3 flex-wrap">
                        <span className="text-sm text-slate-400">If I add</span>
                        <div className="relative">
                            <span className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 text-sm">$</span>
                            <input type="number" min="0" placeholder="100"
                                value={extraPaymentInput}
                                onChange={e => setExtraPaymentInput(e.target.value)}
                                className="w-28 bg-surface-light border border-white/15 rounded-xl pl-7 pr-3 py-2 text-sm text-white placeholder:text-slate-500 font-mono focus:outline-none focus:border-emerald-500/50" />
                        </div>
                        <span className="text-sm text-slate-400">extra per month across my debts…</span>
                    </div>
                    {(() => {
                        const extra = parseFloat(extraPaymentInput) || 0;
                        if (extra <= 0) return (
                            <p className="text-xs text-slate-500 italic">Enter an extra monthly amount to see how much time and interest you'd save.</p>
                        );
                        // Simulate payoff with and without extra, applying extra to highest-rate debt first
                        const simulate = (extraPerMonth) => {
                            let debtsCopy = debts.filter(d => Number(d.amount) > 0).map(d => ({ ...d, remaining: Number(d.amount) }))
                                .sort((a, b) => Number(b.interestRate) - Number(a.interestRate));
                            let totalInterest = 0, month = 0;
                            const maxMonths = 600;
                            while (debtsCopy.some(d => d.remaining > 0.10) && month < maxMonths) {
                                month++;
                                let extraLeft = extraPerMonth;
                                debtsCopy = debtsCopy.map(d => {
                                    if (d.remaining <= 0.10) return d;
                                    const interest = d.remaining * (Number(d.interestRate) / 100 / 12);
                                    totalInterest += interest;
                                    const pmt = Math.min(d.remaining + interest, (Number(d.monthlyPayment) || 0));
                                    const extraApplied = Math.min(extraLeft, d.remaining + interest - pmt);
                                    extraLeft = Math.max(0, extraLeft - extraApplied);
                                    return { ...d, remaining: Math.max(0, d.remaining + interest - pmt - extraApplied) };
                                });
                            }
                            return { months: month >= maxMonths ? 999 : month, totalInterest };
                        };
                        const baseline = simulate(0);
                        const withExtra = simulate(extra);
                        if (baseline.months >= 999 && withExtra.months >= 999) return <p className="text-xs text-amber-400">Debt payoff estimate unavailable — check your payment amounts.</p>;
                        const monthsSaved = Math.max(0, baseline.months - withExtra.months);
                        const interestSaved = Math.max(0, baseline.totalInterest - withExtra.totalInterest);
                        const newFreeDate = withExtra.months < 999 ? new Date(Date.now() + withExtra.months * 30.44 * 86400000).toLocaleDateString('en-CA', { month: 'long', year: 'numeric' }) : null;
                        return (
                            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
                                <div className="rounded-xl bg-emerald-500/8 border border-emerald-500/20 p-4 text-center">
                                    <p className="text-[10px] text-emerald-400/70 uppercase tracking-wider mb-1">Months saved</p>
                                    <p className="text-2xl font-bold font-mono text-emerald-400">{monthsSaved > 0 ? monthsSaved : '<1'}</p>
                                    <p className="text-[10px] text-slate-500 mt-0.5">
                                        {withExtra.months < 999 ? `${withExtra.months} mo total` : 'still long-term'}
                                    </p>
                                </div>
                                <div className="rounded-xl bg-sky-500/8 border border-sky-500/20 p-4 text-center">
                                    <p className="text-[10px] text-sky-400/70 uppercase tracking-wider mb-1">Interest saved</p>
                                    <p className="text-2xl font-bold font-mono text-sky-400">{fmt(interestSaved)}</p>
                                    <p className="text-[10px] text-slate-500 mt-0.5">over the life of debts</p>
                                </div>
                                <div className="rounded-xl bg-white/5 border border-white/10 p-4 text-center">
                                    <p className="text-[10px] text-slate-400 uppercase tracking-wider mb-1">New debt-free date</p>
                                    <p className="text-base font-bold text-white">{newFreeDate || 'N/A'}</p>
                                    <p className="text-[10px] text-slate-500 mt-0.5">vs. {baseline.months < 999 ? new Date(Date.now() + baseline.months * 30.44 * 86400000).toLocaleDateString('en-CA', { month: 'short', year: 'numeric' }) : 'unknown'} at current rate</p>
                                </div>
                            </div>
                        );
                    })()}
                </div>
            )}

            {/* Debt Strategy Comparison */}
            {debtStrategies && (
                <div className="glass-card p-6 space-y-5">
                    <div>
                        <h3 className="text-base font-semibold text-white flex items-center gap-2">
                            <Target size={16} className="text-emerald-400" /> Payoff Strategy Comparison
                        </h3>
                        <p className="text-xs text-slate-500 mt-1">Compare 4 strategies using your current payment of {fmt(debtStrategies.totalBudget)}/mo. Freed-up minimums roll into the next target.</p>
                    </div>
                    {debtStrategies.interestSaved > 0 && (
                        <div className="p-3 bg-emerald-500/10 border border-emerald-500/20 rounded-xl text-sm text-center">
                            <span className="text-emerald-400 font-semibold">💡 Avalanche vs Snowball: save {fmt(debtStrategies.interestSaved)} in interest</span>
                            <span className="text-slate-400"> by targeting high-rate debt first</span>
                        </div>
                    )}
                    <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
                        {[
                            { key: 'avalanche', label: 'Avalanche', icon: '❄️', sub: 'Highest interest rate first — saves the most money over time', color: 'text-blue-400', border: 'border-blue-500/30', bg: 'bg-blue-500/5', data: debtStrategies.avalanche, recommended: true },
                            { key: 'snowball',  label: 'Snowball',  icon: '⛄', sub: 'Smallest balance first — fastest psychological wins', color: 'text-cyan-400', border: 'border-cyan-500/30', bg: 'bg-cyan-500/5',  data: debtStrategies.snowball },
                            { key: 'hybrid',    label: 'Hybrid',    icon: '⚡', sub: 'Snowball first win, then avalanche', color: 'text-violet-400', border: 'border-violet-500/30', bg: 'bg-violet-500/5', data: debtStrategies.hybrid },
                            { key: 'minimumOnly', label: 'Status Quo', icon: '😴', sub: 'Minimums only · no extra payments', color: 'text-slate-400', border: 'border-slate-500/20', bg: 'bg-slate-500/5', data: debtStrategies.minimumOnly, warning: true },
                        ].map(s => (
                            <div key={s.key} className={`p-4 rounded-xl border ${s.border} ${s.bg} relative`}>
                                {s.recommended && <span className="absolute -top-2 left-3 text-[10px] px-2 py-0.5 bg-blue-500 text-white rounded-full font-medium">Recommended</span>}
                                {s.warning && <span className="absolute -top-2 left-3 text-[10px] px-2 py-0.5 bg-slate-600 text-slate-200 rounded-full font-medium">Avoid this</span>}
                                <div className="flex items-center gap-2 mb-3 mt-1">
                                    <span className="text-xl">{s.icon}</span>
                                    <div>
                                        <h4 className={`font-semibold ${s.color}`}>{s.label}</h4>
                                        <p className="text-[10px] text-slate-500 leading-tight">{s.sub}</p>
                                    </div>
                                </div>
                                <div className="space-y-2 text-sm">
                                    <div className="flex justify-between">
                                        <span className="text-slate-400">Debt-free in</span>
                                        <span className={`font-mono font-bold ${s.color}`}>{s.data.months >= 600 ? 'Never' : `${s.data.months} mo`}</span>
                                    </div>
                                    <div className="flex justify-between">
                                        <span className="text-slate-400">Total interest</span>
                                        <span className="font-mono text-rose-400">{fmt(s.data.totalInterest)}</span>
                                    </div>
                                    {s.data.months < 600 && (
                                        <div className="flex justify-between">
                                            <span className="text-slate-400">Free date</span>
                                            <span className="font-mono text-slate-300 text-xs">{new Date(Date.now() + s.data.months * 30.44 * 86400000).toLocaleDateString('en-CA', { month: 'short', year: 'numeric' })}</span>
                                        </div>
                                    )}
                                </div>
                                {s.data.payoffOrder.length > 0 && (
                                    <div className="mt-3 pt-2 border-t border-white/5">
                                        <p className="text-[9px] text-slate-600 mb-1 uppercase tracking-wider">Payoff order</p>
                                        {s.data.payoffOrder.map((p, i) => (
                                            <div key={i} className="flex items-center gap-1.5 text-[10px] py-0.5">
                                                <span className={`w-3.5 h-3.5 rounded-full flex items-center justify-center text-[8px] font-bold shrink-0 ${s.color} bg-white/5`}>{i + 1}</span>
                                                <span className="text-slate-400 truncate">{p.name}</span>
                                                <span className="text-slate-600 ml-auto shrink-0">mo {p.month}</span>
                                            </div>
                                        ))}
                                    </div>
                                )}
                            </div>
                        ))}
                    </div>
                </div>
            )}
        </div>
    );

    /* ── Main render: renderFinances ── */
    return (
        <div className="space-y-2 animate-fade-in">
            {/* Sub-tab switcher */}
            <div className="flex gap-1 p-1 bg-white/5 rounded-xl w-fit mb-4">
                {[{ id: 'accounts', label: 'Accounts & Transactions' }, { id: 'debts', label: 'Debts & Loans' }, { id: 'subscriptions', label: 'Subscriptions' }].map(st => (
                    <button key={st.id} onClick={() => setFinancesSubTab(st.id)}
                        className={`px-5 py-2 rounded-lg text-sm font-medium transition-all ${financesSubTab === st.id ? 'bg-white/10 text-white shadow' : 'text-slate-400 hover:text-slate-200'}`}>
                        {st.label}
                        {st.id === 'subscriptions' && recurringPayments.length > 0 && (
                            <span className="ml-1.5 text-[10px] px-1.5 py-0.5 rounded-full bg-amber-500/20 text-amber-400">{recurringPayments.length}</span>
                        )}
                    </button>
                ))}
            </div>
            {financesSubTab === 'accounts' && renderTransactions()}
            {financesSubTab === 'debts' && renderDebts()}
            {financesSubTab === 'subscriptions' && (() => {
                const monthly = recurringPayments.filter(r => r.frequency === 'Monthly');
                const biweekly = recurringPayments.filter(r => r.frequency === 'Bi-weekly');
                const weekly = recurringPayments.filter(r => r.frequency === 'Weekly');
                const other = recurringPayments.filter(r => !['Monthly','Bi-weekly','Weekly'].includes(r.frequency));
                // Charges per year keyed by the detection bands' intervalDays
                const PER_YEAR = { 7: 52, 14: 26, 30: 12, 61: 6, 91: 4, 183: 2, 365: 1 };
                const perYear = (r) => PER_YEAR[r.intervalDays] || (365 / (r.intervalDays || 30));
                const totalMonthly = recurringPayments.reduce((s, r) => s + r.avgAmount * perYear(r) / 12, 0);
                const KNOWN_SUBS = ['netflix','spotify','apple','amazon','disney','hulu','youtube','gym','adobe','dropbox','microsoft','google','crunchyroll','paramount','crave','tidal','audible'];
                const flagged = monthly.filter(r => KNOWN_SUBS.some(s => r.merchant.toLowerCase().includes(s)));
                return (
                    <div className="space-y-4 animate-fade-in">
                        {/* Summary header */}
                        <div className="glass-card p-5">
                            <div className="flex items-center justify-between mb-4">
                                <div>
                                    <h2 className="text-lg font-bold text-white">Subscription & Recurring Hub</h2>
                                    <p className="text-xs text-slate-400 mt-0.5">{recurringPayments.length} recurring charges detected across all accounts</p>
                                </div>
                                <div className="text-right">
                                    <p className="text-[10px] text-slate-500 uppercase tracking-wider">Est. Monthly Total</p>
                                    <p className="font-mono text-xl font-bold text-rose-400">{fmt(totalMonthly)}</p>
                                    <p className="text-[10px] text-slate-600">{fmt(totalMonthly * 12)}/year</p>
                                </div>
                            </div>
                            {flagged.length > 0 && (
                                <div className="p-3 bg-amber-500/8 border border-amber-500/20 rounded-xl">
                                    <p className="text-xs text-amber-300 font-medium mb-1">💡 Review these streaming/subscription services</p>
                                    <p className="text-[11px] text-slate-400">Found: {flagged.map(f => f.merchant).join(', ')} — {fmt(flagged.reduce((s,f) => s + f.avgAmount, 0))}/mo combined. Cancel any unused ones.</p>
                                </div>
                            )}
                        </div>
                        {/* Recurring by frequency */}
                        {[
                            { label: 'Monthly', items: monthly },
                            { label: 'Bi-weekly', items: biweekly },
                            { label: 'Weekly', items: weekly },
                            { label: 'Other', items: other },
                        ].filter(g => g.items.length > 0).map(group => (
                            <div key={group.label} className="glass-card p-5">
                                <div className="flex items-center justify-between mb-3">
                                    <h3 className="text-sm font-semibold text-white">{group.label}</h3>
                                    <span className="text-[11px] text-slate-500 font-mono">{fmt(group.items.reduce((s,r) => s + r.avgAmount * perYear(r) / 12, 0))}/mo</span>
                                </div>
                                <div className="space-y-1.5">
                                    {group.items.map((rp, i) => {
                                        const isFlagged = KNOWN_SUBS.some(s => rp.merchant.toLowerCase().includes(s));
                                        const yearly = rp.avgAmount * perYear(rp);
                                        const monthlyEq = yearly / 12;
                                        return (
                                            <div key={i} className={`flex items-center justify-between px-3 py-2.5 rounded-xl border ${isFlagged ? 'bg-amber-500/5 border-amber-500/15' : 'bg-white/[0.02] border-white/5'}`}>
                                                <div className="min-w-0 flex-1">
                                                    <div className="flex items-center gap-2">
                                                        <p className="text-sm text-slate-200 truncate">{rp.merchant}</p>
                                                        {isFlagged && <span className="text-[9px] px-1.5 py-0.5 rounded-full bg-amber-500/20 text-amber-400 border border-amber-500/25 shrink-0">review</span>}
                                                    </div>
                                                    <p className="text-[10px] text-slate-500">{rp.category} · {rp.occurrences} charges detected</p>
                                                </div>
                                                <div className="text-right shrink-0 ml-3">
                                                    <p className="font-mono text-sm text-rose-400 font-medium">{fmt(rp.avgAmount)}</p>
                                                    {rp.frequency !== 'Monthly' && <p className="text-[10px] text-slate-600">{fmt(monthlyEq)}/mo eq</p>}
                                                    <p className="text-[10px] text-slate-600">{fmt(yearly)}/yr</p>
                                                </div>
                                            </div>
                                        );
                                    })}
                                </div>
                            </div>
                        ))}
                        {recurringPayments.length === 0 && (
                            <div className="glass-card p-10 text-center">
                                <p className="text-slate-400">No recurring charges detected yet.</p>
                                <p className="text-xs text-slate-500 mt-1">Import at least 2–3 months of transactions to detect patterns.</p>
                            </div>
                        )}
                    </div>
                );
            })()}
        </div>
    );
});

export default MyFinances;
