import React, { useMemo } from 'react';
import { DndContext, closestCenter, PointerSensor, useSensor, useSensors } from '@dnd-kit/core';
import { SortableContext, horizontalListSortingStrategy, arrayMove } from '@dnd-kit/sortable';
import {
    PieChart, Pie, Cell, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip,
    ResponsiveContainer, Area, AreaChart
} from 'recharts';
import {
    TrendingUp, TrendingDown, PiggyBank, CreditCard, Wallet,
    Calendar, Target, FileText, ChevronRight, AlertTriangle, X
} from 'lucide-react';
import { fmt, fmtShort } from '../utils/format';
import { CATEGORIES, CHART_COLORS, isCashflow } from '../utils/categories';
import StatCard from '../components/StatCard';
import SortableTile from '../components/SortableTile';
import AnimatedNumber from '../components/AnimatedNumber';
import Tip from '../components/Tip';

export default function Dashboard({
    // data
    summary, netWorth, healthScore, categoryData, budgetProgress, monthlyData,
    insights, recurringPayments, topMerchants, categoryTrends, totalDebtBalance,
    totalDebtPayments, dataRange, dashboardRange, availableMonths, priorityStack,
    savingsData, debtStrategies, subscriptionAudit, actionPlan, wins, runway,
    autoBudgets,
    // state
    transactions, accounts, debts, savingsGoals, isDemoMode, dashboardPeriod,
    tileOrder, piePeriod, drillCategory, selectedCategory, expandedStep,
    categoryBudgets, showBudgetEditor, weeklyFocusDone, calendarMonth,
    calendarDayPopover, merchantOverrides, transferTxIds, dashboardTx,
    // setters
    setActiveTab, setDashboardPeriod, setTileOrder, setPiePeriod,
    setDrillCategory, setSelectedCategory, setExpandedStep,
    setCategoryBudgets, setShowBudgetEditor, setWeeklyFocusDone,
    setCalendarMonth, setCalendarDayPopover,
    // callbacks
    loadDemoData, customTooltip,
}) {
    // ── Local memos (only used in Dashboard) ──
    const tileSensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 8 } }));

    const balanceTrend = useMemo(() => {
        if (dashboardTx.length === 0) return [];
        const periodDates = dashboardTx.map(t => t.date).sort();
        const minDate = periodDates[0], maxDate = periodDates[periodDates.length - 1];
        let running = 0;
        return [...transactions]
            .filter(t => !isNaN(new Date(t.date)))
            .sort((a, b) => new Date(a.date) - new Date(b.date))
            .reduce((acc, t) => {
                running += t.amount;
                if (t.date >= minDate && t.date <= maxDate) {
                    acc.push({ date: t.date, balance: Math.round(running * 100) / 100 });
                }
                return acc;
            }, []);
    }, [transactions, dashboardTx]);

    const incomeExpenseTrend = useMemo(() => {
        const isSingleMonth = /^\d{4}-\d{2}$/.test(dashboardPeriod);
        const map = {};
        dashboardTx.filter(t => {
            return isCashflow(t.category) && t.category !== 'Debt Payments' && !transferTxIds.has(t.id);
        }).forEach(t => {
            const d = new Date(t.date);
            if (isNaN(d)) return;
            const key = isSingleMonth ? t.date : `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
            if (!map[key]) map[key] = { key, income: 0, expenses: 0 };
            if (t.amount > 0) map[key].income += t.amount;
            else map[key].expenses += Math.abs(t.amount);
        });
        return Object.values(map)
            .sort((a, b) => a.key.localeCompare(b.key))
            .map(m => ({
                ...m,
                label: isSingleMonth ? m.key.slice(8) : m.key.slice(5) + '/' + m.key.slice(2, 4),
                net: Math.round((m.income - m.expenses) * 100) / 100,
            }));
    }, [dashboardTx, dashboardPeriod, transferTxIds]);

    const statDeltas = useMemo(() => {
        if (monthlyData.length < 2) return null;
        const sorted = [...monthlyData].sort((a, b) => a.month.localeCompare(b.month));
        const last = sorted[sorted.length - 1];
        const prev = sorted[sorted.length - 2];
        const calc = (curr, prior) => {
            const delta = curr - prior;
            const pct = prior !== 0 ? (delta / Math.abs(prior)) * 100 : 0;
            return { delta, pct };
        };
        return {
            income:   calc(last.income,   prev.income),
            spending: calc(last.expenses, prev.expenses),
            net:      calc(last.income - last.expenses, prev.income - prev.expenses),
        };
    }, [monthlyData]);

    return (
        <div className="space-y-5 animate-fade-in">
            {transactions.length === 0 ? (
                <div className="space-y-4 animate-fade-in">
                    {/* Hero welcome */}
                    <div className="glass-card p-10 text-center relative overflow-hidden">
                        <div className="relative">
                            <div className="w-14 h-14 rounded-xl flex items-center justify-center mx-auto mb-5" style={{ background: '#0ecb81' }}>
                                <TrendingUp size={24} className="text-black" strokeWidth={2.5} />
                            </div>
                            <h2 className="text-2xl font-bold text-white mb-2">You're taking the first step.</h2>
                            <p className="text-slate-400 mb-2 max-w-lg mx-auto leading-relaxed">Financial clarity is the foundation of recovery. This app turns your bank statements into a clear picture — and a clear plan.</p>
                            <p className="text-slate-600 text-sm mb-7 max-w-md mx-auto">No judgment. No jargon. Just your numbers, analyzed honestly.</p>
                            <div className="flex flex-col sm:flex-row gap-3 justify-center">
                                <button onClick={() => setActiveTab('transactions')} className="btn-primary px-7 py-3">
                                    Import My Bank Statements <ChevronRight size={16} className="inline ml-1" />
                                </button>
                                <button onClick={loadDemoData} className="px-7 py-3 bg-violet-500/20 hover:bg-violet-500/30 border border-violet-500/30 text-violet-300 hover:text-white rounded-xl font-medium transition-all hover:scale-105">
                                    🧪 Try with Demo Data
                                </button>
                            </div>
                        </div>
                    </div>
                    {/* 3-step checklist */}
                    {(() => {
                        const steps = [
                            { step: 1, icon: '📥', title: 'Import your bank statements', desc: 'Export a CSV from your bank website and drop it in. Works with TD, RBC, Scotiabank, BMO, CIBC, and most others.', action: 'Import Now', tab: 'transactions', done: accounts.length > 0 },
                            { step: 2, icon: '💳', title: 'Add your debts', desc: 'Enter credit cards, loans, and mortgage balances. The app will build a personalized payoff strategy with exact timelines.', action: 'Add Debts', tab: 'debts', done: debts.length > 0 },
                            { step: 3, icon: '🎯', title: 'Review your Recovery Plan', desc: 'Your 7-step ladder and 30-day sprint are ready once you\'ve imported data. See exactly what to do first and by when.', action: 'View Plan', tab: 'myrecovery', done: accounts.length > 0 && debts.length > 0 },
                        ];
                        const doneCount = steps.filter(s => s.done).length;
                        return (
                            <div className="glass-card p-5">
                                <div className="flex items-center justify-between mb-4">
                                    <h3 className="text-sm font-semibold text-white">Getting Started</h3>
                                    <span className="text-xs text-slate-500">{doneCount}/3 complete</span>
                                </div>
                                <div className="h-1 bg-slate-700/50 rounded-full overflow-hidden mb-5">
                                    <div className="h-full bg-gradient-to-r from-emerald-500 to-cyan-400 rounded-full transition-all duration-500" style={{ width: `${(doneCount / 3) * 100}%` }} />
                                </div>
                                <div className="space-y-3">
                                    {steps.map(s => (
                                        <div key={s.step} className={`flex items-start gap-4 p-4 rounded-xl border transition-all ${s.done ? 'bg-emerald-500/5 border-emerald-500/15' : 'bg-white/[0.02] border-white/[0.07]'}`}>
                                            <div className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 text-sm font-bold ${s.done ? 'bg-emerald-500 text-white' : 'bg-slate-700/50 border border-slate-600/50 text-slate-400'}`}>
                                                {s.done ? '✓' : s.step}
                                            </div>
                                            <div className="flex-1 min-w-0">
                                                <div className="flex items-center gap-2">
                                                    <span className="text-base">{s.icon}</span>
                                                    <h4 className={`text-sm font-semibold ${s.done ? 'text-emerald-400' : 'text-white'}`}>{s.title}</h4>
                                                </div>
                                                <p className="text-xs text-slate-500 mt-1 leading-relaxed">{s.desc}</p>
                                            </div>
                                            {!s.done && (
                                                <button onClick={() => setActiveTab(s.tab)} className="shrink-0 text-xs text-emerald-400 hover:text-emerald-300 border border-emerald-500/30 px-3 py-1.5 rounded-lg transition-all whitespace-nowrap">
                                                    {s.action} →
                                                </button>
                                            )}
                                        </div>
                                    ))}
                                </div>
                            </div>
                        );
                    })()}
                </div>
            ) : (
                <>
                    {/* ── 1. DATA RANGE + PERIOD FILTER + STAT TILES ── */}
                    <div className="flex items-center gap-2 flex-wrap">
                        <div className="flex items-center gap-2 text-xs">
                            <Calendar size={12} className="text-emerald-400" />
                            <span className="text-slate-400 font-medium">{dashboardPeriod === 'all' ? dataRange.label : dashboardRange.label}</span>
                            <span className="text-slate-700">·</span>
                            <span className="text-slate-500">{dashboardTx.length} transactions</span>
                            {transferTxIds.size > 0 && <span className="text-sky-600">· {Math.floor(transferTxIds.size / 2)} transfers excluded</span>}
                        </div>
                        <div className="flex items-center gap-0.5 p-0.5 rounded-xl ml-auto" style={{ background: 'rgba(56,191,255,0.04)', border: '1px solid rgba(56,191,255,0.1)' }}>
                            {[
                                { key: 'all', label: 'All' },
                                { key: 'last6', label: '6 Mo' },
                                { key: 'last3', label: '3 Mo' },
                                ...availableMonths.slice(-4).reverse().map(m => ({
                                    key: m,
                                    label: new Date(m + '-02').toLocaleDateString('en-US', { month: 'short', year: '2-digit' })
                                }))
                            ].map(p => (
                                <button key={p.key} onClick={() => setDashboardPeriod(p.key)}
                                    className="text-[11px] px-2.5 py-1.5 rounded-lg font-semibold transition-all"
                                    style={dashboardPeriod === p.key
                                        ? { background: 'rgba(56,191,255,0.15)', color: '#38BFFF', boxShadow: '0 0 12px rgba(56,191,255,0.2)' }
                                        : { color: 'var(--text-faint)' }}>
                                    {p.label}
                                </button>
                            ))}
                        </div>
                    </div>

                    {(() => {
                        const tileMap = {
                            networth: { label: 'Net Worth',        value: netWorth.net,            icon: PiggyBank,    sub: netWorth.assets > 0 ? `${fmt(netWorth.assets)} assets · ${fmt(netWorth.liabilities)} owed` : 'Set account balances', themeColor: '#A78BFA', glowColor: 'rgba(167,139,250,0.35)', numClass: 'num-neutral' },
                            net:      { label: 'Net Cash Flow',    value: summary.monthlyNet,      icon: Wallet,       sub: summary.monthlyNet >= 0 ? 'monthly surplus' : 'monthly deficit', themeColor: '#38BFFF', glowColor: 'rgba(56,191,255,0.35)', numClass: 'num-neutral', deltaKey: 'net', deltaGoodDir: 1 },
                            income:   { label: 'Monthly Income',   value: summary.monthlyIncome,   icon: TrendingUp,   sub: `${fmt(summary.income)} total`, themeColor: '#10F0A0', glowColor: 'rgba(16,240,160,0.4)', numClass: 'num-income', deltaKey: 'income', deltaGoodDir: 1 },
                            spending: { label: 'Monthly Spending', value: summary.monthlySpending, icon: TrendingDown, sub: `${fmt(summary.spending)} total`, themeColor: '#FF5C7A', glowColor: 'rgba(255,92,122,0.4)', numClass: 'num-expense', negative: true, deltaKey: 'spending', deltaGoodDir: -1 },
                            debt:     { label: 'Total Debt',       value: totalDebtBalance,        icon: CreditCard,   sub: `${debts.length} active debt${debts.length !== 1 ? 's' : ''}`, themeColor: '#FBBF24', glowColor: 'rgba(251,191,36,0.35)', numClass: '', negative: true },
                        };
                        const orderedKeys = tileOrder.filter(k => tileMap[k]);
                        return (
                            <DndContext sensors={tileSensors} collisionDetection={closestCenter} onDragEnd={({ active, over }) => {
                                if (over && active.id !== over.id) {
                                    setTileOrder(prev => { const o = prev.filter(k => tileMap[k]); return arrayMove(o, o.indexOf(active.id), o.indexOf(over.id)); });
                                }
                            }}>
                                <SortableContext items={orderedKeys} strategy={horizontalListSortingStrategy}>
                                    <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
                                        {orderedKeys.map((key, i) => {
                                            const card = tileMap[key];
                                            const d = card.deltaKey && statDeltas ? statDeltas[card.deltaKey] : null;
                                            const isGood = d ? (d.delta * (card.deltaGoodDir || 1)) > 0 : null;
                                            return (
                                                <SortableTile key={key} id={key}>
                                                    <div className={`glass-card stat-card p-5 card-lift animate-slide-up stagger-${i+1}`}
                                                        style={{ borderTop: `1px solid ${card.themeColor}45`, boxShadow: `0 12px 40px rgba(0,0,0,0.6), 0 0 40px ${card.glowColor.replace('0.', '0.0')}, 0 1px 0 rgba(255,255,255,0.04) inset`, height: '100%' }}>
                                                        <div className="flex items-start justify-between mb-5">
                                                            <span style={{ fontSize: 10, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.1em', color: `${card.themeColor}80` }}>{card.label}</span>
                                                            <div className="flex items-center gap-1.5">
                                                                {d && Math.abs(d.pct) > 0.5 && (
                                                                    <span style={{ fontSize: 9, fontFamily: 'DM Mono, monospace', padding: '2px 6px', borderRadius: 4, fontWeight: 700, color: isGood ? '#10F0A0' : '#FF5C7A', background: isGood ? 'rgba(16,240,160,0.1)' : 'rgba(255,92,122,0.1)', border: `1px solid ${isGood ? 'rgba(16,240,160,0.25)' : 'rgba(255,92,122,0.25)'}` }}>
                                                                        {d.delta > 0 ? '▲' : '▼'} {Math.abs(d.pct).toFixed(0)}%
                                                                    </span>
                                                                )}
                                                                <div style={{ width: 30, height: 30, borderRadius: 8, background: `${card.themeColor}14`, display: 'flex', alignItems: 'center', justifyContent: 'center', border: `1px solid ${card.themeColor}25`, boxShadow: `0 0 14px ${card.glowColor}` }}>
                                                                    <card.icon size={13} style={{ color: card.themeColor }} strokeWidth={2.2} />
                                                                </div>
                                                            </div>
                                                        </div>
                                                        {/* Six-figure balances overflow a fixed 2rem tile and wrap mid-number
                                                            ("-$547,265.6 / 7"). Step the size down as the figure gets longer
                                                            so it always stays on one line. */}
                                                        <p className={`stat-value ${card.numClass === 'num-neutral' && Number(card.value) < 0 ? 'num-expense' : card.numClass}`} style={{ color: card.numClass ? undefined : card.themeColor, textShadow: `0 0 30px ${card.glowColor}`, fontSize: (() => { const len = fmt(Math.abs(card.value)).length + (((card.negative || Number(card.value) < 0)) ? 1 : 0); return len > 14 ? '1.45rem' : len > 12 ? '1.7rem' : '2rem'; })(), whiteSpace: 'nowrap' }}>
                                                            {/* Tiles that always represent an outflow (spending, debt) are
                                                                passed a positive magnitude and carry `negative`. Everything
                                                                else must take its sign from the value, or a negative net
                                                                worth renders as a positive one. */}
                                                            {(card.negative || Number(card.value) < 0) ? '-' : ''}{fmt(Math.abs(card.value))}
                                                        </p>
                                                        <p style={{ fontSize: 10, color: 'var(--text-faint)', marginTop: 10, fontWeight: 500, letterSpacing: '0.02em' }}>{card.sub}</p>
                                                    </div>
                                                </SortableTile>
                                            );
                                        })}
                                    </div>
                                </SortableContext>
                            </DndContext>
                        );
                    })()}

                    {/* ── BUDGET ALERTS ── */}
                    {budgetProgress.filter(b => b.pct >= 90).length > 0 && (
                        <div className="flex flex-wrap gap-2 p-3 bg-amber-500/5 border border-amber-500/20 rounded-xl">
                            <AlertTriangle size={14} className="text-amber-400 shrink-0 mt-0.5" />
                            <div className="flex-1 min-w-0">
                                <p className="text-xs font-semibold text-amber-300 mb-1.5">Budget Alert</p>
                                <div className="flex flex-wrap gap-2">
                                    {budgetProgress.filter(b => b.pct >= 90).map(b => (
                                        <span key={b.cat} className={`text-[11px] px-2.5 py-1 rounded-full font-medium border ${b.pct > 100 ? 'bg-rose-500/15 border-rose-500/30 text-rose-300' : 'bg-amber-500/15 border-amber-500/30 text-amber-300'}`}>
                                            {b.cat} {b.pct > 100 ? `${fmt(b.spent - b.budget)} over` : `${b.pct}%`}
                                        </span>
                                    ))}
                                </div>
                            </div>
                            <button onClick={() => setActiveTab('myrecovery')} className="text-[10px] text-amber-400 hover:text-amber-200 border border-amber-500/25 px-2.5 py-1 rounded-lg shrink-0 transition-colors self-center">View →</button>
                        </div>
                    )}

                    {/* ── 2. HEALTH SCORE + SAVINGS RATE ── */}
                    {(healthScore || summary.monthlyIncome > 0) && (
                        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                            {/* Health Score */}
                            {healthScore && (
                                <div className="glass-card p-5 flex items-center gap-5">
                                    <div className="relative shrink-0" style={{ width: 88, height: 88 }}>
                                        <svg viewBox="0 0 88 88" width="88" height="88" style={{ transform: 'rotate(-90deg)' }}>
                                            <defs>
                                                <linearGradient id="healthRingGrad" x1="0%" y1="0%" x2="100%" y2="0%">
                                                    <stop offset="0%" stopColor={healthScore.color} stopOpacity="0.7" />
                                                    <stop offset="100%" stopColor={healthScore.color} />
                                                </linearGradient>
                                                <filter id="healthGlow">
                                                    <feGaussianBlur stdDeviation="3" result="blur"/>
                                                    <feMerge><feMergeNode in="blur"/><feMergeNode in="SourceGraphic"/></feMerge>
                                                </filter>
                                            </defs>
                                            <circle cx="44" cy="44" r="36" fill="none" stroke="rgba(255,255,255,0.05)" strokeWidth="8" />
                                            <circle cx="44" cy="44" r="36" fill="none"
                                                stroke="url(#healthRingGrad)" strokeWidth="8"
                                                strokeLinecap="round"
                                                strokeDasharray={`${(healthScore.score / 100) * 226.2} 226.2`}
                                                filter="url(#healthGlow)"
                                                style={{ transition: 'stroke-dasharray 1s ease-out' }} />
                                        </svg>
                                        <div className="absolute inset-0 flex flex-col items-center justify-center">
                                            <span className="text-2xl font-bold leading-none" style={{ color: healthScore.color }}>{healthScore.score}</span>
                                            <span className="text-[9px] text-slate-500 font-medium">/ 100</span>
                                        </div>
                                    </div>
                                    <div className="flex-1 min-w-0">
                                        <div className="flex items-center gap-2 mb-3">
                                            <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Financial Health</p>
                                            <span className="text-[10px] font-bold px-2 py-0.5 rounded-full" style={{ background: `${healthScore.color}20`, color: healthScore.color }}>{healthScore.label}</span>
                                        </div>
                                        {healthScore.factors && (
                                            <div className="space-y-1.5">
                                                {healthScore.factors.map((f, i) => {
                                                    const sc = f.status === 'great' ? '#0ecb81' : f.status === 'good' ? '#3b82f6' : f.status === 'fair' ? '#f59e0b' : '#ef4444';
                                                    const bp = f.status === 'great' ? 100 : f.status === 'good' ? 72 : f.status === 'fair' ? 46 : 22;
                                                    return (
                                                        <div key={i} className="flex items-center gap-2.5" title={f.desc}>
                                                            {/* Labels get real room — at w-16 every factor past
                                                                "Savings Rate" truncated to "Spending T…". */}
                                                            <span className="text-[11px] text-slate-300 w-[104px] shrink-0 leading-tight">{f.name}</span>
                                                            <div className="flex-1 h-1.5 bg-slate-700/50 rounded-full overflow-hidden min-w-[40px]">
                                                                <div className="h-full rounded-full transition-all duration-500" style={{ width: `${bp}%`, background: sc }} />
                                                            </div>
                                                            <span className="text-[11px] font-mono w-[92px] text-right shrink-0 leading-tight" style={{ color: sc }}>{f.value}</span>
                                                        </div>
                                                    );
                                                })}
                                            </div>
                                        )}
                                    </div>
                                </div>
                            )}
                            {/* Savings Rate gauge */}
                            {summary.monthlyIncome > 0 && (() => {
                                const rate = Math.max(-99, Math.min(99, Math.round((summary.monthlyNet / summary.monthlyIncome) * 100)));
                                const color = rate >= 20 ? '#10F0A0' : rate >= 10 ? '#38BFFF' : rate >= 0 ? '#f59e0b' : '#FF5C7A';
                                const label = rate >= 20 ? 'Excellent' : rate >= 10 ? 'Good' : rate >= 0 ? 'Tight' : 'Deficit';
                                const dash = (Math.max(0, Math.min(rate, 50)) / 50) * 226.2;
                                return (
                                    <div className="glass-card p-5 flex items-center gap-5">
                                        <div className="relative shrink-0" style={{ width: 88, height: 88 }}>
                                            <svg viewBox="0 0 88 88" width="88" height="88" style={{ transform: 'rotate(-90deg)' }}>
                                                <circle cx="44" cy="44" r="36" fill="none" stroke="rgba(255,255,255,0.05)" strokeWidth="8" />
                                                <circle cx="44" cy="44" r="36" fill="none"
                                                    stroke={color} strokeWidth="8" strokeLinecap="round"
                                                    strokeDasharray={`${Math.max(0, dash)} 226.2`}
                                                    style={{ filter: `drop-shadow(0 0 6px ${color}80)`, transition: 'stroke-dasharray 1s ease-out' }} />
                                            </svg>
                                            <div className="absolute inset-0 flex flex-col items-center justify-center">
                                                <span className="text-2xl font-bold leading-none" style={{ color }}>{rate}%</span>
                                                <span className="text-[9px] text-slate-500 font-medium">saved</span>
                                            </div>
                                        </div>
                                        <div className="flex-1 min-w-0">
                                            <div className="flex items-center gap-2 mb-3">
                                                <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Savings Rate</p>
                                                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full" style={{ background: `${color}20`, color }}>{label}</span>
                                            </div>
                                            <div className="space-y-1.5">
                                                {[
                                                    { l: 'Income / mo', v: fmt(summary.monthlyIncome), c: '#10F0A0' },
                                                    { l: 'Spending / mo', v: fmt(summary.monthlySpending), c: '#FF5C7A' },
                                                    { l: 'Net / mo', v: (summary.monthlyNet >= 0 ? '+' : '') + fmt(summary.monthlyNet), c: summary.monthlyNet >= 0 ? '#38BFFF' : '#FF5C7A' },
                                                ].map(row => (
                                                    <div key={row.l} className="flex justify-between items-center text-[11px]">
                                                        <span className="text-slate-500">{row.l}</span>
                                                        <span className="font-mono font-semibold" style={{ color: row.c }}>{row.v}</span>
                                                    </div>
                                                ))}
                                            </div>
                                        </div>
                                    </div>
                                );
                            })()}
                        </div>
                    )}

                    {/* ── 3. SPENDING PIE + BUDGET TRACKER ── */}
                    <div className="grid grid-cols-1 lg:grid-cols-5 gap-4">
                        {/* Spending pie (3/5) */}
                        <div className="glass-card p-5 lg:col-span-3">
                            <div className="flex items-center justify-between mb-3 flex-wrap gap-2">
                                <div>
                                    <h3 className="text-base font-semibold text-white">Spending by Category</h3>
                                    <p className="text-[10px] text-slate-500 mt-0.5">{dashboardPeriod === 'all' ? 'All time' : dashboardPeriod === 'last3' ? 'Last 3 months' : dashboardPeriod === 'last6' ? 'Last 6 months' : dashboardPeriod} · synced with period filter</p>
                                </div>
                                {selectedCategory && (
                                    <button onClick={() => setSelectedCategory(null)} className="text-xs text-slate-400 hover:text-white flex items-center gap-1 border border-white/10 px-2 py-1 rounded-lg transition-all">
                                        <X size={11} /> {selectedCategory}
                                    </button>
                                )}
                            </div>
                            {(() => {
                                const pieTxSource = dashboardTx;
                                const pieData = categoryData;

                                if (!pieData.length) return <p className="text-slate-500 text-sm">No spending data for this period</p>;
                                return (
                                    <>
                                    <div className="flex gap-4">
                                        <div className="shrink-0">
                                            <div className="relative" style={{ width: 160, height: 160 }}>
                                                <ResponsiveContainer width={160} height={160}>
                                                    <PieChart>
                                                        <Pie data={pieData} cx="50%" cy="50%" innerRadius={42} outerRadius={76} paddingAngle={2} dataKey="value"
                                                            onClick={(data) => setSelectedCategory(prev => prev === data.name ? null : data.name)}
                                                            style={{ cursor: 'pointer' }}>
                                                            {pieData.map((c, i) => <Cell key={i} fill={c.color} opacity={!selectedCategory || selectedCategory === c.name ? 1 : 0.3} />)}
                                                        </Pie>
                                                        <Tooltip formatter={(v) => fmt(v)} />
                                                    </PieChart>
                                                </ResponsiveContainer>
                                                {/* Center label — total spending for period */}
                                                <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
                                                    <span className="text-[9px] text-slate-500 uppercase tracking-wide leading-none mb-0.5">spent</span>
                                                    <span className="text-[13px] font-bold font-mono text-white leading-none">
                                                        {fmtShort(pieData.reduce((s, c) => s + c.value, 0))}
                                                    </span>
                                                </div>
                                            </div>
                                            <p className="text-[9px] text-slate-600 text-center mt-1">Click a slice to drill in</p>
                                            {summary.debtPaymentsVol > 0 && (
                                                <p className="text-[9px] text-slate-500 text-center mt-0.5">
                                                    +{fmtShort(summary.debtPaymentsVol)} debt pmts
                                                </p>
                                            )}
                                        </div>
                                        <div className="flex-1 space-y-1.5 overflow-y-auto max-h-[170px] pr-1">
                                            {pieData.map((c, i) => (
                                                <div key={i} onClick={() => setSelectedCategory(prev => prev === c.name ? null : c.name)}
                                                    className={`flex items-center gap-2 text-xs cursor-pointer rounded-lg px-1 py-0.5 transition-all ${selectedCategory === c.name ? 'bg-white/[0.07]' : 'hover:bg-white/[0.03]'}`}>
                                                    <div className="w-2 h-2 rounded-full shrink-0" style={{ background: c.color }} />
                                                    <span className="text-slate-300 truncate flex-1">{c.name}</span>
                                                    {categoryTrends[c.name] === 'rising'  && <span className="text-rose-400 text-[10px]">▲</span>}
                                                    {categoryTrends[c.name] === 'falling' && <span className="text-emerald-400 text-[10px]">▼</span>}
                                                    <span className="font-mono text-slate-400 w-8 text-right">{c.pct.toFixed(0)}%</span>
                                                    <span className="font-mono text-white w-16 text-right">{fmt(c.value)}</span>
                                                </div>
                                            ))}
                                        </div>
                                    </div>
                                    {/* Enhanced category drilldown */}
                                    {selectedCategory && (() => {
                                        const catTxs = pieTxSource
                                            .filter(t => t.category === selectedCategory && t.amount < 0 && !transferTxIds.has(t.id))
                                            .sort((a, b) => new Date(b.date) - new Date(a.date));
                                        const catColor = CATEGORIES.find(c => c.name === selectedCategory)?.color || '#94a3b8';
                                        const catTotal = catTxs.reduce((s,t) => s + Math.abs(t.amount), 0);
                                        const catAvg = catTxs.length > 0 ? catTotal / catTxs.length : 0;
                                        const catMax = catTxs.length > 0 ? Math.max(...catTxs.map(t => Math.abs(t.amount))) : 0;
                                        // Merchant breakdown
                                        const merchantMap = {};
                                        catTxs.forEach(t => {
                                            const key = t.description.substring(0, 24).trim();
                                            if (!merchantMap[key]) merchantMap[key] = { total: 0, count: 0 };
                                            merchantMap[key].total += Math.abs(t.amount);
                                            merchantMap[key].count++;
                                        });
                                        const topMerchantsLocal = Object.entries(merchantMap).sort((a,b) => b[1].total - a[1].total).slice(0, 5);
                                        const handleExportPdf = async () => {
                                            try {
                                                const { default: jsPDF } = await import('jspdf');
                                                const { default: autoTable } = await import('jspdf-autotable');
                                                const doc = new jsPDF();
                                                doc.setFontSize(16);
                                                doc.text(`${selectedCategory} — Transaction Report`, 14, 22);
                                                doc.setFontSize(10);
                                                doc.setTextColor(100);
                                                doc.text(`Total: ${fmt(catTotal)} · ${catTxs.length} transactions · Avg: ${fmt(catAvg)}`, 14, 30);
                                                const rows = catTxs.map(t => [t.date, t.description.substring(0,38), fmt(Math.abs(t.amount))]);
                                                autoTable(doc, { head: [['Date','Description','Amount']], body: rows, startY: 36, styles: { fontSize: 9 }, headStyles: { fillColor: [14, 203, 129] } });
                                                doc.save(`${selectedCategory.replace(/\s+/g,'-')}-transactions.pdf`);
                                            } catch(e) { alert('PDF export failed. Make sure jspdf is installed.'); }
                                        };
                                        return (
                                            <div className="mt-4 pt-4 border-t border-white/[0.06] animate-fade-in">
                                                <div className="flex items-center justify-between mb-3">
                                                    <p className="text-xs font-semibold" style={{ color: catColor }}>{selectedCategory}</p>
                                                    <button onClick={handleExportPdf} className="text-[10px] px-2.5 py-1 rounded-lg font-medium flex items-center gap-1 transition-all"
                                                        style={{ background: 'rgba(16,240,160,0.1)', color: '#10F0A0', border: '1px solid rgba(16,240,160,0.25)' }}>
                                                        <FileText size={10} /> Export PDF
                                                    </button>
                                                </div>
                                                {/* Stats row */}
                                                <div className="grid grid-cols-3 gap-2 mb-3">
                                                    {[{l:'Total',v:fmt(catTotal)},{l:'Transactions',v:catTxs.length},{l:'Avg / Tx',v:fmt(catAvg)}].map(s=>(
                                                        <div key={s.l} className="text-center py-2 rounded-lg bg-white/[0.02]">
                                                            <p className="text-[10px] text-slate-500 mb-0.5">{s.l}</p>
                                                            <p className="text-xs font-mono font-semibold text-white">{s.v}</p>
                                                        </div>
                                                    ))}
                                                </div>
                                                {/* Top merchants */}
                                                {topMerchantsLocal.length > 0 && (
                                                    <div className="mb-3">
                                                        <p className="text-[10px] text-slate-500 uppercase tracking-wide mb-1">Top Merchants</p>
                                                        <div className="space-y-1">
                                                            {topMerchantsLocal.map(([name, data], i) => (
                                                                <div key={i} className="flex items-center justify-between text-xs">
                                                                    <span className="text-slate-400 truncate flex-1">{name}</span>
                                                                    <span className="text-[10px] text-slate-500 mx-2">{data.count}x</span>
                                                                    <span className="font-mono text-rose-400 shrink-0">{fmt(data.total)}</span>
                                                                </div>
                                                            ))}
                                                        </div>
                                                    </div>
                                                )}
                                                {/* Transaction list */}
                                                <div className="space-y-1 max-h-40 overflow-y-auto">
                                                    {catTxs.slice(0, 20).map((t, i) => (
                                                        <div key={i} className="flex items-center justify-between text-xs py-1 border-b border-white/[0.04] last:border-0">
                                                            <span className="text-slate-500 w-20 shrink-0">{t.date}</span>
                                                            <span className="text-slate-300 truncate flex-1 mx-2">{t.description.substring(0, 32)}</span>
                                                            <span className="font-mono text-rose-400 shrink-0">{fmt(Math.abs(t.amount))}</span>
                                                        </div>
                                                    ))}
                                                </div>
                                            </div>
                                        );
                                    })()}
                                    </>
                                );
                            })()}
                        </div>

                        {/* Budget Tracker (2/5) */}
                        <div className="glass-card p-5 lg:col-span-2">
                            <div className="flex items-center justify-between mb-3">
                                <div>
                                    <h3 className="text-sm font-semibold text-white flex items-center gap-2"><Target size={13} className="text-amber-400" /> Budget Tracker</h3>
                                    <p className="text-[10px] text-slate-500">This month vs targets</p>
                                </div>
                                <button onClick={() => setShowBudgetEditor(e => !e)}
                                    className="text-[10px] text-slate-400 hover:text-white border border-white/10 hover:border-white/20 px-2.5 py-1 rounded-lg transition-all">
                                    {showBudgetEditor ? 'Done' : 'Edit'}
                                </button>
                            </div>
                            {showBudgetEditor && (
                                <div className="mb-4 p-3 bg-white/[0.02] rounded-xl border border-white/5">
                                    <p className="text-[10px] text-slate-500 mb-2">Set monthly targets — blank = auto from history.</p>
                                    <div className="grid grid-cols-1 gap-1.5">
                                        {CATEGORIES.filter(c => !['Income', 'Transfers'].includes(c.name)).map(cat => (
                                            <div key={cat.name} className="flex items-center gap-2 bg-white/[0.02] border border-white/5 rounded-lg px-2.5 py-1.5">
                                                <cat.icon size={10} style={{ color: cat.color }} className="shrink-0" />
                                                <span className="text-[10px] text-slate-400 truncate flex-1">{cat.name}</span>
                                                <input type="number" placeholder="auto"
                                                    value={categoryBudgets[cat.name] ?? ''}
                                                    onChange={e => setCategoryBudgets(prev => ({ ...prev, [cat.name]: e.target.value }))}
                                                    className="w-14 bg-transparent text-[10px] text-right text-white border-b border-white/10 focus:border-emerald-500 outline-none font-mono" />
                                            </div>
                                        ))}
                                    </div>
                                </div>
                            )}
                            {(budgetProgress.length > 0 || autoBudgets.length > 0) ? (
                                <div className="space-y-2">
                                    {(budgetProgress.length > 0 ? budgetProgress.map(b => ({ cat: b.cat, spent: b.spent, budget: b.budget, pct: b.pct })) : autoBudgets.map(b => ({ cat: b.category, spent: b.actual, budget: b.budget, pct: b.pct }))).map((b, i) => {
                                        const over = b.pct > 100, warn = b.pct > 80;
                                        return (
                                            <div key={i} className={`p-2.5 rounded-xl border ${over ? 'bg-rose-500/5 border-rose-500/20' : warn ? 'bg-amber-500/5 border-amber-500/15' : 'bg-white/[0.015] border-white/5'}`}>
                                                <div className="flex justify-between text-xs mb-1">
                                                    <span className="text-slate-300 font-medium truncate">{b.cat}</span>
                                                    <span className={`font-mono ml-2 shrink-0 text-[11px] ${over ? 'text-rose-400' : warn ? 'text-amber-400' : 'text-slate-500'}`}>{fmt(b.spent)}<span className="text-slate-600">/{fmt(b.budget)}</span></span>
                                                </div>
                                                <div className="h-1 bg-slate-700/50 rounded-full overflow-hidden">
                                                    <div className={`h-full rounded-full transition-all ${over ? 'bg-rose-500' : warn ? 'bg-amber-500' : 'bg-emerald-500'}`} style={{ width: `${Math.min(100, b.pct)}%` }} />
                                                </div>
                                            </div>
                                        );
                                    })}
                                </div>
                            ) : (
                                <p className="text-xs text-slate-500 text-center py-8">Click "Edit" to set monthly targets.</p>
                            )}
                        </div>
                    </div>

                    {/* ── 4. CHARTS — Income/Expense area + Monthly Net bars ── */}
                    {incomeExpenseTrend.length > 0 && (
                        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                            {/* Income vs Expenses area chart */}
                            <div className="glass-card p-5">
                                <h3 className="text-sm font-semibold text-white mb-0.5">Income vs Expenses</h3>
                                <p className="text-[10px] text-slate-500 mb-3">Monthly · synced with period filter</p>
                                <div className="flex items-center gap-4 mb-3" style={{ fontSize: 11 }}>
                                    {[['Income','#10F0A0'],['Expenses','#FF5C7A'],['Net','#A78BFA']].map(([lbl, c]) => (
                                        <span key={lbl} className="flex items-center gap-1.5">
                                            <span style={{ width: 14, height: 2, background: c, display: 'inline-block', borderRadius: 2 }} />
                                            <span style={{ color: 'var(--text-muted)' }}>{lbl}</span>
                                        </span>
                                    ))}
                                </div>
                                <ResponsiveContainer width="100%" height={180}>
                                    <AreaChart data={incomeExpenseTrend} margin={{ top: 4, right: 4, left: 0, bottom: 0 }}>
                                        <defs>
                                            <linearGradient id="incomeFill2" x1="0" y1="0" x2="0" y2="1">
                                                <stop offset="0%" stopColor="#10F0A0" stopOpacity={0.25} />
                                                <stop offset="100%" stopColor="#10F0A0" stopOpacity={0} />
                                            </linearGradient>
                                            <linearGradient id="expenseFill2" x1="0" y1="0" x2="0" y2="1">
                                                <stop offset="0%" stopColor="#FF5C7A" stopOpacity={0.2} />
                                                <stop offset="100%" stopColor="#FF5C7A" stopOpacity={0} />
                                            </linearGradient>
                                            <linearGradient id="netFill2" x1="0" y1="0" x2="0" y2="1">
                                                <stop offset="0%" stopColor="#A78BFA" stopOpacity={0.15} />
                                                <stop offset="100%" stopColor="#A78BFA" stopOpacity={0} />
                                            </linearGradient>
                                        </defs>
                                        <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.04)" vertical={false} />
                                        <XAxis dataKey="label" stroke="transparent" tick={{ fill: '#4B5563', fontSize: 10 }} axisLine={false} tickLine={false} />
                                        <YAxis stroke="transparent" tick={{ fill: '#4B5563', fontSize: 10 }} tickFormatter={v => fmtShort(v)} width={44} axisLine={false} tickLine={false} />
                                        <Tooltip formatter={(v, n) => [fmt(v), n]} contentStyle={{ background: 'rgba(3,8,16,0.92)', border: '1px solid rgba(255,255,255,0.1)', borderRadius: 8, fontSize: 11 }} />
                                        <Area type="monotone" dataKey="income" stroke="#10F0A0" strokeWidth={2} fill="url(#incomeFill2)" dot={false} activeDot={{ r: 4, fill: '#10F0A0', stroke: '#030810', strokeWidth: 2 }} isAnimationActive={false} />
                                        <Area type="monotone" dataKey="expenses" stroke="#FF5C7A" strokeWidth={2} fill="url(#expenseFill2)" dot={false} activeDot={{ r: 4, fill: '#FF5C7A', stroke: '#030810', strokeWidth: 2 }} isAnimationActive={false} />
                                        <Area type="monotone" dataKey="net" stroke="#A78BFA" strokeWidth={1.5} fill="url(#netFill2)" dot={false} activeDot={{ r: 3, fill: '#A78BFA', stroke: '#030810', strokeWidth: 2 }} isAnimationActive={false} />
                                    </AreaChart>
                                </ResponsiveContainer>
                            </div>
                            {/* Monthly Net cash flow bars */}
                            <div className="glass-card p-5">
                                <h3 className="text-sm font-semibold text-white mb-0.5">Monthly Net</h3>
                                <p className="text-[10px] text-slate-500 mb-3">Green = surplus · Red = deficit</p>
                                <ResponsiveContainer width="100%" height={180}>
                                    <BarChart data={incomeExpenseTrend} margin={{ top: 4, right: 4, left: 0, bottom: 0 }}>
                                        <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.04)" vertical={false} />
                                        <XAxis dataKey="label" stroke="transparent" tick={{ fill: '#4B5563', fontSize: 10 }} axisLine={false} tickLine={false} />
                                        <YAxis stroke="transparent" tick={{ fill: '#4B5563', fontSize: 10 }} tickFormatter={v => fmtShort(v)} width={44} axisLine={false} tickLine={false} />
                                        <Tooltip formatter={(v) => [fmt(v), 'Net']} contentStyle={{ background: 'rgba(3,8,16,0.92)', border: '1px solid rgba(255,255,255,0.1)', borderRadius: 8, fontSize: 11 }} />
                                        <Bar dataKey="net" radius={[3, 3, 0, 0]} isAnimationActive={false}>
                                            {incomeExpenseTrend.map((entry, i) => (
                                                <Cell key={i} fill={entry.net >= 0 ? '#10F0A0' : '#FF5C7A'} fillOpacity={0.8} />
                                            ))}
                                        </Bar>
                                    </BarChart>
                                </ResponsiveContainer>
                            </div>
                        </div>
                    )}

                    {/* ── 5. RUNNING BALANCE ── */}
                    {balanceTrend.length > 0 && (
                        <div className="glass-card p-5">
                            <h3 className="text-sm font-semibold text-white mb-0.5">Running Balance</h3>
                            <p className="text-[10px] text-slate-500 mb-3">Cumulative balance · synced with period filter</p>
                            <ResponsiveContainer width="100%" height={180}>
                                <AreaChart data={balanceTrend}>
                                    <defs>
                                        <linearGradient id="balGrad" x1="0" y1="0" x2="0" y2="1">
                                            <stop offset="5%" stopColor="#0ecb81" stopOpacity={0.25} />
                                            <stop offset="95%" stopColor="#0ecb81" stopOpacity={0} />
                                        </linearGradient>
                                    </defs>
                                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.04)" vertical={false} />
                                    <XAxis dataKey="date" tick={{ fill: '#475569', fontSize: 10 }} axisLine={false} tickLine={false} interval="preserveStartEnd" />
                                    <YAxis tick={{ fill: '#475569', fontSize: 10 }} tickFormatter={fmtShort} width={48} axisLine={false} tickLine={false} />
                                    <Tooltip formatter={(v) => [fmt(v), 'Balance']} contentStyle={{ background: 'rgba(3,8,16,0.92)', border: '1px solid rgba(255,255,255,0.1)', borderRadius: 8, fontSize: 11 }} />
                                    <Area type="monotone" dataKey="balance" stroke="#0ecb81" fill="url(#balGrad)" strokeWidth={2} dot={false} isAnimationActive={false} />
                                </AreaChart>
                            </ResponsiveContainer>
                        </div>
                    )}

                </>
            )}
        </div>
    );
}
