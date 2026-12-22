import React from 'react';
import { TrendingUp, ChevronRight, AlertTriangle, Trash2 } from 'lucide-react';
import {
    PieChart, Pie, Cell, AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip,
    ResponsiveContainer, Legend
} from 'recharts';
import { fmt, fmtShort } from '../utils/format';
import { ACCOUNT_TYPES } from '../utils/categories';

const NW_TYPES = {
    cash: { label: 'Cash / Savings', color: '#0ecb81' },
    investment: { label: 'Investments', color: '#3b82f6' },
    property: { label: 'Real Estate', color: '#f59e0b' },
    vehicle: { label: 'Vehicle', color: '#8b5cf6' },
    other: { label: 'Other Asset', color: '#64748b' },
};
const NW_GROUP_ORDER = ['bank','savings_acc','credit_card','mortgage','student_loan','vehicle_loan','loc','other_debt','cash','investment','property','vehicle_asset','other_asset'];

const NetWorth = React.memo(function NetWorth({
    netWorth,
    nwTrend,
    nwAssets,
    nwAssetForm,
    accounts,
    accountBalances,
    debts,
    expandedNwGroups,
    setNwAssetForm,
    setExpandedNwGroups,
    setNwAssets,
    customTooltip,
}) {
    const addNwAsset = () => {
        if (!nwAssetForm.name || !nwAssetForm.value) return;
        setNwAssets(prev => [...prev, { id: `asset-${Date.now()}`, ...nwAssetForm, value: Number(nwAssetForm.value) }]);
        setNwAssetForm({ name: '', value: '', type: 'cash' });
    };

    const removeNwAsset = (id) => {
        setNwAssets(prev => prev.filter(a => a.id !== id));
    };

    const isPositive = netWorth.total >= 0;
    const allAssets = [
        ...nwAssets.map(a => ({ name: a.name, value: Number(a.value), typeLabel: NW_TYPES[a.type]?.label || a.type, color: NW_TYPES[a.type]?.color || '#64748b', isLiability: false })),
        ...Object.entries(accountBalances).filter(([, v]) => Number(v) !== 0).map(([id, v]) => {
            const acc = accounts.find(a => a.id === id);
            const isCred = acc?.accountType === 'credit';
            const isDebt = ['credit', 'loc', 'mortgage', 'vehicle'].includes(acc?.accountType);
            const accTypeInfo = ACCOUNT_TYPES[acc?.accountType];
            const typeLabel = accTypeInfo?.label || (isCred ? 'Credit Card' : 'Bank Account');
            const color = accTypeInfo?.color || (isCred ? '#ef4444' : '#0ecb81');
            return { name: acc?.accountName || 'Account', value: Number(v), typeLabel, color, isLiability: isDebt && Number(v) > 0, accountType: acc?.accountType };
        }),
        ...debts.map(d => {
            const isMortgage = /mortgage/i.test(d.debtCategory || '') || /mortgage/i.test(d.name);
            const isVehicle = /vehicle|car|auto|truck/i.test(d.debtCategory || '') || /vehicle|car|auto|truck/i.test(d.name);
            const isStudent = /student|education/i.test(d.debtCategory || '');
            const isLoc = /line of credit|heloc|loc/i.test(d.debtCategory || '') || /loc$/i.test(d.name);
            const typeLabel = isMortgage ? 'Mortgage' : isVehicle ? 'Vehicle Loan' : isStudent ? 'Student Loan' : isLoc ? 'Line of Credit' : 'Debt';
            const color = isMortgage ? '#14b8a6' : isVehicle ? '#0ea5e9' : isStudent ? '#6366f1' : '#ef4444';
            return { name: d.name, value: -(Number(d.amount) || 0), typeLabel, color, isLiability: true };
        }),
    ];
    const pieData = Object.entries(NW_TYPES).map(([k, v]) => {
        const total = nwAssets.filter(a => a.type === k).reduce((s, a) => s + (Number(a.value) || 0), 0);
        return total > 0 ? { name: v.label, value: total, color: v.color } : null;
    }).filter(Boolean);

    return (
        <div className="space-y-6 animate-fade-in">
            {/* Hero */}
            <div className="glass-card p-8 text-center">
                <p className="text-sm text-slate-400 mb-2">Total Net Worth</p>
                <p className={`text-5xl font-bold font-mono ${isPositive ? 'text-emerald-400' : 'text-rose-400'}`}>{fmt(netWorth.total)}</p>
                <p className="text-xs text-slate-500 mt-2">Assets − Liabilities = Net Worth</p>
                <div className="flex justify-center gap-8 mt-6">
                    <div>
                        <p className="text-xs text-slate-400">Assets</p>
                        <p className="font-mono text-emerald-400 font-semibold">{fmt(netWorth.assetTotal + netWorth.balTotal)}</p>
                    </div>
                    <div className="w-px bg-white/10" />
                    <div>
                        <p className="text-xs text-slate-400">Liabilities</p>
                        <p className="font-mono text-rose-400 font-semibold">{fmt(netWorth.debtTotal)}</p>
                    </div>
                </div>
            </div>

            {/* Net Worth Trend */}
            {nwTrend.length > 1 && (
                <div className="glass-card p-6">
                    <div className="flex items-center gap-2 mb-1">
                        <TrendingUp size={15} className={nwTrend[nwTrend.length-1].nw > nwTrend[0].nw ? 'text-emerald-400' : 'text-rose-400'} />
                        <h3 className="text-base font-semibold text-white">Net Worth Over Time</h3>
                    </div>
                    <p className="text-xs text-slate-500 mb-4">Approximate monthly net worth based on your transaction history.</p>
                    <ResponsiveContainer width="100%" height={180}>
                        <AreaChart data={nwTrend} margin={{ top: 4, right: 8, left: 0, bottom: 4 }}>
                            <defs>
                                <linearGradient id="nwTrendGrad" x1="0" y1="0" x2="0" y2="1">
                                    <stop offset="5%" stopColor={nwTrend[nwTrend.length-1].nw >= 0 ? '#10f0a0' : '#ff5c7a'} stopOpacity={0.25} />
                                    <stop offset="95%" stopColor={nwTrend[nwTrend.length-1].nw >= 0 ? '#10f0a0' : '#ff5c7a'} stopOpacity={0} />
                                </linearGradient>
                            </defs>
                            <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.04)" />
                            <XAxis dataKey="label" stroke="#475569" tick={{ fill: '#64748b', fontSize: 10 }} interval={Math.max(0, Math.floor(nwTrend.length / 8) - 1)} />
                            <YAxis stroke="#475569" tick={{ fill: '#64748b', fontSize: 10 }} tickFormatter={v => fmtShort(v)} width={56} />
                            <Tooltip content={customTooltip} />
                            <Area type="monotone" dataKey="nw" stroke={nwTrend[nwTrend.length-1].nw >= 0 ? '#10f0a0' : '#ff5c7a'} fill="url(#nwTrendGrad)" name="Net Worth" isAnimationActive={false} />
                        </AreaChart>
                    </ResponsiveContainer>
                    <div className="flex justify-between mt-3 text-xs">
                        <span className="text-slate-500">{nwTrend[0]?.label}: <span className="font-mono text-slate-300">{fmt(nwTrend[0]?.nw)}</span></span>
                        {(() => {
                            const delta = nwTrend[nwTrend.length-1].nw - nwTrend[0].nw;
                            return <span className={delta >= 0 ? 'text-emerald-400' : 'text-rose-400'}>
                                {delta >= 0 ? '▲' : '▼'} {fmt(Math.abs(delta))} over {nwTrend.length} months
                            </span>;
                        })()}
                    </div>
                </div>
            )}

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                {/* Asset breakdown — grouped accordion */}
                <div className="glass-card p-6">
                    <div className="flex items-center justify-between mb-4">
                        <h3 className="text-base font-semibold text-white">Assets & Liabilities</h3>
                        <div className="flex gap-1.5">
                            <button onClick={() => setExpandedNwGroups(new Set(NW_GROUP_ORDER))} className="text-[10px] text-slate-400 hover:text-slate-200 px-2.5 py-1 rounded-lg bg-white/5 hover:bg-white/10 transition-all">Expand All</button>
                            <button onClick={() => setExpandedNwGroups(new Set())} className="text-[10px] text-slate-400 hover:text-slate-200 px-2.5 py-1 rounded-lg bg-white/5 hover:bg-white/10 transition-all">Collapse</button>
                        </div>
                    </div>
                    {allAssets.length === 0 ? (
                        <p className="text-sm text-slate-500 text-center py-6">No assets yet. Import bank files in My Finances, add debts in My Finances → Debts, or add manual assets below.</p>
                    ) : (() => {
                        // Build groups
                        const GROUP_ORDER = [
                            { key: 'bank', label: 'Bank Accounts', color: '#0ecb81', isLiability: false },
                            { key: 'savings_acc', label: 'Savings Accounts', color: '#06b6d4', isLiability: false },
                            { key: 'credit_card', label: 'Credit Cards', color: '#ef4444', isLiability: true },
                            { key: 'mortgage', label: 'Mortgage', color: '#14b8a6', isLiability: true },
                            { key: 'student_loan', label: 'Student Loans', color: '#f59e0b', isLiability: true },
                            { key: 'vehicle_loan', label: 'Vehicle Loans', color: '#8b5cf6', isLiability: true },
                            { key: 'loc', label: 'Line of Credit', color: '#f97316', isLiability: true },
                            { key: 'other_debt', label: 'Other Debts', color: '#e11d48', isLiability: true },
                            { key: 'cash', label: 'Cash / Savings', color: '#0ecb81', isLiability: false },
                            { key: 'investment', label: 'Investments', color: '#3b82f6', isLiability: false },
                            { key: 'property', label: 'Real Estate', color: '#f59e0b', isLiability: false },
                            { key: 'vehicle_asset', label: 'Vehicles', color: '#8b5cf6', isLiability: false },
                            { key: 'other_asset', label: 'Other Assets', color: '#64748b', isLiability: false },
                        ];

                        // Assign each asset to a group key
                        const grouped = {};
                        allAssets.forEach(a => {
                            let gk = 'other_asset';
                            if (a.typeLabel === 'Bank Account') gk = a.color === '#0ecb81' ? 'bank' : 'savings_acc';
                            else if (a.typeLabel === 'Credit Card') gk = 'credit_card';
                            else if (a.typeLabel === 'Debt') {
                                // Determine by the matching debt entry
                                const d = debts.find(d => d.name === a.name);
                                const cat = d?.debtCategory || '';
                                if (/mortgage/.test(cat)) gk = 'mortgage';
                                else if (/student/.test(cat)) gk = 'student_loan';
                                else if (/car|vehicle/.test(cat)) gk = 'vehicle_loan';
                                else if (/loc|line/.test(cat)) gk = 'loc';
                                else gk = 'other_debt';
                            } else if (a.typeLabel === 'Cash / Savings') gk = 'cash';
                            else if (a.typeLabel === 'Investments') gk = 'investment';
                            else if (a.typeLabel === 'Real Estate') gk = 'property';
                            else if (a.typeLabel === 'Vehicle') gk = 'vehicle_asset';
                            if (!grouped[gk]) grouped[gk] = [];
                            grouped[gk].push(a);
                        });

                        return (
                            <div className="space-y-1 mb-4">
                                {GROUP_ORDER.filter(g => grouped[g.key]?.length > 0).map(g => {
                                    const items = grouped[g.key];
                                    const total = items.reduce((s, a) => s + a.value, 0);
                                    const expanded = expandedNwGroups.has(g.key);
                                    const toggle = () => setExpandedNwGroups(prev => {
                                        const next = new Set(prev);
                                        next.has(g.key) ? next.delete(g.key) : next.add(g.key);
                                        return next;
                                    });
                                    return (
                                        <div key={g.key} className="rounded-lg overflow-hidden border border-white/5">
                                            {/* Group header — clickable */}
                                            <button onClick={toggle} className="w-full flex items-center justify-between px-4 py-3 bg-white/[0.04] hover:bg-white/[0.07] transition-colors text-left">
                                                <div className="flex items-center gap-3">
                                                    <div className="w-2 h-2 rounded-full shrink-0" style={{ background: g.color }} />
                                                    <div>
                                                        <p className="text-sm font-medium text-slate-200">{g.label}</p>
                                                        <p className="text-[10px] text-slate-500">{items.length} item{items.length !== 1 ? 's' : ''}</p>
                                                    </div>
                                                </div>
                                                <div className="flex items-center gap-3">
                                                    <span className={`font-mono text-sm font-semibold ${g.isLiability || total < 0 ? 'text-rose-400' : 'text-emerald-400'}`}>{fmt(Math.abs(total))}</span>
                                                    <ChevronRight size={14} className={`text-slate-500 transition-transform ${expanded ? 'rotate-90' : ''}`} />
                                                </div>
                                            </button>
                                            {/* Expanded items */}
                                            {expanded && (
                                                <div className="bg-white/[0.02] divide-y divide-white/[0.04]">
                                                    {items.map((a, i) => {
                                                        // Find extra details from accounts or debts
                                                        const accEntry = accounts.find(ac => ac.accountName === a.name);
                                                        const debtEntry = debts.find(d => d.name === a.name);
                                                        return (
                                                            <div key={i} className="flex items-start justify-between px-6 py-3">
                                                                <div className="min-w-0">
                                                                    <p className="text-sm text-slate-200 truncate">{a.name}</p>
                                                                    {accEntry && <p className="text-[10px] text-slate-500 mt-0.5">{ACCOUNT_TYPES[accEntry.accountType]?.label || accEntry.accountType}</p>}
                                                                    {debtEntry && (
                                                                        <div className="flex gap-3 mt-0.5">
                                                                            {debtEntry.interestRate && <span className="text-[10px] text-amber-400">{debtEntry.interestRate}% interest</span>}
                                                                            {debtEntry.monthlyPayment && <span className="text-[10px] text-slate-500">{fmt(debtEntry.monthlyPayment)}/mo</span>}
                                                                            {debtEntry.lender && <span className="text-[10px] text-slate-500">{debtEntry.lender}</span>}
                                                                        </div>
                                                                    )}
                                                                </div>
                                                                <span className={`font-mono text-sm font-medium shrink-0 ml-4 ${g.isLiability || a.value < 0 ? 'text-rose-400' : 'text-emerald-400'}`}>{fmt(Math.abs(a.value))}</span>
                                                            </div>
                                                        );
                                                    })}
                                                </div>
                                            )}
                                        </div>
                                    );
                                })}
                            </div>
                        );
                    })()}
                    {pieData.length > 0 && (
                        <ResponsiveContainer width="100%" height={160}>
                            <PieChart>
                                <Pie data={pieData} dataKey="value" innerRadius={40} outerRadius={70} paddingAngle={2}>
                                    {pieData.map((d, i) => <Cell key={i} fill={d.color} />)}
                                </Pie>
                                <Tooltip formatter={(v) => fmt(v)} />
                                <Legend wrapperStyle={{ fontSize: 11, color: '#94a3b8' }} />
                            </PieChart>
                        </ResponsiveContainer>
                    )}
                </div>

                {/* ── Net Worth Composition Risk ── */}
                {allAssets.filter(a => !a.isLiability).length > 0 && (() => {
                    const assetValues = {};
                    allAssets.filter(a => !a.isLiability && a.value > 0).forEach(a => {
                        assetValues[a.typeLabel] = (assetValues[a.typeLabel] || 0) + a.value;
                    });
                    const totalAssets = Object.values(assetValues).reduce((s, v) => s + v, 0);
                    if (totalAssets <= 0) return null;
                    const sorted = Object.entries(assetValues).sort((a, b) => b[1] - a[1]);
                    const topPct = (sorted[0][1] / totalAssets) * 100;
                    const liabRatio = Math.abs(allAssets.filter(a => a.isLiability).reduce((s,a) => s + a.value, 0)) / Math.max(1, totalAssets) * 100;
                    const risks = [];
                    if (topPct > 80) risks.push({ label: `${topPct.toFixed(0)}% of assets in ${sorted[0][0]}`, detail: 'High concentration. Consider diversifying into other asset classes.', color: 'rose' });
                    else if (topPct > 60) risks.push({ label: `${topPct.toFixed(0)}% of assets in ${sorted[0][0]}`, detail: 'Moderate concentration. Adding another asset type reduces risk.', color: 'amber' });
                    if (liabRatio > 200) risks.push({ label: `Liabilities are ${liabRatio.toFixed(0)}% of assets`, detail: 'Debt significantly exceeds assets. Prioritize debt reduction.', color: 'rose' });
                    else if (liabRatio > 100) risks.push({ label: `Liabilities are ${liabRatio.toFixed(0)}% of assets`, detail: 'Negative net worth. Every debt payment improves this ratio.', color: 'amber' });
                    const diversityScore = Math.min(100, Math.round((1 - topPct / 100) * 100 + (Object.keys(assetValues).length - 1) * 10));
                    return (
                        <div className="glass-card p-5">
                            <div className="flex items-center justify-between mb-4">
                                <h3 className="text-base font-semibold text-white flex items-center gap-2">
                                    <span>📊</span> Portfolio Risk
                                </h3>
                                <div className="text-right">
                                    <p className="text-[10px] text-slate-500 uppercase tracking-wider">Diversification</p>
                                    <p className={`font-mono text-sm font-bold ${diversityScore >= 60 ? 'text-emerald-400' : diversityScore >= 30 ? 'text-amber-400' : 'text-rose-400'}`}>{diversityScore}/100</p>
                                </div>
                            </div>
                            <div className="space-y-2 mb-4">
                                {sorted.map(([type, val]) => {
                                    const pct = (val / totalAssets) * 100;
                                    const typeColor = Object.values(NW_TYPES).find(t => t.label === type)?.color || '#94a3b8';
                                    return (
                                        <div key={type} className="flex items-center gap-3">
                                            <span className="text-xs text-slate-400 w-28 truncate shrink-0">{type}</span>
                                            <div className="flex-1 h-2 bg-slate-700/40 rounded-full overflow-hidden">
                                                <div className="h-full rounded-full" style={{ width: `${pct}%`, background: typeColor }} />
                                            </div>
                                            <span className="text-[11px] font-mono text-slate-300 w-12 text-right shrink-0">{pct.toFixed(0)}%</span>
                                        </div>
                                    );
                                })}
                            </div>
                            {risks.length > 0 ? risks.map((r, i) => (
                                <div key={i} className={`flex items-start gap-2 px-3 py-2 rounded-lg mb-1.5 ${r.color === 'rose' ? 'bg-rose-500/8 border border-rose-500/15' : 'bg-amber-500/8 border border-amber-500/15'}`}>
                                    <AlertTriangle size={12} className={`shrink-0 mt-0.5 ${r.color === 'rose' ? 'text-rose-400' : 'text-amber-400'}`} />
                                    <div>
                                        <p className={`text-xs font-medium ${r.color === 'rose' ? 'text-rose-300' : 'text-amber-300'}`}>{r.label}</p>
                                        <p className="text-[10px] text-slate-500">{r.detail}</p>
                                    </div>
                                </div>
                            )) : <p className="text-xs text-emerald-400">✓ Asset diversification looks reasonable.</p>}
                        </div>
                    );
                })()}

                {/* Add manual asset */}
                <div className="glass-card p-6">
                    <h3 className="text-base font-semibold text-white mb-4">Add Manual Asset</h3>
                    <p className="text-xs text-slate-500 mb-4">Add assets not tracked via bank accounts — property, investments, vehicles, etc.</p>
                    <div className="space-y-3 mb-4">
                        <div>
                            <label className="text-[10px] text-slate-400 uppercase tracking-wider mb-1 block">Asset Name</label>
                            <input value={nwAssetForm.name} onChange={e => setNwAssetForm(f => ({ ...f, name: e.target.value }))} placeholder="e.g. Condo, RRSP Account, 2019 Honda Civic"
                                className="w-full bg-white/5 border border-white/10 rounded-lg px-3 py-2 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-emerald-500/50" />
                        </div>
                        <div className="grid grid-cols-2 gap-3">
                            <div>
                                <label className="text-[10px] text-slate-400 uppercase tracking-wider mb-1 block">Current Value ($)</label>
                                <input type="number" value={nwAssetForm.value} onChange={e => setNwAssetForm(f => ({ ...f, value: e.target.value }))} placeholder="250000"
                                    className="w-full bg-white/5 border border-white/10 rounded-lg px-3 py-2 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-emerald-500/50" />
                            </div>
                            <div>
                                <label className="text-[10px] text-slate-400 uppercase tracking-wider mb-1 block">Type</label>
                                <select value={nwAssetForm.type} onChange={e => setNwAssetForm(f => ({ ...f, type: e.target.value }))}
                                    className="w-full bg-white/5 border border-white/10 rounded-lg px-3 py-2 text-sm text-slate-300 focus:outline-none focus:border-emerald-500/50">
                                    {Object.entries(NW_TYPES).map(([k, v]) => <option key={k} value={k} className="bg-[#0c0e18]">{v.label}</option>)}
                                </select>
                            </div>
                        </div>
                        <button onClick={addNwAsset}
                            className="w-full py-2 bg-emerald-500 hover:bg-emerald-400 rounded-xl text-white text-sm font-medium transition-all">
                            Add Asset
                        </button>
                    </div>

                    {nwAssets.length > 0 && (
                        <div className="space-y-2">
                            <p className="text-xs text-slate-400 font-medium">Manual Assets</p>
                            {nwAssets.map(a => (
                                <div key={a.id} className="flex items-center justify-between py-1.5 px-2 bg-white/[0.02] rounded-lg border border-white/5">
                                    <div>
                                        <p className="text-sm text-slate-200">{a.name}</p>
                                        <p className="text-[10px] text-slate-500">{NW_TYPES[a.type]?.label}</p>
                                    </div>
                                    <div className="flex items-center gap-3">
                                        <span className="font-mono text-sm text-emerald-400">{fmt(a.value)}</span>
                                        <button onClick={() => removeNwAsset(a.id)} className="text-slate-600 hover:text-rose-400 transition-colors"><Trash2 size={13} /></button>
                                    </div>
                                </div>
                            ))}
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
});

export default NetWorth;
