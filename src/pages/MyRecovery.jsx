import React, { useState, useMemo } from 'react';
import {
    BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
    AreaChart, Area, LineChart, Line, Cell
} from 'recharts';
import {
    Target, PiggyBank, Stethoscope, Plus, Trash2, CreditCard, TrendingUp,
    FileText, Zap, Calendar, ChevronLeft, ChevronRight, X, Repeat, BarChart3,
    AlertTriangle, Tv, DollarSign
} from 'lucide-react';
import { fmt, fmtShort } from '../utils/format';
import { CATEGORIES, CHART_COLORS } from '../utils/categories';
import Tip from '../components/Tip';

export default function MyRecovery({
    // data
    summary, netWorth, totalDebtBalance, totalDebtPayments, savingsData,
    priorityStack, categoryData, healthScore, recurringPayments, suspiciousFlags,
    budgetProgress, spendingCuts, debtStrategies, transferTxIds, wins, runway,
    subscriptionAudit, transactions, accounts, debts, autoBudgets, dashboardTx,
    accountBalances, nwAssets,
    // state
    savingsGoals, recoverySubTab, showWeeklyCheckin, weeklyCheckinForm,
    weeklyCheckin, expandedStep, pdfExporting, recoveryNotes, calendarMonth,
    calendarDayPopover, categoryBudgets, showGoalForm, editingGoalId, goalForm,
    merchantOverrides,
    // setters
    setRecoverySubTab, setShowWeeklyCheckin, setWeeklyCheckinForm, setWeeklyCheckin,
    setExpandedStep, setPdfExporting, setRecoveryNotes, setCalendarMonth,
    setCalendarDayPopover, setActiveTab, setCategoryBudgets, setShowGoalForm,
    setEditingGoalId, setGoalForm, setSavingsGoals,
    // callbacks
    customTooltip, addGoal, removeGoal, editGoal, updateGoalProgress,
}) {
    // ── Local state (only used in MyRecovery) ──
    const [extraSavings, setExtraSavings] = useState(100);

    // ── Local memos ──
    const calendarData = useMemo(() => {
        const [year, month] = calendarMonth.split('-').map(Number);
        const daysInMonth = new Date(year, month, 0).getDate();
        const firstDay = new Date(year, month - 1, 1).getDay();
        const days = {};
        const monthStr = calendarMonth;
        transactions
            .filter(t => t.date && t.date.startsWith(monthStr))
            .forEach(t => {
                const day = parseInt(t.date.slice(8, 10), 10);
                if (!days[day]) days[day] = { income: 0, expenses: 0, txns: [] };
                if (t.amount > 0) days[day].income += t.amount;
                else days[day].expenses += Math.abs(t.amount);
                days[day].txns.push(t);
            });
        const billDays = {};
        recurringPayments.forEach(rp => {
            if (rp.nextDueDay) {
                if (!billDays[rp.nextDueDay]) billDays[rp.nextDueDay] = [];
                billDays[rp.nextDueDay].push(rp);
            }
        });
        return { year, month, daysInMonth, firstDay, days, billDays };
    }, [calendarMonth, transactions, recurringPayments]);

    const scenarioData = useMemo(() => {
        const amounts = [0, 50, 100, 200, 500];
        if (!amounts.includes(extraSavings)) amounts.push(extraSavings);
        return amounts.sort((a, b) => a - b).map(extra => {
            const totalMonthly = savingsData.canSave + extra;
            const m3 = totalMonthly > 0 ? Math.ceil(savingsData.emergencyTarget3 / totalMonthly) : null;
            const m6 = totalMonthly > 0 ? Math.ceil(savingsData.emergencyTarget6 / totalMonthly) : null;
            return { extra, totalMonthly: Math.round(totalMonthly), months3: m3, months6: m6 };
        });
    }, [savingsData, extraSavings]);

    const monthlySavingsHistory = useMemo(() => {
        const byMonth = {};
        transactions.filter(t => t.category !== 'Transfers' && !transferTxIds.has(t.id)).forEach(t => {
            const m = t.date.slice(0, 7);
            if (!byMonth[m]) byMonth[m] = 0;
            byMonth[m] += t.amount;
        });
        const months = Object.keys(byMonth).sort();
        if (months.length === 0) return { data: [], best: 0, worst: 0, avg: 0 };
        const data = months.map(m => {
            const net = byMonth[m];
            return { month: m.slice(5) + '/' + m.slice(2, 4), fullMonth: m, net: Math.round(net * 100) / 100 };
        });
        const nets = data.map(d => d.net);
        return { data, best: Math.max(...nets), worst: Math.min(...nets), avg: Math.round(nets.reduce((s, v) => s + v, 0) / nets.length) };
    }, [transactions, transferTxIds]);

    const GOAL_ICONS = ['🎯','🏠','🚗','✈️','💍','🎓','💻','📱','🏋️','🐾','🏦','🛡️','🎉','🌍','👶'];

    // ── renderSavings ──
    const renderSavings = () => (
        <div className="space-y-6 animate-fade-in">
            {(transactions.length === 0 && debts.length === 0 && savingsGoals.length === 0) ? (
                <div className="glass-card p-10 text-center">
                    <PiggyBank size={36} className="text-slate-500 mx-auto mb-3" />
                    <p className="text-slate-400 mb-4">Import transactions and add debts to see your savings plan.</p>
                    <button onClick={() => setShowGoalForm(true)} className="px-4 py-2 bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-500/30 rounded-xl text-emerald-400 text-sm transition-all">
                        + Add a Savings Goal
                    </button>
                </div>
            ) : (
                <>
                    {/* ── Section 1: Cash Flow Snapshot ── */}
                    <div className="glass-card p-6">
                        <h3 className="text-lg font-semibold text-white mb-1">📊 Monthly Cash Flow</h3>
                        <p className="text-xs text-slate-500 mb-5">Based on your full transaction history</p>
                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                            <div className="bg-emerald-500/10 border border-emerald-500/20 rounded-xl p-4 text-center">
                                <p className="text-[10px] text-emerald-300 mb-1 uppercase tracking-wider">Income</p>
                                <p className="text-xl font-bold font-mono text-emerald-400">{fmt(savingsData.monthlyIncome)}</p>
                                <p className="text-[10px] text-slate-500 mt-1">per month avg</p>
                            </div>
                            <div className="bg-rose-500/10 border border-rose-500/20 rounded-xl p-4 text-center">
                                <p className="text-[10px] text-rose-300 mb-1 uppercase tracking-wider">Spending</p>
                                <p className="text-xl font-bold font-mono text-rose-400">{fmt(summary.monthlySpending)}</p>
                                <p className="text-[10px] text-slate-500 mt-1">bills + variable</p>
                            </div>
                            <div className="bg-amber-500/10 border border-amber-500/20 rounded-xl p-4 text-center">
                                <p className="text-[10px] text-amber-300 mb-1 uppercase tracking-wider">Debt Payments</p>
                                <p className="text-xl font-bold font-mono text-amber-400">{fmt(totalDebtPayments)}</p>
                                <p className="text-[10px] text-slate-500 mt-1">{debts.length} debt{debts.length !== 1 ? 's' : ''}</p>
                            </div>
                            <div className={`${savingsData.canSave > 0 ? 'bg-cyan-500/10 border-cyan-500/20' : 'bg-red-500/10 border-red-500/20'} border rounded-xl p-4 text-center`}>
                                <p className={`text-[10px] ${savingsData.canSave > 0 ? 'text-cyan-300' : 'text-red-300'} mb-1 uppercase tracking-wider`}>{savingsData.canSave > 0 ? 'Can Save' : 'Shortfall'}</p>
                                <p className={`text-xl font-bold font-mono ${savingsData.canSave > 0 ? 'text-cyan-400' : 'text-red-400'}`}>{fmt(Math.abs(savingsData.monthlyIncome - savingsData.monthlyExpenses))}</p>
                                <p className="text-[10px] text-slate-500 mt-1">{savingsData.canSave > 0 ? 'per month' : 'spending > income'}</p>
                            </div>
                        </div>
                    </div>

                    {/* ── Section 2: Savings Goals ── */}
                    <div className="glass-card p-6">
                        <div className="flex items-center justify-between mb-4">
                            <div>
                                <h3 className="text-lg font-semibold text-white">🎯 Savings Goals</h3>
                                <p className="text-xs text-slate-500">Track named goals with real progress</p>
                            </div>
                            <button onClick={() => { setEditingGoalId(null); setGoalForm({ name: '', target: '', current: '', deadline: '', icon: '🎯' }); setShowGoalForm(v => !v); }}
                                className="flex items-center gap-1.5 px-3 py-1.5 bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-500/30 rounded-xl text-emerald-400 text-sm transition-all">
                                <Plus size={14} /> Add Goal
                            </button>
                        </div>

                        {showGoalForm && (
                            <div className="mb-5 p-4 bg-white/[0.03] border border-white/10 rounded-xl">
                                <p className="text-sm font-medium text-white mb-3">{editingGoalId ? 'Edit Goal' : 'New Savings Goal'}</p>
                                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 mb-3">
                                    <div className="col-span-2 sm:col-span-1">
                                        <label className="text-[10px] text-slate-400 uppercase tracking-wider mb-1 block">Icon</label>
                                        <div className="flex flex-wrap gap-1.5">
                                            {GOAL_ICONS.map(icon => (
                                                <button key={icon} onClick={() => setGoalForm(f => ({ ...f, icon }))}
                                                    className={`w-8 h-8 rounded-lg text-base transition-all ${goalForm.icon === icon ? 'bg-emerald-500/30 ring-1 ring-emerald-500' : 'bg-white/5 hover:bg-white/10'}`}>
                                                    {icon}
                                                </button>
                                            ))}
                                        </div>
                                    </div>
                                    <div>
                                        <label className="text-[10px] text-slate-400 uppercase tracking-wider mb-1 block">Goal Name</label>
                                        <input value={goalForm.name} onChange={e => setGoalForm(f => ({ ...f, name: e.target.value }))} placeholder="e.g. Emergency Fund"
                                            className="w-full bg-white/5 border border-white/10 rounded-lg px-3 py-2 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-emerald-500/50" />
                                    </div>
                                    <div>
                                        <label className="text-[10px] text-slate-400 uppercase tracking-wider mb-1 block">Target ($)</label>
                                        <input type="number" value={goalForm.target} onChange={e => setGoalForm(f => ({ ...f, target: e.target.value }))} placeholder="5000"
                                            className="w-full bg-white/5 border border-white/10 rounded-lg px-3 py-2 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-emerald-500/50" />
                                    </div>
                                    <div>
                                        <label className="text-[10px] text-slate-400 uppercase tracking-wider mb-1 block">Saved So Far ($)</label>
                                        <input type="number" value={goalForm.current} onChange={e => setGoalForm(f => ({ ...f, current: e.target.value }))} placeholder="0"
                                            className="w-full bg-white/5 border border-white/10 rounded-lg px-3 py-2 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-emerald-500/50" />
                                    </div>
                                    <div>
                                        <label className="text-[10px] text-slate-400 uppercase tracking-wider mb-1 block">Deadline (optional)</label>
                                        <input type="month" value={goalForm.deadline} onChange={e => setGoalForm(f => ({ ...f, deadline: e.target.value }))}
                                            className="w-full bg-white/5 border border-white/10 rounded-lg px-3 py-2 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-emerald-500/50" />
                                    </div>
                                </div>
                                <div className="flex gap-2">
                                    <button onClick={addGoal} className="px-4 py-2 bg-emerald-500 hover:bg-emerald-400 rounded-xl text-white text-sm font-medium transition-all">
                                        {editingGoalId ? 'Save Changes' : 'Add Goal'}
                                    </button>
                                    <button onClick={() => { setShowGoalForm(false); setEditingGoalId(null); }} className="px-4 py-2 bg-white/5 hover:bg-white/10 rounded-xl text-slate-400 text-sm transition-all">
                                        Cancel
                                    </button>
                                </div>
                            </div>
                        )}

                        {savingsGoals.length === 0 ? (
                            <p className="text-sm text-slate-500 text-center py-6">No goals yet — add one to start tracking your progress.</p>
                        ) : (
                            <div className="space-y-4">
                                {savingsGoals.map(goal => {
                                    const pct = goal.target > 0 ? Math.min(100, (goal.current / goal.target) * 100) : 0;
                                    const remaining = Math.max(0, goal.target - goal.current);
                                    const monthsNeeded = savingsData.canSave > 0 && remaining > 0 ? Math.ceil(remaining / savingsData.canSave) : null;
                                    const projDate = monthsNeeded ? new Date(Date.now() + monthsNeeded * 30.44 * 86400000) : null;
                                    const deadlineDate = goal.deadline ? new Date(goal.deadline + '-28') : null;
                                    const isOnTrack = goal.deadline && projDate ? projDate <= new Date(goal.deadline + '-01') : null;
                                    const isPastDue = deadlineDate && new Date() > deadlineDate && pct < 100;
                                    return (
                                        <div key={goal.id} className="bg-white/[0.02] border border-white/5 rounded-xl p-4">
                                            <div className="flex items-start justify-between mb-3">
                                                <div className="flex items-center gap-2">
                                                    <span className="text-2xl">{goal.icon}</span>
                                                    <div>
                                                        <p className="text-sm font-semibold text-white">{goal.name}</p>
                                                        <p className="text-xs text-slate-500">
                                                            {fmt(goal.current)} saved of {fmt(goal.target)}
                                                            {goal.deadline && <span> · Target: {new Date(goal.deadline + '-01').toLocaleDateString('en-CA', { month: 'short', year: 'numeric' })}</span>}
                                                        </p>
                                                    </div>
                                                </div>
                                                <div className="flex items-center gap-2">
                                                    {isPastDue ? (
                                                        <span className="text-[10px] px-2 py-0.5 rounded-full bg-red-500/20 text-red-400 border border-red-500/25">🚨 Past Due</span>
                                                    ) : isOnTrack !== null && (
                                                        <span className={`text-[10px] px-2 py-0.5 rounded-full ${isOnTrack ? 'bg-emerald-500/20 text-emerald-400' : 'bg-amber-500/20 text-amber-400'}`}>
                                                            {isOnTrack ? '✓ On Track' : '⚠ At Risk'}
                                                        </span>
                                                    )}
                                                    <button onClick={() => editGoal(goal)} className="text-slate-500 hover:text-slate-300 transition-colors"><Target size={14} /></button>
                                                    <button onClick={() => removeGoal(goal.id)} className="text-slate-600 hover:text-red-400 transition-colors"><Trash2 size={14} /></button>
                                                </div>
                                            </div>
                                            <div className="relative h-3 bg-slate-700 rounded-full overflow-hidden mb-1">
                                                <div className="h-full rounded-full bg-gradient-to-r from-emerald-500 to-cyan-400 transition-all duration-700" style={{ width: `${pct}%` }} />
                                                {[25, 50, 75].map(m => (
                                                    <div key={m} className="absolute top-0 bottom-0 w-px bg-white/20" style={{ left: `${m}%` }} />
                                                ))}
                                            </div>
                                            <div className="flex justify-between text-[9px] text-slate-700 mb-2 px-0.5">
                                                {[25, 50, 75, 100].map(m => (
                                                    <span key={m} className={pct >= m ? 'text-emerald-600' : ''}>{m}%</span>
                                                ))}
                                            </div>
                                            <div className="flex items-center justify-between text-xs">
                                                <span className="text-emerald-400 font-mono font-semibold">{pct.toFixed(0)}%</span>
                                                <span className="text-slate-500">{fmt(remaining)} to go</span>
                                                {monthsNeeded && <span className="text-cyan-400">~{monthsNeeded} mo{projDate ? ` (${projDate.toLocaleDateString('en-CA', { month: 'short', year: 'numeric' })})` : ''}</span>}
                                            </div>
                                            <div className="mt-3 flex items-center gap-2">
                                                <span className="text-[10px] text-slate-500">Update saved:</span>
                                                <input type="number" defaultValue={goal.current} key={goal.id}
                                                    onBlur={e => updateGoalProgress(goal.id, e.target.value)}
                                                    className="w-28 bg-white/5 border border-white/10 rounded-lg px-2 py-1 text-xs text-white focus:outline-none focus:border-emerald-500/50" />
                                            </div>
                                        </div>
                                    );
                                })}
                            </div>
                        )}
                    </div>

                    {/* ── Section 2b: Savings Constraint Analyzer ── */}
                    {savingsGoals.length > 0 && transactions.length > 0 && (() => {
                        const totalGoalMonthly = savingsGoals.reduce((s, g) => {
                            if (!g.deadline || !g.target) return s;
                            const remaining = Math.max(0, Number(g.target) - Number(g.current));
                            const monthsLeft = Math.max(1, (new Date(g.deadline + '-01') - new Date()) / (30.44 * 86400000));
                            return s + remaining / monthsLeft;
                        }, 0);
                        if (totalGoalMonthly <= 0) return null;
                        const gap = totalGoalMonthly - savingsData.canSave;
                        const topCuttable = [...categoryData]
                            .filter(c => ['Food & Dining','Shopping','Entertainment','Subscriptions','Transport'].includes(c.name))
                            .sort((a, b) => b.monthly - a.monthly)
                            .slice(0, 4);
                        return (
                            <div className="glass-card p-5">
                                <div className="flex items-center gap-2 mb-4">
                                    <span className="text-base">🔍</span>
                                    <h3 className="text-base font-semibold text-white">Savings Constraint Analyzer</h3>
                                </div>
                                <div className="grid grid-cols-2 gap-3 mb-4">
                                    <div className="rounded-xl bg-white/[0.03] border border-white/8 p-3 text-center">
                                        <p className="text-[10px] text-slate-500 uppercase tracking-wider mb-1">Needed for goals</p>
                                        <p className="font-mono text-lg font-bold text-amber-400">{fmt(totalGoalMonthly)}/mo</p>
                                    </div>
                                    <div className={`rounded-xl p-3 text-center border ${savingsData.canSave >= totalGoalMonthly ? 'bg-emerald-500/8 border-emerald-500/20' : 'bg-rose-500/8 border-rose-500/20'}`}>
                                        <p className="text-[10px] text-slate-500 uppercase tracking-wider mb-1">Available to save</p>
                                        <p className={`font-mono text-lg font-bold ${savingsData.canSave >= totalGoalMonthly ? 'text-emerald-400' : 'text-rose-400'}`}>{fmt(savingsData.canSave)}/mo</p>
                                    </div>
                                </div>
                                {gap > 0 ? (
                                    <>
                                        <p className="text-xs text-rose-300 mb-3">You're <span className="font-mono font-bold">{fmt(gap)}/mo</span> short of your goals. Here's what's in the way:</p>
                                        <div className="space-y-2">
                                            {topCuttable.map(cat => {
                                                const cut25 = cat.monthly * 0.25;
                                                const catColor = CATEGORIES.find(c => c.name === cat.name)?.color || '#94a3b8';
                                                return (
                                                    <div key={cat.name} className="flex items-center justify-between px-3 py-2 rounded-xl bg-white/[0.02] border border-white/5">
                                                        <div className="flex items-center gap-2">
                                                            <div className="w-2 h-2 rounded-full" style={{ background: catColor }} />
                                                            <span className="text-xs text-slate-300">{cat.name}</span>
                                                            <span className="text-[10px] text-slate-600 font-mono">{fmt(cat.monthly)}/mo</span>
                                                        </div>
                                                        <div className="text-right">
                                                            <span className="text-xs text-emerald-400 font-mono">−25% = +{fmt(cut25)}/mo freed</span>
                                                        </div>
                                                    </div>
                                                );
                                            })}
                                        </div>
                                    </>
                                ) : (
                                    <p className="text-xs text-emerald-400">✓ Your current surplus is enough to fund all your goals on schedule.</p>
                                )}
                            </div>
                        );
                    })()}

                    {/* ── Section 3: Financial Priority Stack ── */}
                    <div className="glass-card p-6">
                        <h3 className="text-lg font-semibold text-white mb-1">📋 Financial Priority Order</h3>
                        <p className="text-xs text-slate-500 mb-5">The proven order of operations for getting financially healthy.</p>
                        <div className="space-y-2">
                            {priorityStack.steps.map((step, i) => {
                                const isActive = i === priorityStack.activeStep;
                                const isPast = step.done;
                                return (
                                    <div key={step.id} className={`flex items-start gap-3 p-3 rounded-xl border transition-all ${
                                        isActive ? 'bg-emerald-500/10 border-emerald-500/30' :
                                        isPast ? 'bg-white/[0.02] border-white/5 opacity-60' :
                                        'bg-white/[0.01] border-white/5 opacity-40'
                                    }`}>
                                        <div className={`w-7 h-7 rounded-full flex items-center justify-center text-sm flex-shrink-0 mt-0.5 ${
                                            isPast ? 'bg-emerald-500/30 text-emerald-400' :
                                            isActive ? 'bg-emerald-500 text-white' :
                                            'bg-white/5 text-slate-500'
                                        }`}>
                                            {isPast ? '✓' : step.id}
                                        </div>
                                        <div className="flex-1 min-w-0">
                                            <div className="flex items-center gap-2">
                                                <span className="text-base">{step.icon}</span>
                                                <p className={`text-sm font-medium ${isActive ? 'text-white' : isPast ? 'text-slate-300' : 'text-slate-500'}`}>{step.label}</p>
                                                {isActive && <span className="text-[10px] px-1.5 py-0.5 bg-emerald-500/20 text-emerald-400 rounded-full border border-emerald-500/30">Your Focus</span>}
                                            </div>
                                            <p className="text-xs text-slate-500 mt-0.5 ml-6">{step.desc}</p>
                                            {step.target && isActive && (
                                                <div className="ml-6 mt-2">
                                                    <div className="h-1.5 bg-slate-700 rounded-full overflow-hidden">
                                                        <div className="h-full bg-emerald-500 rounded-full transition-all" style={{ width: `${Math.min(100, (step.current / step.target) * 100)}%` }} />
                                                    </div>
                                                    <p className="text-[10px] text-slate-500 mt-1">{fmt(step.current)} / {fmt(step.target)}</p>
                                                </div>
                                            )}
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    </div>

                    {/* ── Section 4: Spending Cuts Calculator ── */}
                    {spendingCuts.length > 0 && (
                        <div className="glass-card p-6">
                            <h3 className="text-lg font-semibold text-white mb-1">✂️ Spending Cuts Calculator</h3>
                            <p className="text-xs text-slate-500 mb-5">What if you cut these top categories by 25%?</p>
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                {spendingCuts.map((cut, i) => (
                                    <div key={i} className="bg-white/[0.02] border border-white/5 rounded-xl p-4">
                                        <div className="flex items-center justify-between mb-2">
                                            <p className="text-sm font-medium text-white">{cut.category}</p>
                                            <span className="text-xs text-slate-400 font-mono">{fmt(cut.monthly)}/mo now</span>
                                        </div>
                                        <div className="flex items-center gap-2 mb-2">
                                            <span className="text-emerald-400 font-mono text-lg font-bold">+{fmt(cut.freed)}/mo</span>
                                            <span className="text-xs text-slate-500">freed at 25% cut</span>
                                        </div>
                                        {(cut.debtFaster?.length > 0 || cut.monthsFaster?.length > 0) && (
                                            <div className="space-y-1 mt-1">
                                                {cut.debtFaster?.filter(m => m.fasterBy > 0).map((m, j) => (
                                                    <p key={`d${j}`} className="text-[10px] text-amber-400">💳 {m.name} debt-free {m.fasterBy} mo sooner</p>
                                                ))}
                                                {cut.monthsFaster?.filter(m => m.fasterBy > 0).map((m, j) => (
                                                    <p key={`s${j}`} className="text-[10px] text-cyan-400">🎯 {m.name}: goal {m.fasterBy} mo faster</p>
                                                ))}
                                            </div>
                                        )}
                                    </div>
                                ))}
                            </div>
                        </div>
                    )}

                    {/* ── Section 5: Monthly Savings History Chart ── */}
                    {monthlySavingsHistory.data.length > 1 && (
                        <div className="glass-card p-6">
                            <h3 className="text-lg font-semibold text-white mb-1">📅 Monthly Savings History</h3>
                            <p className="text-xs text-slate-500 mb-4">Your actual net savings each month.</p>
                            <div className="grid grid-cols-3 gap-3 mb-5">
                                <div className="bg-emerald-500/10 border border-emerald-500/20 rounded-xl p-3 text-center">
                                    <p className="text-[10px] text-emerald-300 mb-1">Best Month</p>
                                    <p className="font-mono text-sm font-bold text-emerald-400">{fmt(monthlySavingsHistory.best)}</p>
                                </div>
                                <div className="bg-white/[0.02] border border-white/5 rounded-xl p-3 text-center">
                                    <p className="text-[10px] text-slate-400 mb-1">Monthly Avg</p>
                                    <p className={`font-mono text-sm font-bold ${monthlySavingsHistory.avg >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>{fmt(monthlySavingsHistory.avg)}</p>
                                </div>
                                <div className="bg-rose-500/10 border border-rose-500/20 rounded-xl p-3 text-center">
                                    <p className="text-[10px] text-rose-300 mb-1">Worst Month</p>
                                    <p className="font-mono text-sm font-bold text-rose-400">{fmt(monthlySavingsHistory.worst)}</p>
                                </div>
                            </div>
                            <ResponsiveContainer width="100%" height={200}>
                                <BarChart data={monthlySavingsHistory.data} margin={{ top: 4, right: 8, left: 0, bottom: 4 }}>
                                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" vertical={false} />
                                    <XAxis dataKey="month" stroke="#475569" tick={{ fill: '#64748b', fontSize: 10 }} />
                                    <YAxis stroke="#475569" tick={{ fill: '#64748b', fontSize: 10 }} tickFormatter={v => fmtShort(v)} width={52} />
                                    <Tooltip content={({ active, payload }) => active && payload?.length ? (
                                        <div className="bg-slate-800 border border-white/10 rounded-xl p-3 text-xs">
                                            <p className="text-slate-400 mb-1">{payload[0].payload.fullMonth}</p>
                                            <p className={`font-mono font-bold ${payload[0].value >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>{fmt(payload[0].value)}</p>
                                        </div>
                                    ) : null} />
                                    <Bar dataKey="net" radius={[3, 3, 0, 0]}>
                                        {monthlySavingsHistory.data.map((d, i) => (
                                            <Cell key={i} fill={d.net >= 0 ? '#0ecb81' : '#ef4444'} fillOpacity={0.8} />
                                        ))}
                                    </Bar>
                                </BarChart>
                            </ResponsiveContainer>
                        </div>
                    )}

                    {/* ── Section 6: Projection Chart ── */}
                    {savingsData.canSave > 0 && (
                        <div className="glass-card p-6">
                            <h3 className="text-lg font-semibold text-white mb-1">📈 Savings Projection</h3>
                            <p className="text-xs text-slate-500 mb-4">How your savings grow over 24 months alongside your goals.</p>
                            <div className="mb-4 flex items-center gap-4">
                                <span className="text-xs text-slate-400 whitespace-nowrap">Extra/mo:</span>
                                <input type="range" min={0} max={1000} step={25} value={extraSavings}
                                    onChange={e => setExtraSavings(Number(e.target.value))} className="flex-1 accent-emerald-500" />
                                <span className="font-mono text-emerald-400 text-sm font-bold w-16 text-right">+{fmt(extraSavings)}</span>
                            </div>
                            <ResponsiveContainer width="100%" height={220}>
                                <AreaChart data={Array.from({ length: 25 }, (_, i) => {
                                    const obj = { month: `Mo ${i}`, saved: savingsData.canSave * i, withExtra: (savingsData.canSave + extraSavings) * i, emergencyLine: savingsData.emergencyTarget3 };
                                    savingsGoals.forEach(g => { obj[`goal_${g.id}`] = Number(g.target); });
                                    return obj;
                                })}>
                                    <defs>
                                        <linearGradient id="savGrad2" x1="0" y1="0" x2="0" y2="1">
                                            <stop offset="5%" stopColor="#0ecb81" stopOpacity={0.3} />
                                            <stop offset="95%" stopColor="#0ecb81" stopOpacity={0} />
                                        </linearGradient>
                                    </defs>
                                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" />
                                    <XAxis dataKey="month" stroke="#475569" tick={{ fill: '#64748b', fontSize: 10 }} interval={4} />
                                    <YAxis stroke="#475569" tick={{ fill: '#64748b', fontSize: 10 }} tickFormatter={v => fmtShort(v)} width={52} />
                                    <Tooltip content={customTooltip} />
                                    {savingsGoals.map((g, i) => (
                                        <Line key={g.id} type="monotone" dataKey={`goal_${g.id}`} stroke={CHART_COLORS[i % CHART_COLORS.length]} strokeDasharray="5 5" dot={false} name={g.name} />
                                    ))}
                                    {savingsGoals.length === 0 && (
                                        <Line type="monotone" dataKey="emergencyLine" stroke="#3b82f6" strokeDasharray="5 5" dot={false} name="3-mo Emergency" />
                                    )}
                                    <Area type="monotone" dataKey="saved" stroke="#0ecb81" fill="url(#savGrad2)" name="Your savings" />
                                    {extraSavings > 0 && <Line type="monotone" dataKey="withExtra" stroke="#f59e0b" dot={false} name={`+${fmt(extraSavings)}/mo`} />}
                                </AreaChart>
                            </ResponsiveContainer>
                        </div>
                    )}

                    {/* ── Scenario Table ── */}
                    {savingsData.canSave > 0 && scenarioData.length > 0 && (
                        <div className="glass-card p-6">
                            <h3 className="text-base font-semibold text-white mb-1">⚡ What If You Saved More?</h3>
                            <p className="text-xs text-slate-500 mb-4">How small increases to your monthly savings accelerate every milestone.</p>
                            <div className="overflow-x-auto">
                                <table className="w-full text-xs">
                                    <thead>
                                        <tr className="border-b border-white/[0.06]">
                                            <th className="text-left text-[10px] text-slate-500 uppercase tracking-wider pb-2 font-semibold">Extra/mo</th>
                                            <th className="text-right text-[10px] text-slate-500 uppercase tracking-wider pb-2 font-semibold">Total saved/mo</th>
                                            <th className="text-right text-[10px] text-slate-500 uppercase tracking-wider pb-2 font-semibold">3-mo fund</th>
                                            <th className="text-right text-[10px] text-slate-500 uppercase tracking-wider pb-2 font-semibold">6-mo fund</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {scenarioData.map((row, i) => {
                                            const isCurrentSlider = row.extra === extraSavings && extraSavings > 0;
                                            const isBaseline = row.extra === 0;
                                            return (
                                                <tr key={i} className={`border-b border-white/[0.04] transition-colors ${isCurrentSlider ? 'bg-amber-500/8' : isBaseline ? 'bg-white/[0.02]' : 'hover:bg-white/[0.02]'}`}>
                                                    <td className="py-2.5">
                                                        <span className={`font-mono font-semibold ${isCurrentSlider ? 'text-amber-400' : isBaseline ? 'text-slate-500' : 'text-emerald-400'}`}>
                                                            {row.extra === 0 ? 'No change' : `+${fmt(row.extra)}`}
                                                        </span>
                                                        {isBaseline && <span className="ml-2 text-[9px] text-slate-600">baseline</span>}
                                                        {isCurrentSlider && <span className="ml-2 text-[9px] text-amber-500">← slider</span>}
                                                    </td>
                                                    <td className="text-right py-2.5 font-mono text-slate-200">{fmt(row.totalMonthly)}</td>
                                                    <td className="text-right py-2.5"><span className={`font-mono ${row.months3 ? 'text-cyan-400' : 'text-slate-600'}`}>{row.months3 ? `${row.months3} mo` : '—'}</span></td>
                                                    <td className="text-right py-2.5"><span className={`font-mono ${row.months6 ? 'text-violet-400' : 'text-slate-600'}`}>{row.months6 ? `${row.months6} mo` : '—'}</span></td>
                                                </tr>
                                            );
                                        })}
                                    </tbody>
                                </table>
                            </div>
                        </div>
                    )}

                    {/* ── Section 7: Fixed Monthly Bills ── */}
                    {recurringPayments.filter(r => r.frequency === 'Monthly').length > 0 && (
                        <div className="glass-card p-6">
                            <h3 className="text-lg font-semibold text-white mb-1">🔄 Fixed Monthly Bills</h3>
                            <p className="text-xs text-slate-500 mb-4">Recurring payments — look for ones you could reduce or cancel.</p>
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                                {recurringPayments.filter(r => r.frequency === 'Monthly').map((rp, i) => (
                                    <div key={i} className="flex items-center justify-between px-3 py-2.5 bg-white/[0.02] rounded-lg border border-white/5">
                                        <div>
                                            <p className="text-sm text-slate-200 truncate max-w-[180px]">{rp.merchant}</p>
                                            <p className="text-[10px] text-slate-500">{rp.category}</p>
                                        </div>
                                        <span className="font-mono text-sm text-rose-400">{fmt(rp.avgAmount)}</span>
                                    </div>
                                ))}
                            </div>
                            <div className="mt-3 pt-3 border-t border-white/5 flex justify-between text-sm">
                                <span className="text-slate-400">Total fixed bills</span>
                                <span className="font-mono text-rose-400 font-medium">{fmt(recurringPayments.filter(r => r.frequency === 'Monthly').reduce((s, r) => s + r.avgAmount, 0))}/mo</span>
                            </div>
                        </div>
                    )}
                </>
            )}
        </div>
    );

    // ── renderRecovery (Overview sub-tab) ──
    const renderRecovery = () => {
        if (transactions.length === 0 && debts.length === 0) {
            return (
                <div className="glass-card p-12 text-center animate-fade-in">
                    <div className="w-20 h-20 rounded-2xl bg-gradient-to-br from-emerald-500/20 to-cyan-500/20 border border-emerald-500/20 flex items-center justify-center mx-auto mb-5">
                        <Target size={32} className="text-emerald-400" />
                    </div>
                    <h2 className="text-xl font-bold text-white mb-2">Your Road to Recovery</h2>
                    <p className="text-slate-400 mb-6 max-w-md mx-auto">Import your bank transactions and add your debts to generate a personalized recovery plan with real timelines and specific actions.</p>
                    <div className="flex gap-3 justify-center">
                        <button onClick={() => setActiveTab('transactions')} className="btn-primary px-6 py-2.5 text-white text-sm">Import Transactions</button>
                        <button onClick={() => setActiveTab('debts')} className="px-6 py-2.5 bg-amber-500/20 border border-amber-500/30 text-amber-300 hover:text-white rounded-xl text-sm font-medium transition-all">Add Debts</button>
                    </div>
                </div>
            );
        }

        const stepsWeights = [15, 10, 10, 15, 25, 15, 10];
        const completedWeight = priorityStack.steps.reduce((sum, s, i) => sum + (s.done ? stepsWeights[i] : 0), 0);
        const recoveryPct = Math.round(completedWeight);
        const currentStepIdx = priorityStack.activeStep >= 0 ? priorityStack.activeStep : priorityStack.steps.length - 1;
        const currentStep = priorityStack.steps[currentStepIdx];

        const canPayExtra = Math.max(0, savingsData.canSave);
        let debtsCopy = debts
            .filter(d => Number(d.amount) > 0)
            .map(d => ({
                id: d.id, name: d.name,
                remaining: Number(d.amount),
                rate: Number(d.interestRate) / 100 / 12,
                minPay: Math.max(Number(d.minimumPayment) || 0, Number(d.monthlyPayment) || 0),
            }))
            .sort((a, b) => b.rate - a.rate);

        const debtTimeline = [];
        let monthsToDebtFree = 0;
        if (debtsCopy.length > 0) {
            let extra = canPayExtra;
            let month = 0;
            const maxMonths = 360;
            while (debtsCopy.some(d => d.remaining > 0.10) && month < maxMonths) {
                month++;
                debtsCopy = debtsCopy.map(d => {
                    if (d.remaining <= 0) return { ...d };
                    return { ...d, remaining: d.remaining + d.remaining * d.rate };
                });
                debtsCopy = debtsCopy.map(d => {
                    if (d.remaining <= 0) return { ...d };
                    return { ...d, remaining: Math.max(0, d.remaining - Math.min(d.remaining, d.minPay)) };
                });
                let extraLeft = extra;
                for (let i = 0; i < debtsCopy.length; i++) {
                    const d = debtsCopy[i];
                    if (d.remaining > 0 && extraLeft > 0) {
                        const pay = Math.min(d.remaining, extraLeft);
                        debtsCopy[i] = { ...d, remaining: Math.max(0, d.remaining - pay) };
                        extraLeft -= pay;
                    }
                    if (debtsCopy[i].remaining <= 0 && debtsCopy[i].minPay > 0) {
                        extra += debtsCopy[i].minPay;
                        debtsCopy[i] = { ...debtsCopy[i], minPay: 0 };
                    }
                }
                debtTimeline.push({ month, totalDebt: debtsCopy.reduce((s, d) => s + Math.max(0, d.remaining), 0) });
            }
            monthsToDebtFree = month >= maxMonths ? 999 : month;
        }

        const ef3 = savingsData.emergencyTarget3;
        const ef6 = savingsData.emergencyTarget6;
        const monthsTo3Mo = savingsData.canSave > 0 ? Math.ceil(ef3 / savingsData.canSave) : 999;
        const monthsTo6Mo = savingsData.canSave > 0 ? Math.ceil(ef6 / savingsData.canSave) : 999;
        const monthsToFreedom = Math.max(monthsToDebtFree, monthsTo6Mo);
        const freedomDate = new Date();
        freedomDate.setMonth(freedomDate.getMonth() + monthsToFreedom);

        const getStepDate = (months) => {
            if (months >= 999) return null;
            const d = new Date();
            d.setMonth(d.getMonth() + months);
            return d.toLocaleDateString('en-CA', { month: 'short', year: 'numeric' });
        };

        const sprintActions = (() => {
            const weeks = [];
            const highRateDebt = debts.filter(d => Number(d.interestRate) >= 8).sort((a, b) => Number(b.interestRate) - Number(a.interestRate))[0];
            const topSpend = [...categoryData].sort((a, b) => b.monthly - a.monthly).find(c => ['Food & Dining','Shopping','Entertainment','Subscriptions'].includes(c.name));
            if (summary.monthlyNet < 0) {
                weeks.push({ week: 'This Week', icon: '🔥', action: 'Audit every subscription', detail: `Open your bank app and cancel anything you haven't used in 30 days. Most people find ${fmt(50)}–${fmt(150)}/mo here.` });
                weeks.push({ week: 'Week 2', icon: '📊', action: `Cut ${topSpend?.name || 'top spending'} by 20%`, detail: `Your #1 cuttable expense is ${fmt(topSpend?.monthly || 0)}/mo. Set a weekly cash limit. Cook one more meal at home.` });
                weeks.push({ week: 'Week 3', icon: '💼', action: 'Explore extra income', detail: 'One shift of overtime, one freelance gig, or selling unused items can close your monthly gap. Even $200/mo changes the math dramatically.' });
                weeks.push({ week: 'Week 4', icon: '📞', action: 'Call your creditors', detail: 'If you have high-interest debt, call and ask for a rate reduction. This works more often than people think.' });
            } else if (highRateDebt) {
                weeks.push({ week: 'This Week', icon: '🎯', action: `Set up extra payment to ${highRateDebt.name}`, detail: `Transfer ${fmt(Math.max(50, savingsData.canSave * 0.7))} extra this week. At ${highRateDebt.interestRate}% APR, every dollar saves you more than the stock market can reliably return.` });
                weeks.push({ week: 'Week 2', icon: '🤖', action: 'Automate your debt attack', detail: `Set up an automatic payment of ${fmt(Math.max(50, savingsData.canSave * 0.7))} to ${highRateDebt.name} on the day after payday.` });
                weeks.push({ week: 'Week 3', icon: '📱', action: 'Sign up for balance alerts', detail: 'Set up low-balance alerts on your chequing account so you never accidentally miss a payment.' });
                weeks.push({ week: 'Week 4', icon: '📋', action: 'Review & celebrate progress', detail: `Check your ${highRateDebt.name} balance. It's lower. That's real money saved.` });
            } else {
                weeks.push({ week: 'This Week', icon: '💰', action: 'Open a dedicated HISA', detail: 'Open a separate High Interest Savings Account for your emergency fund.' });
                weeks.push({ week: 'Week 2', icon: '🤖', action: `Automate ${fmt(Math.max(100, savingsData.canSave * 0.5))}/mo to savings`, detail: 'Set up an automatic transfer on payday. Paying yourself first is the single most effective savings habit.' });
                weeks.push({ week: 'Week 3', icon: '📈', action: "Open a TFSA if you haven't", detail: "A Tax-Free Savings Account lets your money grow without paying tax on gains." });
                weeks.push({ week: 'Week 4', icon: '🎯', action: 'Set your first savings goal here', detail: 'Open the Goals & Savings tab and add your emergency fund goal.' });
            }
            return weeks;
        })();

        const nwProjection = (() => {
            const data = [];
            let currentNW = netWorth.net;
            const monthlySave = savingsData.canSave;
            let debtRem = totalDebtBalance;
            const avgRate = debts.length > 0 ? debts.reduce((s, d) => s + Number(d.interestRate), 0) / debts.length / 100 / 12 : 0;
            for (let m = 0; m <= 36; m++) {
                const interest = debtRem * avgRate;
                const payments = Math.min(debtRem + interest, totalDebtPayments + Math.max(0, monthlySave * 0.5));
                debtRem = Math.max(0, debtRem + interest - payments);
                data.push({ month: m === 0 ? 'Now' : `Mo ${m}`, nw: Math.round(currentNW + monthlySave * m * 0.6 + (totalDebtBalance - debtRem) * 0.4), debt: Math.round(debtRem) });
            }
            return data;
        })();

        const freedomDateStr = monthsToFreedom >= 999 ? 'Not yet calculable — add income & debt data' : freedomDate.toLocaleDateString('en-CA', { month: 'long', year: 'numeric' });

        const exportPDF = async () => {
            setPdfExporting(true);
            try {
                const { jsPDF } = await import('jspdf');
                const { default: autoTable } = await import('jspdf-autotable');
                const doc = new jsPDF({ unit: 'mm', format: 'a4' });
                const pageW = doc.internal.pageSize.getWidth();
                doc.setFillColor(14, 203, 129);
                doc.rect(0, 0, pageW, 18, 'F');
                doc.setTextColor(255, 255, 255);
                doc.setFontSize(14); doc.setFont('helvetica', 'bold');
                doc.text('Financial Recovery Plan', 14, 12);
                doc.setFontSize(9); doc.setFont('helvetica', 'normal');
                doc.text(new Date().toLocaleDateString('en-CA', { year: 'numeric', month: 'long', day: 'numeric' }), pageW - 14, 12, { align: 'right' });
                doc.setTextColor(30, 30, 40); doc.setFontSize(10); doc.setFont('helvetica', 'bold');
                doc.text(`Recovery Score: ${recoveryPct}%   |   Net Worth: ${fmt(netWorth.net)}   |   Monthly Net: ${fmt(summary.monthlyNet)}   |   Freedom Date: ${freedomDateStr}`, 14, 28);
                doc.setFontSize(11); doc.setFont('helvetica', 'bold'); doc.setTextColor(30, 30, 40);
                doc.text('Recovery Ladder', 14, 38);
                autoTable(doc, {
                    startY: 41, head: [['Step', 'Goal', 'Status']],
                    body: priorityStack.steps.map((s, i) => [`${i+1}`, s.label, s.done ? 'Complete' : i === priorityStack.activeStep ? 'Active' : 'Upcoming']),
                    styles: { fontSize: 9, cellPadding: 3 },
                    headStyles: { fillColor: [14, 203, 129], textColor: [255, 255, 255] },
                    columnStyles: { 0: { cellWidth: 15 }, 2: { cellWidth: 30 } },
                });
                if (debts.length > 0) {
                    const y = doc.lastAutoTable.finalY + 8;
                    doc.setFontSize(11); doc.setFont('helvetica', 'bold'); doc.setTextColor(30, 30, 40);
                    doc.text('Debt Summary', 14, y);
                    autoTable(doc, {
                        startY: y + 3, head: [['Debt', 'Balance', 'Rate', 'Payment/mo']],
                        body: debts.map(d => [d.name, fmt(d.amount), `${d.interestRate}%`, fmt(d.monthlyPayment)]),
                        styles: { fontSize: 9, cellPadding: 3 },
                        headStyles: { fillColor: [225, 29, 72], textColor: [255, 255, 255] },
                    });
                }
                const sprintY = (doc.lastAutoTable?.finalY || 100) + 8;
                if (sprintY < 240) {
                    doc.setFontSize(11); doc.setFont('helvetica', 'bold'); doc.setTextColor(30, 30, 40);
                    doc.text('Your 30-Day Sprint', 14, sprintY);
                    autoTable(doc, {
                        startY: sprintY + 3, head: [['Week', 'Action', 'Detail']],
                        body: sprintActions.map(s => [s.week, s.action, s.detail]),
                        styles: { fontSize: 8, cellPadding: 3 },
                        headStyles: { fillColor: [96, 165, 250], textColor: [255, 255, 255] },
                        columnStyles: { 0: { cellWidth: 22 }, 1: { cellWidth: 55 } },
                    });
                }
                doc.save(`financial-recovery-${new Date().toISOString().slice(0, 10)}.pdf`);
            } catch(e) { console.error('PDF export failed', e); }
            setPdfExporting(false);
        };

        const weekKey = (() => {
            const d = new Date(); const jan1 = new Date(d.getFullYear(), 0, 1);
            return `${d.getFullYear()}-W${Math.ceil(((d - jan1) / 86400000 + jan1.getDay() + 1) / 7)}`;
        })();
        const thisWeekEntry = weeklyCheckin[weekKey];
        const checkinHistory = Object.entries(weeklyCheckin).sort((a,b) => a[0].localeCompare(b[0])).slice(-8);

        return (
            <div className="space-y-6 animate-fade-in">
                {/* ── WEEKLY CHECK-IN ── */}
                <div className="glass-card p-5">
                    <div className="flex items-center justify-between mb-3">
                        <div className="flex items-center gap-2">
                            <span className="text-base">📋</span>
                            <h3 className="text-base font-semibold text-white">Weekly Check-In</h3>
                            {thisWeekEntry && <span className="text-[10px] px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-400 border border-emerald-500/25">Done this week ✓</span>}
                        </div>
                        <button onClick={() => setShowWeeklyCheckin(v => !v)} className="text-[11px] text-slate-400 hover:text-slate-200 px-2.5 py-1 rounded-lg bg-white/5 hover:bg-white/10 transition-all">
                            {showWeeklyCheckin ? 'Close' : thisWeekEntry ? 'Update' : 'Start Check-In'}
                        </button>
                    </div>
                    {showWeeklyCheckin && (
                        <div className="space-y-4 pt-3 border-t border-white/8">
                            <div>
                                <p className="text-xs text-slate-400 mb-2">How confident are you feeling about your finances right now?</p>
                                <div className="flex gap-2">
                                    {[1,2,3,4,5].map(n => (
                                        <button key={n} onClick={() => setWeeklyCheckinForm(f => ({ ...f, confidence: n }))}
                                            className={`flex-1 py-2.5 rounded-xl text-sm font-semibold border transition-all ${weeklyCheckinForm.confidence === n ? 'bg-emerald-500/20 border-emerald-500/40 text-emerald-300' : 'bg-white/5 border-white/10 text-slate-500 hover:text-slate-300'}`}>
                                            {n} {n === 1 ? '😰' : n === 2 ? '😟' : n === 3 ? '😐' : n === 4 ? '🙂' : '💪'}
                                        </button>
                                    ))}
                                </div>
                            </div>
                            <div>
                                <p className="text-xs text-slate-400 mb-2">Biggest blocker this week? (optional)</p>
                                <input value={weeklyCheckinForm.blocker} onChange={e => setWeeklyCheckinForm(f => ({ ...f, blocker: e.target.value }))}
                                    placeholder="e.g. unexpected car expense, hard to cut dining out…"
                                    className="w-full bg-surface-light border border-white/10 rounded-xl px-4 py-2.5 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-emerald-500/50" />
                            </div>
                            <div>
                                <p className="text-xs text-slate-400 mb-2">One win from this week? (optional)</p>
                                <input value={weeklyCheckinForm.win} onChange={e => setWeeklyCheckinForm(f => ({ ...f, win: e.target.value }))}
                                    placeholder="e.g. cooked at home 4 times, paid off $200 extra…"
                                    className="w-full bg-surface-light border border-white/10 rounded-xl px-4 py-2.5 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-emerald-500/50" />
                            </div>
                            <button
                                disabled={weeklyCheckinForm.confidence === 0}
                                onClick={() => {
                                    setWeeklyCheckin(prev => ({ ...prev, [weekKey]: { ...weeklyCheckinForm, date: new Date().toISOString().slice(0,10) } }));
                                    setShowWeeklyCheckin(false);
                                    setWeeklyCheckinForm({ confidence: 0, blocker: '', win: '' });
                                }}
                                className="btn-primary px-5 py-2 text-white text-sm disabled:opacity-40">
                                Save Check-In
                            </button>
                        </div>
                    )}
                    {!showWeeklyCheckin && checkinHistory.length > 1 && (
                        <div className="pt-2">
                            <p className="text-[10px] text-slate-500 uppercase tracking-wider mb-2">Confidence trend — last {checkinHistory.length} weeks</p>
                            <div className="flex items-end gap-1.5 h-10">
                                {checkinHistory.map(([wk, entry]) => {
                                    const isThisWeek = wk === weekKey;
                                    const h = (entry.confidence / 5) * 100;
                                    const color = entry.confidence >= 4 ? '#0ecb81' : entry.confidence >= 3 ? '#f59e0b' : '#ef4444';
                                    return (
                                        <div key={wk} className="flex-1 flex flex-col items-center gap-1" title={`${wk}: ${entry.win || entry.blocker || 'No notes'}`}>
                                            <div className="w-full rounded-sm transition-all" style={{ height: `${h}%`, background: color, opacity: isThisWeek ? 1 : 0.6 }} />
                                            <span className="text-[8px] text-slate-600">{wk.split('-W')[1]}</span>
                                        </div>
                                    );
                                })}
                            </div>
                            {thisWeekEntry?.win && <p className="text-xs text-emerald-400 mt-2">🏆 This week: {thisWeekEntry.win}</p>}
                            {thisWeekEntry?.blocker && <p className="text-xs text-amber-400 mt-1">⚠ Blocker: {thisWeekEntry.blocker}</p>}
                        </div>
                    )}
                    {!showWeeklyCheckin && !thisWeekEntry && (
                        <p className="text-xs text-slate-500">Takes 30 seconds. Tracks your confidence trend so you can catch when motivation is dipping.</p>
                    )}
                </div>

                {/* ── HERO: Recovery Status ── */}
                <div className="glass-card glass-card-premium p-6 relative overflow-hidden">
                    <div className="absolute inset-0 bg-gradient-to-br from-emerald-500/5 via-transparent to-cyan-500/5 pointer-events-none" />
                    <div className="relative grid grid-cols-1 lg:grid-cols-3 gap-6">
                        <div className="flex flex-col items-center justify-center text-center">
                            <div className="relative w-36 h-36">
                                <svg className="w-36 h-36 -rotate-90" viewBox="0 0 144 144">
                                    <circle cx="72" cy="72" r="60" fill="none" stroke="rgba(255,255,255,0.06)" strokeWidth="12" />
                                    <circle cx="72" cy="72" r="60" fill="none" stroke="url(#recovGrad)" strokeWidth="12"
                                        strokeDasharray={`${2 * Math.PI * 60}`}
                                        strokeDashoffset={`${2 * Math.PI * 60 * (1 - recoveryPct / 100)}`}
                                        strokeLinecap="round" />
                                    <defs>
                                        <linearGradient id="recovGrad" x1="0%" y1="0%" x2="100%" y2="0%">
                                            <stop offset="0%" stopColor="#0ecb81" />
                                            <stop offset="100%" stopColor="#00b8d9" />
                                        </linearGradient>
                                    </defs>
                                </svg>
                                <div className="absolute inset-0 flex flex-col items-center justify-center">
                                    <span className="text-3xl font-bold gradient-text">{recoveryPct}%</span>
                                    <span className="text-[10px] text-slate-500 font-medium uppercase tracking-wide">recovered</span>
                                </div>
                            </div>
                            <p className="text-sm font-medium text-white mt-3">Step {currentStepIdx + 1} of 7</p>
                            <p className="text-xs text-slate-400 mt-0.5">{currentStep?.label || 'Complete'}</p>
                        </div>
                        <div className="space-y-3">
                            <div>
                                <p className="text-[10px] text-slate-500 uppercase tracking-wider mb-1">Financial Freedom Date</p>
                                <p className="text-xl font-bold text-white">{freedomDateStr}</p>
                                <p className="text-xs text-slate-500 mt-0.5">{monthsToFreedom < 999 ? `${monthsToFreedom} months from today` : 'Complete your profile to calculate'}</p>
                            </div>
                            <div className="grid grid-cols-2 gap-3">
                                <div className="bg-white/[0.03] border border-white/[0.06] rounded-xl p-3">
                                    <p className="text-[10px] text-slate-500 mb-0.5">Debt Remaining</p>
                                    <p className="text-base font-bold font-mono text-rose-400">{fmt(totalDebtBalance)}</p>
                                    <p className="text-[10px] text-slate-600">{monthsToDebtFree < 999 ? `free in ${monthsToDebtFree} mo` : 'add payments'}</p>
                                </div>
                                <div className="bg-white/[0.03] border border-white/[0.06] rounded-xl p-3">
                                    <p className="text-[10px] text-slate-500 mb-0.5">Monthly Surplus</p>
                                    <p className={`text-base font-bold font-mono ${summary.monthlyNet >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>{fmt(summary.monthlyNet)}</p>
                                    <p className="text-[10px] text-slate-600">{summary.monthlyNet >= 0 ? 'to deploy' : 'gap to close'}</p>
                                </div>
                            </div>
                        </div>
                        <div className="flex flex-col justify-center space-y-3">
                            <div className={`px-4 py-3 rounded-xl border text-sm leading-relaxed ${recoveryPct >= 50 ? 'bg-emerald-500/10 border-emerald-500/20 text-emerald-200' : recoveryPct >= 25 ? 'bg-cyan-500/10 border-cyan-500/20 text-cyan-200' : 'bg-amber-500/10 border-amber-500/20 text-amber-200'}`}>
                                {recoveryPct >= 75 ? '🏆 You\'re in the final stretch. The hard work is done — now it\'s about finishing strong.'
                                    : recoveryPct >= 50 ? '💪 You\'re past the halfway point. The foundation is solid. Keep pushing.'
                                    : recoveryPct >= 25 ? '🌱 You\'re building momentum. Every payment and every dollar saved is compounding.'
                                    : '🚀 Every journey starts here. The fact you\'re tracking this already puts you ahead of most people.'}
                            </div>
                            {wins.length > 0 && (
                                <div className="space-y-1.5">
                                    {wins.slice(0, 2).map((w, i) => (
                                        <div key={i} className="flex items-center gap-2 text-xs text-slate-300">
                                            <span>{w.icon}</span><span>{w.text}</span>
                                        </div>
                                    ))}
                                </div>
                            )}
                            <button onClick={exportPDF} disabled={pdfExporting}
                                className="mt-1 flex items-center gap-2 px-4 py-2 bg-white/5 hover:bg-white/10 border border-white/10 hover:border-white/20 rounded-xl text-xs text-slate-400 hover:text-white transition-all disabled:opacity-50 self-start">
                                <FileText size={12} />
                                {pdfExporting ? 'Exporting…' : 'Export Recovery Plan PDF'}
                            </button>
                        </div>
                    </div>
                </div>

                {/* ── THE RECOVERY LADDER ── */}
                {(() => {
                    const STEP_DETAIL = [
                        { why: 'If you spend more than you earn every month, no strategy can save you. Closing the income-expense gap is the single most impactful thing you can do.', actions: ['List every expense and mark each one as Fixed, Variable, or Cuttable', 'Cancel or pause any subscription you haven\'t used in the last 30 days', 'Find one source of extra income — even $200/mo changes the entire timeline'] },
                        { why: 'A $1,000 emergency buffer breaks the cycle of going deeper into debt every time something unexpected happens.', actions: ['Open a dedicated savings account (separate from your main chequing)', 'Set up an automatic $50–$200 transfer on every payday', 'Sell unused items around the house to jump-start the fund'] },
                        { why: 'Missing minimum payments triggers fees, penalty rates, and credit damage that cost far more than the payment itself.', actions: ['Set up autopay for every minimum payment — eliminate human error', 'List all debts with due dates to make sure nothing slips', 'If you\'re behind, call your creditors — hardship programs are more common than you think'] },
                        { why: 'Three months of expenses in the bank transforms your relationship with money. You stop making fear-based decisions.', actions: [`Target saving ${fmt(ef3)} (3× your monthly expenses)`, 'Keep this money in a High-Interest Savings Account (HISA) earning 4–5%', 'Don\'t touch it for anything except a true emergency'] },
                        { why: 'High-interest debt (above 8%) destroys wealth faster than any investment can build it. Paying off a 20% credit card is a guaranteed 20% return.', actions: ['Use the avalanche method: minimum payments everywhere, all extra to the highest-rate debt', 'As each debt is paid off, roll that minimum payment into the next one', 'Consider a balance transfer to a 0% promotional card to buy time'] },
                        { why: 'Six months of expenses is the real safety net. It means you can weather a job loss, health issue, or major life event without financial catastrophe.', actions: [`Build from ${fmt(ef3)} to ${fmt(ef6)} — the halfway point is already behind you`, 'Keep this in a TFSA or HISA, separate from your everyday account', 'Automate the savings — set it and let it grow'] },
                        { why: 'Once your foundation is solid, every dollar invested works for you 24/7. Compound growth means time in the market is worth more than any market timing strategy.', actions: ['Max out your TFSA first — tax-free growth is the most powerful financial tool Canadians have', 'Then contribute to your RRSP to reduce taxable income', 'Start with a simple index fund (e.g. XEQT or VEQT) — no stock-picking required'] },
                    ];
                    const completedSteps = priorityStack.steps.filter(s => s.done).length;
                    return (
                        <div className="glass-card p-6">
                            <div className="flex items-center justify-between mb-2">
                                <div className="flex items-center gap-2">
                                    <Target size={15} className="text-emerald-400" />
                                    <h3 className="text-base font-semibold text-white">The 7-Step Recovery Ladder</h3>
                                </div>
                                <span className="text-xs text-slate-500">{completedSteps}/7 complete</span>
                            </div>
                            <div className="h-1.5 bg-slate-700/50 rounded-full overflow-hidden mb-5">
                                <div className="h-full bg-gradient-to-r from-emerald-500 to-cyan-400 rounded-full transition-all duration-500" style={{ width: `${(completedSteps / 7) * 100}%` }} />
                            </div>
                            <div className="space-y-2">
                                {priorityStack.steps.map((step, i) => {
                                    const isActive = i === currentStepIdx;
                                    const isDone = step.done;
                                    const isOpen = expandedStep === i;
                                    const detail = STEP_DETAIL[i];
                                    return (
                                        <div key={step.id} className={`rounded-xl border transition-all duration-200 overflow-hidden ${isActive && !isDone ? 'border-emerald-500/40 shadow-[0_0_16px_rgba(16,240,160,0.12)]' : isDone ? 'border-emerald-500/15 bg-emerald-500/[0.03]' : 'border-white/[0.06] bg-white/[0.01]'}`}>
                                            <button onClick={() => setExpandedStep(isOpen ? null : i)} className="w-full flex items-center gap-3 px-4 py-3.5 text-left group">
                                                <div className={`w-9 h-9 rounded-full flex items-center justify-center shrink-0 text-sm font-bold transition-all ${isDone ? 'bg-emerald-500 text-white shadow-md shadow-emerald-500/25' : isActive ? 'bg-emerald-500/20 border-2 border-emerald-500 text-emerald-400' : 'bg-slate-700/50 border border-slate-600/50 text-slate-500'}`}>
                                                    {isDone ? '✓' : step.icon}
                                                </div>
                                                <div className="flex-1 min-w-0">
                                                    <div className="flex items-center gap-2 flex-wrap">
                                                        <span className={`text-sm font-semibold ${isDone ? 'text-emerald-400' : isActive ? 'text-white' : 'text-slate-400'}`}>{step.label}</span>
                                                        {isActive && !isDone && <span className="text-[10px] bg-emerald-500 text-white px-2 py-0.5 rounded-full font-medium">You are here</span>}
                                                        {isDone && <span className="text-[10px] text-emerald-500/70 font-medium">Done</span>}
                                                    </div>
                                                    {!isOpen && <p className="text-xs text-slate-600 mt-0.5 truncate">{step.desc}</p>}
                                                </div>
                                                {step.target && step.current !== undefined && !isDone && !isOpen && (
                                                    <div className="shrink-0 text-right mr-2 hidden sm:block">
                                                        <p className="text-[10px] text-slate-500">{Math.round((step.current / step.target) * 100)}%</p>
                                                        <div className="w-16 h-1 bg-slate-700 rounded-full mt-0.5">
                                                            <div className="h-full bg-gradient-to-r from-emerald-500 to-cyan-400 rounded-full" style={{ width: `${Math.min(100, (step.current / step.target) * 100)}%` }} />
                                                        </div>
                                                    </div>
                                                )}
                                                <svg className={`shrink-0 w-4 h-4 text-slate-500 transition-transform duration-200 ${isOpen ? 'rotate-180' : ''}`} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                                                    <path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7" />
                                                </svg>
                                            </button>
                                            {isOpen && (
                                                <div className="px-4 pb-4 space-y-4 border-t border-white/[0.05]">
                                                    <div className="pt-4 space-y-4">
                                                        <p className="text-sm text-slate-300 leading-relaxed">{step.desc}</p>
                                                        {step.target && step.current !== undefined && !isDone && (
                                                            <div>
                                                                <div className="flex justify-between text-[10px] text-slate-500 mb-1">
                                                                    <span>{fmt(step.current)} saved</span>
                                                                    <span>target {fmt(step.target)}</span>
                                                                </div>
                                                                <div className="h-2 bg-slate-700/50 rounded-full overflow-hidden">
                                                                    <div className="h-full bg-gradient-to-r from-emerald-500 to-cyan-400 rounded-full transition-all" style={{ width: `${Math.min(100, (step.current / step.target) * 100)}%` }} />
                                                                </div>
                                                            </div>
                                                        )}
                                                        <div className="p-3 rounded-lg bg-slate-800/50 border border-white/[0.06]">
                                                            <p className="text-[10px] font-bold uppercase tracking-widest text-slate-500 mb-1.5">Why this matters</p>
                                                            <p className="text-xs text-slate-300 leading-relaxed">{detail.why}</p>
                                                        </div>
                                                        <div>
                                                            <p className="text-[10px] font-bold uppercase tracking-widest text-slate-500 mb-2">Actions to take</p>
                                                            <ul className="space-y-1.5">
                                                                {detail.actions.map((action, ai) => (
                                                                    <li key={ai} className="flex items-start gap-2 text-xs text-slate-300">
                                                                        <span className="mt-0.5 w-4 h-4 shrink-0 rounded-full bg-emerald-500/15 border border-emerald-500/25 flex items-center justify-center text-emerald-400 font-bold text-[9px]">{ai + 1}</span>
                                                                        {action}
                                                                    </li>
                                                                ))}
                                                            </ul>
                                                        </div>
                                                        <div>
                                                            <p className="text-[10px] font-bold uppercase tracking-widest text-slate-500 mb-1.5">My notes</p>
                                                            <textarea
                                                                value={recoveryNotes[step.id] || ''}
                                                                onChange={e => setRecoveryNotes(prev => ({ ...prev, [step.id]: e.target.value }))}
                                                                placeholder="Add your own notes, obstacles, or progress for this step…"
                                                                rows={3}
                                                                className="w-full bg-slate-800/60 border border-white/[0.08] rounded-lg px-3 py-2 text-xs text-slate-200 placeholder-slate-600 resize-none focus:outline-none focus:border-emerald-500/40 transition-colors"
                                                            />
                                                        </div>
                                                        {!isDone && (
                                                            <div className="flex justify-end">
                                                                <span className="text-[10px] text-slate-600 italic">Completion is tracked automatically based on your data</span>
                                                            </div>
                                                        )}
                                                    </div>
                                                </div>
                                            )}
                                        </div>
                                    );
                                })}
                            </div>
                        </div>
                    );
                })()}

                {/* ── 30-DAY SPRINT ── */}
                <div className="glass-card p-6">
                    <div className="flex items-center gap-2 mb-5">
                        <Zap size={15} className="text-amber-400" />
                        <h3 className="text-base font-semibold text-white">Your 30-Day Action Sprint</h3>
                        <span className="text-xs text-slate-500 ml-1">— specific actions based on where you are right now</span>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        {sprintActions.map((a, i) => (
                            <div key={i} className={`p-4 rounded-xl border animate-slide-up stagger-${i+1} ${i === 0 ? 'border-amber-500/30 bg-amber-500/5' : 'border-white/[0.06] bg-white/[0.02]'}`}>
                                <div className="flex items-center gap-2 mb-2">
                                    <span className="text-lg">{a.icon}</span>
                                    <div>
                                        <p className={`text-[10px] font-bold uppercase tracking-wider ${i === 0 ? 'text-amber-400' : 'text-slate-500'}`}>{a.week}</p>
                                        <p className="text-sm font-semibold text-white leading-snug">{a.action}</p>
                                    </div>
                                </div>
                                <p className="text-xs text-slate-400 leading-relaxed">{a.detail}</p>
                            </div>
                        ))}
                    </div>
                </div>

                {/* ── DEBT PAYOFF CONFIDENCE METER ── */}
                {debts.length > 0 && totalDebtBalance > 0 && (() => {
                    const baseMonths = totalDebtPayments > 0 ? Math.ceil(totalDebtBalance / totalDebtPayments) : 999;
                    const stress20Net = summary.monthlyNet - summary.monthlyIncome * 0.20;
                    const stress20Payments = Math.max(0, totalDebtPayments + Math.min(0, stress20Net));
                    const stress20Months = stress20Payments > 0 ? Math.ceil(totalDebtBalance / stress20Payments) : 999;
                    const stress50Net = summary.monthlyNet - summary.monthlyIncome * 0.50;
                    const stress50Payments = Math.max(0, totalDebtPayments + Math.min(0, stress50Net));
                    const stress50Months = stress50Payments > 0 ? Math.ceil(totalDebtBalance / stress50Payments) : 999;
                    const savingsBuffer = Object.entries(accountBalances).filter(([id]) => { const acc = accounts.find(a => a.id === id); return acc?.accountType !== 'credit'; }).reduce((s, [, v]) => s + Math.max(0, Number(v)), 0);
                    const missedPaymentRunway = totalDebtPayments > 0 ? Math.floor(savingsBuffer / totalDebtPayments) : 0;
                    const confidence = baseMonths < 999 ? (missedPaymentRunway >= 3 ? 'High' : missedPaymentRunway >= 1 ? 'Medium' : 'Lower') : 'Uncertain';
                    const confColor = confidence === 'High' ? '#0ecb81' : confidence === 'Medium' ? '#f59e0b' : '#ef4444';
                    const confPct = confidence === 'High' ? 85 : confidence === 'Medium' ? 55 : 30;
                    return (
                        <div className="glass-card p-6">
                            <div className="flex items-center gap-2 mb-4">
                                <span className="text-base">🎯</span>
                                <h3 className="text-base font-semibold text-white">Payoff Confidence Meter</h3>
                            </div>
                            <div className="flex flex-col sm:flex-row items-center gap-6">
                                <div className="relative w-28 h-28 shrink-0">
                                    <svg className="w-28 h-28 -rotate-90" viewBox="0 0 80 80">
                                        <circle cx="40" cy="40" r="30" fill="none" stroke="rgba(255,255,255,0.05)" strokeWidth="10" />
                                        <circle cx="40" cy="40" r="30" fill="none" stroke={confColor} strokeWidth="10"
                                            strokeDasharray={`${(confPct / 100) * 188} 188`} strokeLinecap="round" />
                                    </svg>
                                    <div className="absolute inset-0 flex flex-col items-center justify-center">
                                        <span className="text-lg font-bold text-white">{confPct}%</span>
                                        <span className="text-[9px] font-medium" style={{ color: confColor }}>{confidence}</span>
                                    </div>
                                </div>
                                <div className="flex-1 space-y-3">
                                    <p className="text-xs text-slate-400">How your payoff timeline changes under income stress:</p>
                                    {[
                                        { label: 'At current pace', months: baseMonths, color: 'text-emerald-400' },
                                        { label: '−20% income shock', months: stress20Months, color: 'text-amber-400' },
                                        { label: '−50% income shock', months: stress50Months, color: 'text-rose-400' },
                                    ].map(s => (
                                        <div key={s.label} className="flex items-center justify-between">
                                            <span className="text-xs text-slate-400">{s.label}</span>
                                            <span className={`font-mono text-sm font-semibold ${s.color}`}>{s.months >= 999 ? 'Cannot pay off' : `${s.months} months`}</span>
                                        </div>
                                    ))}
                                    <p className="text-[10px] text-slate-600 pt-1">Buffer: {missedPaymentRunway} month{missedPaymentRunway !== 1 ? 's' : ''} of saved payments · {fmt(savingsBuffer)} in checking/savings</p>
                                </div>
                            </div>
                        </div>
                    );
                })()}

                {/* ── DEBT PAYOFF TIMELINE ── */}
                {debts.length > 0 && debtTimeline.length > 0 && (
                    <div className="glass-card p-6">
                        <div className="flex items-center gap-2 mb-2">
                            <CreditCard size={15} className="text-rose-400" />
                            <h3 className="text-base font-semibold text-white">Debt Payoff Projection</h3>
                        </div>
                        <p className="text-xs text-slate-500 mb-5">Avalanche method (highest rate first) with your current surplus of {fmt(canPayExtra)}/mo applied as extra payments.</p>
                        <div className="space-y-2 mb-5">
                            {debts.filter(d => Number(d.amount) > 0).sort((a, b) => Number(b.interestRate) - Number(a.interestRate)).map((d, i) => {
                                const bal = Number(d.amount);
                                const rate = Number(d.interestRate);
                                const pay = Number(d.monthlyPayment) || Number(d.minimumPayment) || 0;
                                const extra = i === 0 ? canPayExtra : 0;
                                const pmt = pay + extra;
                                const monthlyRate = rate / 100 / 12;
                                const moPayoff = (() => {
                                    if (pmt <= 0) return 999;
                                    if (monthlyRate <= 0) return Math.ceil(bal / pmt);
                                    if (pmt <= bal * monthlyRate) return 999;
                                    return Math.ceil(-Math.log(1 - (monthlyRate * bal / pmt)) / Math.log(1 + monthlyRate));
                                })();
                                const pd = getStepDate(moPayoff);
                                return (
                                    <div key={d.id} className="flex items-center gap-3 p-3 bg-white/[0.02] border border-white/[0.05] rounded-xl">
                                        {i === 0 && <span className="text-[10px] bg-rose-500 text-white px-2 py-0.5 rounded-full shrink-0">Target</span>}
                                        <div className="flex-1 min-w-0">
                                            <div className="flex items-center gap-2">
                                                <span className="text-sm font-medium text-white truncate">{d.name}</span>
                                                {rate > 0 && <span className="text-[10px] text-rose-400 font-mono">{rate}% APR</span>}
                                            </div>
                                        </div>
                                        <div className="text-right shrink-0">
                                            <p className="text-sm font-mono font-bold text-rose-400">{fmt(bal)}</p>
                                            <p className="text-[10px] text-slate-500">{moPayoff < 999 ? `~${pd}` : 'add payment'}</p>
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                        {debtTimeline.length > 1 && (
                            <ResponsiveContainer width="100%" height={180}>
                                <AreaChart data={debtTimeline.filter((_, i) => i % 3 === 0 || i === debtTimeline.length - 1)} margin={{ top: 4, right: 8, left: 0, bottom: 4 }}>
                                    <defs>
                                        <linearGradient id="debtGrad" x1="0" y1="0" x2="0" y2="1">
                                            <stop offset="5%" stopColor="#e11d48" stopOpacity={0.3} />
                                            <stop offset="95%" stopColor="#e11d48" stopOpacity={0} />
                                        </linearGradient>
                                    </defs>
                                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.04)" vertical={false} />
                                    <XAxis dataKey="month" stroke="#334155" tick={{ fill: '#64748b', fontSize: 10 }} tickFormatter={v => `Mo ${v}`} />
                                    <YAxis stroke="#334155" tick={{ fill: '#64748b', fontSize: 10 }} tickFormatter={v => fmtShort(v)} width={52} />
                                    <Tooltip content={({ active, payload }) => active && payload?.length ? (
                                        <div className="bg-slate-800 border border-white/10 rounded-xl p-3 text-xs">
                                            <p className="text-slate-400 mb-1">Month {payload[0]?.payload?.month}</p>
                                            <p className="font-mono font-bold text-rose-400">{fmt(payload[0]?.value)} remaining</p>
                                        </div>
                                    ) : null} />
                                    <Area type="monotone" dataKey="totalDebt" name="Debt Remaining" stroke="#e11d48" fill="url(#debtGrad)" strokeWidth={2} dot={false} />
                                </AreaChart>
                            </ResponsiveContainer>
                        )}
                    </div>
                )}

                {/* ── NET WORTH TRAJECTORY ── */}
                {nwProjection.length > 1 && (
                    <div className="glass-card p-6">
                        <div className="flex items-center gap-2 mb-2">
                            <TrendingUp size={15} className="text-emerald-400" />
                            <h3 className="text-base font-semibold text-white">Net Worth Trajectory</h3>
                        </div>
                        <p className="text-xs text-slate-500 mb-4">Projected over 36 months assuming current savings rate and debt payoff continue.</p>
                        {netWorth.net < 0 && (() => {
                            const breakevenIdx = nwProjection.findIndex(p => p.nw >= 0);
                            return breakevenIdx >= 0 ? (
                                <div className="mb-4 px-4 py-2.5 bg-emerald-500/10 border border-emerald-500/20 rounded-xl text-sm">
                                    <span className="text-emerald-400 font-semibold">📈 Positive net worth projected in month {nwProjection[breakevenIdx].month}</span>
                                    <span className="text-slate-400"> — {getStepDate(nwProjection[breakevenIdx].month) || ''}</span>
                                </div>
                            ) : null;
                        })()}
                        <ResponsiveContainer width="100%" height={220}>
                            <AreaChart data={nwProjection} margin={{ top: 4, right: 8, left: 0, bottom: 4 }}>
                                <defs>
                                    <linearGradient id="nwGrad" x1="0" y1="0" x2="0" y2="1">
                                        <stop offset="5%" stopColor="#0ecb81" stopOpacity={0.25} />
                                        <stop offset="95%" stopColor="#0ecb81" stopOpacity={0} />
                                    </linearGradient>
                                </defs>
                                <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.04)" vertical={false} />
                                <XAxis dataKey="month" stroke="#334155" tick={{ fill: '#64748b', fontSize: 10 }} interval={5} />
                                <YAxis stroke="#334155" tick={{ fill: '#64748b', fontSize: 10 }} tickFormatter={v => fmtShort(v)} width={56} />
                                <Tooltip content={customTooltip} />
                                <Area type="monotone" dataKey="nw" name="Net Worth" stroke="#0ecb81" fill="url(#nwGrad)" strokeWidth={2} dot={false} />
                            </AreaChart>
                        </ResponsiveContainer>
                    </div>
                )}

                {/* ── SAVINGS MILESTONES ── */}
                {savingsData.canSave > 0 && (
                    <div className="glass-card p-6">
                        <div className="flex items-center gap-2 mb-5">
                            <PiggyBank size={15} className="text-cyan-400" />
                            <h3 className="text-base font-semibold text-white">Savings Milestones</h3>
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                            {[
                                { label: '$1,000 Emergency Buffer', target: 1000, months: savingsData.canSave > 0 ? Math.ceil(1000 / savingsData.canSave) : 999, icon: '🛡️', color: 'border-emerald-500/30 bg-emerald-500/5', textColor: 'text-emerald-400' },
                                { label: '3-Month Emergency Fund', target: ef3, months: monthsTo3Mo, icon: '⛑️', color: 'border-cyan-500/30 bg-cyan-500/5', textColor: 'text-cyan-400' },
                                { label: '6-Month Safety Net', target: ef6, months: monthsTo6Mo, icon: '🏦', color: 'border-violet-500/30 bg-violet-500/5', textColor: 'text-violet-400' },
                            ].map((m, i) => (
                                <div key={i} className={`p-4 rounded-xl border ${m.color}`}>
                                    <div className="flex items-center gap-2 mb-2">
                                        <span className="text-xl">{m.icon}</span>
                                        <p className="text-xs font-medium text-white leading-snug">{m.label}</p>
                                    </div>
                                    <p className={`text-xl font-bold font-mono ${m.textColor}`}>{fmt(m.target)}</p>
                                    <p className="text-xs text-slate-500 mt-1">
                                        {m.months < 999 ? (<>{m.months} months · <span className="text-slate-400">{getStepDate(m.months)}</span></>) : 'Build monthly surplus first'}
                                    </p>
                                </div>
                            ))}
                        </div>
                        <p className="text-[10px] text-slate-600 mt-3">Based on saving {fmt(savingsData.canSave)}/mo.</p>
                    </div>
                )}

                {/* ── BOTTOM COMMITMENT ── */}
                <div className="glass-card p-6 text-center border border-emerald-500/10">
                    <p className="text-2xl mb-3">🌱</p>
                    <h3 className="text-base font-semibold text-white mb-2">The most important step is the one you're on.</h3>
                    <p className="text-sm text-slate-400 max-w-lg mx-auto leading-relaxed">
                        Financial recovery isn't about perfection — it's about consistency. Every transaction you track, every debt payment you make, every dollar you save is compounding in your favour.
                    </p>
                    <div className="flex items-center justify-center gap-6 mt-5 text-xs text-slate-600">
                        <span>📅 Keep tracking your spending</span>
                        <span>💳 Never miss a minimum payment</span>
                        <span>🤖 Ask the advisor when stuck</span>
                    </div>
                </div>
            </div>
        );
    };

    // ── renderDoctor (Diagnostics sub-tab) ──
    const renderDoctor = () => {
        if (transactions.length === 0) {
            return (
                <div className="glass-card p-12 text-center">
                    <Stethoscope size={40} className="text-slate-500 mx-auto mb-4" />
                    <h2 className="text-xl font-bold text-white mb-2">Spending Diagnostics</h2>
                    <p className="text-slate-400 text-sm max-w-xs mx-auto">Upload your bank transactions and I'll give you a full spending analysis with specific ways to improve.</p>
                    <button onClick={() => setActiveTab('transactions')} className="mt-4 px-5 py-2 bg-emerald-500 hover:bg-emerald-600 text-white rounded-xl text-sm font-medium transition-all">
                        Upload Transactions
                    </button>
                </div>
            );
        }

        const savingsRate = summary.monthlyIncome > 0 ? (summary.monthlyNet / summary.monthlyIncome) * 100 : 0;
        const totalMinPayments = debts.reduce((s, d) => s + (Number(d.minimumPayment) || Number(d.monthlyPayment) || 0), 0);
        const dti = summary.monthlyIncome > 0 ? (totalMinPayments / summary.monthlyIncome) * 100 : 0;
        const months = summary.monthsOfData || 1;

        const catMonthly = {};
        dashboardTx.filter(t => t.amount < 0 && t.category !== 'Transfers' && !transferTxIds.has(t.id))
            .forEach(t => { catMonthly[t.category] = (catMonthly[t.category] || 0) + Math.abs(t.amount); });
        Object.keys(catMonthly).forEach(k => { catMonthly[k] /= months; });

        const foodMonthly = catMonthly['Food & Dining'] || 0;
        const foodPct = summary.monthlySpending > 0 ? (foodMonthly / summary.monthlySpending) * 100 : 0;
        const subMonthly = (catMonthly['Subscriptions'] || 0) + (catMonthly['Entertainment'] || 0);
        const shoppingMonthly = catMonthly['Shopping'] || 0;

        let weekendSpend = 0, weekdaySpend = 0;
        dashboardTx.filter(t => t.amount < 0 && t.category !== 'Transfers' && !transferTxIds.has(t.id)).forEach(t => {
            const d = new Date(t.date).getDay();
            if (d === 0 || d === 6) weekendSpend += Math.abs(t.amount);
            else weekdaySpend += Math.abs(t.amount);
        });
        const weekendMonthly = weekendSpend / months;
        const weekdayMonthly = weekdaySpend / months;
        const weekendPct = (weekendSpend + weekdaySpend) > 0 ? (weekendSpend / (weekendSpend + weekdaySpend)) * 100 : 0;

        const groceryWords = ['sobeys', 'food basics', 'walmart', 'costco', 'no frills', 'metro', 'loblaws', 'freshco', 'farm boy', 'superstore', 'grocery'];
        const grocerySpend = dashboardTx.filter(t => t.amount < 0 && t.category === 'Food & Dining' && groceryWords.some(w => t.description.toLowerCase().includes(w))).reduce((s, t) => s + Math.abs(t.amount), 0) / months;
        const diningOutSpend = Math.max(0, foodMonthly - grocerySpend);
        const diningOutPct = foodMonthly > 0 ? (diningOutSpend / foodMonthly) * 100 : 0;

        const incomeBySource = {};
        dashboardTx.filter(t => t.amount > 0 && !transferTxIds.has(t.id) && t.category !== 'Transfers').forEach(t => {
            const key = t.description.substring(0, 16).trim();
            incomeBySource[key] = (incomeBySource[key] || 0) + t.amount;
        });
        const incomeTotal = Object.values(incomeBySource).reduce((s, v) => s + v, 0);
        const topSourcePct = incomeTotal > 0 ? Math.max(...Object.values(incomeBySource)) / incomeTotal * 100 : 0;

        const benchmarks = {
            'Food & Dining': { target: 15, warn: 25 },
            'Transport': { target: 15, warn: 22 },
            'Shopping': { target: 10, warn: 18 },
            'Entertainment': { target: 5, warn: 10 },
            'Subscriptions': { target: 3, warn: 6 },
        };

        const diagnoses = [];
        if (savingsRate < 0) {
            diagnoses.push({ severity: 'critical', title: 'Spending Exceeds Income', icon: '🚨',
                detail: `You're spending ${fmt(Math.abs(summary.monthlyNet))}/mo more than you earn. Every month without action increases your deficit.`,
                action: `Cut at least ${fmt(Math.abs(summary.monthlyNet) * 1.1)}/mo immediately. Start with the top 3 discretionary categories.`,
                impact: `+${fmt(Math.abs(summary.monthlyNet))}/mo freed`,
            });
        } else if (savingsRate < 5) {
            diagnoses.push({ severity: 'critical', title: 'Near-Zero Savings Rate', icon: '⚠️',
                detail: `${savingsRate.toFixed(1)}% savings rate — you're technically positive but one unexpected expense could put you in deficit.`,
                action: `Automate a transfer of ${fmt(summary.monthlyIncome * 0.05)} on payday before you can spend it.`,
                impact: `Goal: reach 10% (${fmt(summary.monthlyIncome * 0.1)}/mo)`,
            });
        } else if (savingsRate < 15) {
            diagnoses.push({ severity: 'warning', title: 'Below-Target Savings Rate', icon: '📉',
                detail: `${savingsRate.toFixed(1)}% savings rate. The 50/30/20 rule targets 20%.`,
                action: `Find ${fmt(summary.monthlyIncome * 0.05)}/mo in cuts to push toward 20%.`,
                impact: `${fmt(summary.monthlyIncome * 0.05)}/mo extra saved`,
            });
        }
        if (dti > 40) {
            diagnoses.push({ severity: 'critical', title: 'Dangerous Debt-to-Income Ratio', icon: '🚨',
                detail: `${dti.toFixed(1)}% of income goes to debt payments. Above 43% makes you ineligible for most mortgages.`,
                action: `Use the Avalanche strategy and make one extra payment on your highest-rate debt.`,
                impact: `Target: <30% DTI (${fmt(summary.monthlyIncome * 0.3)}/mo max)`,
            });
        } else if (dti > 28) {
            diagnoses.push({ severity: 'warning', title: 'High Debt Burden', icon: '💳',
                detail: `${dti.toFixed(1)}% DTI is above the healthy ceiling of 28%.`,
                action: `Add just ${fmt(Math.min(100, totalDebtBalance * 0.01))}/mo extra to your highest-rate debt.`,
                impact: `Every $100/mo extra cuts payoff time significantly`,
            });
        }
        if (diningOutSpend > 300 && diningOutPct > 60) {
            diagnoses.push({ severity: 'warning', title: 'Dining Out Dominates Food Budget', icon: '🍔',
                detail: `${diningOutPct.toFixed(0)}% of your food budget (${fmt(diningOutSpend)}/mo) goes to restaurants and delivery.`,
                action: `Meal prep 2-3x per week. Cut dining out to max ${fmt(Math.min(diningOutSpend, 200))}/mo.`,
                impact: `Potential savings: ${fmt(Math.max(0, diningOutSpend - 200))}/mo`,
            });
        } else if (foodPct > 25) {
            diagnoses.push({ severity: 'warning', title: 'Elevated Food Spending', icon: '🥡',
                detail: `Food is ${foodPct.toFixed(0)}% of your spending (${fmt(foodMonthly)}/mo).`,
                action: `Plan weekly meals, use a grocery list, and limit delivery apps to once per week.`,
                impact: `10% cut = ${fmt(foodMonthly * 0.1)}/mo saved`,
            });
        }
        if (subMonthly > 150) {
            diagnoses.push({ severity: 'warning', title: 'Subscription Overload', icon: '📺',
                detail: `${fmt(subMonthly)}/mo (${fmt(subMonthly * 12)}/yr) on subscriptions and entertainment.`,
                action: `List every subscription this week. Cancel any you haven't used in 30 days.`,
                impact: `Cancelling 2-3 subs = ${fmt(subMonthly * 0.35)}/mo`,
            });
        } else if (subMonthly > 80) {
            diagnoses.push({ severity: 'info', title: 'Subscription Creep Detected', icon: '📡',
                detail: `${fmt(subMonthly)}/mo on subscriptions. Small charges are easy to forget but add up.`,
                action: 'Review your recurring charges list. Even cutting $25/mo = $300/yr.',
                impact: `$300+/yr potential`,
            });
        }
        if (shoppingMonthly > summary.monthlyIncome * 0.15) {
            diagnoses.push({ severity: 'warning', title: 'Shopping Spending High', icon: '🛍️',
                detail: `${fmt(shoppingMonthly)}/mo on shopping — ${((shoppingMonthly / summary.monthlyIncome) * 100).toFixed(0)}% of income.`,
                action: `Implement a 48-hour rule: wait 2 days before any purchase over $50.`,
                impact: `20% cut = ${fmt(shoppingMonthly * 0.2)}/mo`,
            });
        }
        if (weekendPct > 50 && weekendMonthly > 500) {
            diagnoses.push({ severity: 'info', title: 'Weekend Spending Pattern', icon: '📅',
                detail: `${weekendPct.toFixed(0)}% of spending happens on weekends (${fmt(weekendMonthly)}/mo Sat-Sun).`,
                action: `Plan low-cost weekend activities in advance. Set a weekly cash "fun budget".`,
                impact: `20% cut = ${fmt(weekendMonthly * 0.2)}/mo`,
            });
        }
        if (topSourcePct > 90 && transactions.filter(t => t.amount > 0).length > 10) {
            diagnoses.push({ severity: 'info', title: 'Single Income Source Risk', icon: '⚡',
                detail: `${topSourcePct.toFixed(0)}% of your income comes from one source.`,
                action: `Consider building a side income stream — even $200-300/mo provides a buffer.`,
                impact: `+$200/mo side income = major safety net`,
            });
        }
        if (recurringPayments.length > 10) {
            diagnoses.push({ severity: 'info', title: 'High Fixed Commitment Count', icon: '🔒',
                detail: `${recurringPayments.length} recurring charges detected. High fixed costs reduce your financial flexibility.`,
                action: `Identify your bottom 3 recurring charges by value-to-life impact. Cancel at least one this week.`,
                impact: `Each cut improves flexibility`,
            });
        }
        if (diagnoses.length === 0) {
            diagnoses.push({ severity: 'healthy', title: 'Strong Financial Habits', icon: '✅',
                detail: `No major spending problems detected. Savings rate ${savingsRate.toFixed(1)}% and DTI ${dti.toFixed(1)}% are both healthy.`,
                action: `Focus on growing your savings rate toward 25%+ and building 6 months of emergency reserves.`,
                impact: `Next goal: reach 25% savings rate`,
            });
        }
        const _SORDER = { critical: 0, warning: 1, info: 2, healthy: 3 };
        diagnoses.sort((a, b) => (_SORDER[a.severity] ?? 9) - (_SORDER[b.severity] ?? 9));

        const severityStyle = {
            critical: { border: 'border-rose-500/30', bg: 'bg-rose-500/[0.07]', badge: 'bg-rose-500/20 text-rose-400 border-rose-500/30' },
            warning:  { border: 'border-amber-500/30', bg: 'bg-amber-500/[0.07]', badge: 'bg-amber-500/20 text-amber-400 border-amber-500/30' },
            info:     { border: 'border-blue-500/20',  bg: 'bg-blue-500/[0.05]',  badge: 'bg-blue-500/20 text-blue-400 border-blue-500/30' },
            healthy:  { border: 'border-emerald-500/30', bg: 'bg-emerald-500/[0.07]', badge: 'bg-emerald-500/20 text-emerald-400 border-emerald-500/30' },
        };

        const overallHealth = healthScore ? healthScore.score : 0;
        const scoreColor = healthScore ? healthScore.color : '#94a3b8';
        const criticals = diagnoses.filter(d => d.severity === 'critical').length;
        const warnings = diagnoses.filter(d => d.severity === 'warning').length;

        return (
            <div className="space-y-6">
                <div className="glass-card p-6">
                    <div className="flex flex-col sm:flex-row items-center gap-6">
                        <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-emerald-500/20 to-cyan-500/20 border border-emerald-500/30 flex items-center justify-center shrink-0">
                            <Stethoscope size={28} className="text-emerald-400" />
                        </div>
                        <div className="flex-1 text-center sm:text-left">
                            <p className="text-[10px] text-emerald-400 uppercase tracking-widest font-medium mb-1">Spending Diagnostics</p>
                            <h2 className="text-2xl font-bold text-white">Spend Check</h2>
                            <p className="text-slate-400 text-sm mt-0.5">Deep analysis of your spending habits with specific actions to improve each one.</p>
                        </div>
                        <div className="flex flex-col items-center gap-1 shrink-0">
                            <div className="relative w-20 h-20">
                                <svg className="w-20 h-20 -rotate-90" viewBox="0 0 80 80">
                                    <circle cx="40" cy="40" r="32" fill="none" stroke="rgba(255,255,255,0.05)" strokeWidth="8" />
                                    <circle cx="40" cy="40" r="32" fill="none" stroke={scoreColor} strokeWidth="8"
                                        strokeDasharray={`${(overallHealth / 100) * 201} 201`} strokeLinecap="round" />
                                </svg>
                                <div className="absolute inset-0 flex items-center justify-center">
                                    <span className="text-xl font-bold text-white">{overallHealth}</span>
                                </div>
                            </div>
                            <span className="text-xs font-semibold" style={{ color: scoreColor }}>{healthScore ? healthScore.label : 'No Data'}</span>
                        </div>
                    </div>
                    <div className="flex gap-2 mt-4 pt-4 border-t border-white/[0.06]">
                        {criticals > 0 && <span className="text-xs px-3 py-1 bg-rose-500/10 border border-rose-500/20 text-rose-400 rounded-full">{criticals} critical issue{criticals > 1 ? 's' : ''}</span>}
                        {warnings > 0 && <span className="text-xs px-3 py-1 bg-amber-500/10 border border-amber-500/20 text-amber-400 rounded-full">{warnings} warning{warnings > 1 ? 's' : ''}</span>}
                        {criticals === 0 && warnings === 0 && <span className="text-xs px-3 py-1 bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 rounded-full">All clear</span>}
                        <span className="text-xs text-slate-500 ml-auto">{summary.months?.toFixed(1)} months of data analyzed</span>
                    </div>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                    <div className="glass-card p-4 text-center">
                        <div className={`text-2xl font-bold font-mono ${savingsRate >= 15 ? 'text-emerald-400' : savingsRate >= 5 ? 'text-amber-400' : 'text-rose-400'}`}>{savingsRate.toFixed(1)}%</div>
                        <div className="text-xs text-slate-400 mt-0.5"><Tip term="Savings Rate">The percentage of your income you keep. Target 15–20%+.</Tip></div>
                        <div className={`text-[10px] mt-0.5 ${savingsRate >= 15 ? 'text-emerald-600' : 'text-slate-600'}`}>target 20%</div>
                    </div>
                    <div className="glass-card p-4 text-center">
                        <div className={`text-2xl font-bold font-mono ${dti < 28 ? 'text-emerald-400' : dti < 40 ? 'text-amber-400' : 'text-rose-400'}`}>{dti.toFixed(1)}%</div>
                        <div className="text-xs text-slate-400 mt-0.5"><Tip term="Debt-to-Income">Minimum monthly debt payments ÷ monthly income. Under 28% is healthy.</Tip></div>
                        <div className={`text-[10px] mt-0.5 ${dti < 28 ? 'text-emerald-600' : 'text-slate-600'}`}>target &lt;28%</div>
                    </div>
                    <div className="glass-card p-4 text-center">
                        <div className={`text-2xl font-bold font-mono ${foodPct < 20 ? 'text-emerald-400' : foodPct < 30 ? 'text-amber-400' : 'text-rose-400'}`}>{foodPct.toFixed(0)}%</div>
                        <div className="text-xs text-slate-400 mt-0.5">Food % of Spend</div>
                        <div className={`text-[10px] mt-0.5 ${foodPct < 20 ? 'text-emerald-600' : 'text-slate-600'}`}>target &lt;15%</div>
                    </div>
                    <div className="glass-card p-4 text-center">
                        <div className={`text-2xl font-bold font-mono ${recurringPayments.length <= 10 ? 'text-emerald-400' : 'text-amber-400'}`}>{recurringPayments.length}</div>
                        <div className="text-xs text-slate-400 mt-0.5"><Tip term="Recurring Charges">Subscriptions and bills that charge monthly.</Tip></div>
                        <div className={`text-[10px] mt-0.5 ${recurringPayments.length <= 10 ? 'text-emerald-600' : 'text-slate-600'}`}>&lt;10 ideal</div>
                    </div>
                </div>

                <div className="glass-card p-6">
                    <h3 className="text-sm font-semibold text-white mb-4 flex items-center gap-2"><BarChart3 size={14} className="text-cyan-400" /> Category Spending vs Benchmarks</h3>
                    <div className="space-y-3">
                        {Object.entries(catMonthly).filter(([k]) => !['Income','Transfers','Debt Payments'].includes(k) && catMonthly[k] > 10)
                            .sort((a, b) => b[1] - a[1]).slice(0, 10).map(([cat, monthly], i) => {
                            const pctOfIncome = summary.monthlyIncome > 0 ? (monthly / summary.monthlyIncome) * 100 : 0;
                            const bench = benchmarks[cat];
                            const isHigh = bench && pctOfIncome > bench.warn;
                            const isWarn = bench && pctOfIncome > bench.target;
                            const barColor = isHigh ? '#ef4444' : isWarn ? '#f59e0b' : '#0ecb81';
                            return (
                                <div key={i} className="flex items-center gap-3">
                                    <span className="text-xs text-slate-300 w-28 shrink-0 truncate">{cat}</span>
                                    <div className="flex-1 h-2 bg-slate-700/40 rounded-full overflow-hidden">
                                        <div className="h-full rounded-full" style={{ width: `${Math.min(100, pctOfIncome * 3)}%`, background: barColor }} />
                                    </div>
                                    <span className="text-xs font-mono text-white w-16 text-right shrink-0">{fmt(monthly)}/mo</span>
                                    <span className={`text-[10px] w-10 text-right shrink-0 ${isHigh ? 'text-rose-400' : isWarn ? 'text-amber-400' : 'text-slate-500'}`}>{pctOfIncome.toFixed(0)}%</span>
                                    {isHigh && <span className="text-[10px] text-rose-400 shrink-0">↑ high</span>}
                                </div>
                            );
                        })}
                    </div>
                </div>

                <div className="space-y-3">
                    <h3 className="text-sm font-semibold text-slate-300 uppercase tracking-wider flex items-center gap-2">
                        <Stethoscope size={14} className="text-emerald-400" /> Diagnosis & Prescription
                    </h3>
                    {diagnoses.map((d, i) => {
                        const s = severityStyle[d.severity];
                        return (
                            <div key={i} className={`glass-card border ${s.border} ${s.bg} p-5`}>
                                <div className="flex items-start gap-3 mb-3">
                                    <span className="text-xl leading-none mt-0.5 shrink-0">{d.icon}</span>
                                    <div className="flex-1 min-w-0">
                                        <div className="flex items-center gap-2 flex-wrap mb-1">
                                            <h4 className="font-semibold text-white text-sm">{d.title}</h4>
                                            <span className={`text-[10px] px-2 py-0.5 rounded-full font-medium uppercase tracking-wider border ${s.badge}`}>{d.severity}</span>
                                        </div>
                                        <p className="text-slate-400 text-xs leading-relaxed">{d.detail}</p>
                                    </div>
                                </div>
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-3 border-t border-white/[0.05]">
                                    <div>
                                        <p className="text-[10px] text-emerald-400 uppercase tracking-wider mb-1 font-medium">Action</p>
                                        <p className="text-xs text-slate-300 leading-relaxed">{d.action}</p>
                                    </div>
                                    <div className="sm:text-right">
                                        <p className="text-[10px] text-cyan-400 uppercase tracking-wider mb-1 font-medium">Potential Impact</p>
                                        <p className="text-sm font-semibold text-white">{d.impact}</p>
                                    </div>
                                </div>
                            </div>
                        );
                    })}
                </div>

                {recurringPayments.length > 0 && (
                    <div className="glass-card p-5">
                        <div className="flex items-center justify-between mb-4">
                            <h3 className="text-sm font-semibold text-white flex items-center gap-2"><Repeat size={14} className="text-violet-400" /> Recurring Charges — Full Audit</h3>
                            <span className="text-xs font-mono text-rose-400">{fmt(recurringPayments.reduce((s, r) => s + r.avgAmount, 0))}/mo · {fmt(recurringPayments.reduce((s, r) => s + r.avgAmount * 12, 0))}/yr</span>
                        </div>
                        <div className="space-y-2">
                            {recurringPayments.map((rp, i) => {
                                const typeStyle = rp.type === 'Subscription' ? 'bg-violet-500/20 text-violet-300 border-violet-500/20' : rp.type === 'Fixed Bill' ? 'bg-blue-500/20 text-blue-300 border-blue-500/20' : 'bg-amber-500/20 text-amber-300 border-amber-500/20';
                                return (
                                    <div key={i} className="flex items-center justify-between py-2 border-b border-white/[0.04] last:border-0">
                                        <div className="flex items-center gap-3 min-w-0">
                                            <span className={`text-[10px] px-1.5 py-0.5 rounded-full border shrink-0 ${typeStyle}`}>{rp.type}</span>
                                            <div className="min-w-0">
                                                <p className="text-sm text-slate-200 truncate">{rp.merchant}</p>
                                                <p className="text-[10px] text-slate-500">{rp.frequency} · {rp.occurrences} payments detected</p>
                                            </div>
                                        </div>
                                        <div className="text-right shrink-0 ml-3">
                                            <p className="font-mono text-sm text-rose-400">{fmt(rp.avgAmount)}/mo</p>
                                            <p className="text-[10px] text-slate-500">{fmt(rp.avgAmount * 12)}/yr</p>
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    </div>
                )}

                {subscriptionAudit.length > 0 && (
                    <div className="glass-card p-5">
                        {(() => {
                            const subTotal = subscriptionAudit.reduce((s, r) => s + r.avgAmount, 0);
                            const subAnnual = subTotal * 12;
                            return (
                                <>
                                <div className="flex items-center justify-between mb-3">
                                    <h3 className="text-sm font-semibold text-white flex items-center gap-2">
                                        <Tv size={14} className="text-violet-400" /> Subscription Intelligence
                                        <span className="text-[10px] px-2 py-0.5 rounded-full bg-violet-500/15 text-violet-300 border border-violet-500/20 font-medium">AI Tips</span>
                                    </h3>
                                    <div className="text-right"><p className="text-xs font-mono text-rose-400">{fmt(subTotal)}/mo</p></div>
                                </div>
                                <div className="p-3 mb-4 rounded-xl bg-rose-500/8 border border-rose-500/20 flex items-center justify-between">
                                    <div>
                                        <p className="text-xs text-slate-400">You're spending <span className="text-rose-300 font-semibold">{fmt(subAnnual)}/year</span> on subscriptions</p>
                                        <p className="text-[10px] text-slate-500 mt-0.5">That's {fmt(subTotal)}/mo across {subscriptionAudit.length} service{subscriptionAudit.length !== 1 ? 's' : ''}</p>
                                    </div>
                                </div>
                                </>
                            );
                        })()}
                        <div className="space-y-3">
                            {subscriptionAudit.map((sub, i) => (
                                <div key={i} className="rounded-xl p-3 bg-white/[0.025] border border-white/[0.05] hover:border-violet-500/20 transition-all">
                                    <div className="flex items-start justify-between gap-3">
                                        <div className="flex-1 min-w-0">
                                            <div className="flex items-center gap-2 mb-1 flex-wrap">
                                                <p className="text-sm font-semibold text-white">{sub.canonicalName}</p>
                                                <span className="text-[9px] px-1.5 py-0.5 rounded-full bg-violet-500/15 text-violet-300 border border-violet-500/20 font-medium uppercase tracking-wide shrink-0">{sub.cat}</span>
                                                <span className="text-[9px] px-1.5 py-0.5 rounded-full bg-slate-500/15 text-slate-400 border border-slate-500/20 shrink-0">{sub.frequency}</span>
                                            </div>
                                            <p className="text-[11px] text-slate-400 italic leading-relaxed">💡 {sub.tip}</p>
                                        </div>
                                        <div className="text-right shrink-0">
                                            <p className="font-mono text-sm font-semibold text-rose-400">{fmt(sub.avgAmount)}/mo</p>
                                            <p className="text-[10px] text-slate-500">{fmt(sub.avgAmount * 12)}/yr</p>
                                        </div>
                                    </div>
                                </div>
                            ))}
                        </div>
                    </div>
                )}

                {(weekendMonthly > 0 || weekdayMonthly > 0) && (
                    <div className="glass-card p-5">
                        <h3 className="text-sm font-semibold text-white mb-4 flex items-center gap-2"><Calendar size={14} className="text-amber-400" /> Spending Patterns — When You Spend</h3>
                        <div className="grid grid-cols-2 gap-4 mb-4">
                            <div className="text-center p-3 bg-white/[0.02] rounded-xl">
                                <p className="text-2xl font-bold font-mono text-amber-400">{fmt(weekdayMonthly)}</p>
                                <p className="text-xs text-slate-400 mt-0.5">Weekdays (Mon–Fri)</p>
                                <p className="text-[10px] text-slate-500">{(100 - weekendPct).toFixed(0)}% of total</p>
                            </div>
                            <div className="text-center p-3 bg-white/[0.02] rounded-xl">
                                <p className="text-2xl font-bold font-mono text-violet-400">{fmt(weekendMonthly)}</p>
                                <p className="text-xs text-slate-400 mt-0.5">Weekends (Sat–Sun)</p>
                                <p className="text-[10px] text-slate-500">{weekendPct.toFixed(0)}% of total</p>
                            </div>
                        </div>
                        {weekendPct > 45 && <p className="text-xs text-amber-300 bg-amber-500/10 border border-amber-500/20 rounded-lg px-3 py-2">Weekend spending is elevated. Consider setting a weekend cash limit.</p>}
                    </div>
                )}

                {transactions.length > 0 && (() => {
                    const merchantMap = {};
                    transactions.filter(t => t.amount < 0 && t.category !== 'Transfers' && !transferTxIds.has(t.id)).forEach(t => {
                        const key = t.description.substring(0, 22).trim();
                        if (!merchantMap[key]) merchantMap[key] = { name: key, total: 0, count: 0, category: t.category, months: new Set() };
                        merchantMap[key].total += Math.abs(t.amount);
                        merchantMap[key].count += 1;
                        merchantMap[key].months.add(t.date.slice(0, 7));
                    });
                    const topMerchantsLocal = Object.values(merchantMap)
                        .map(m => ({ ...m, monthly: m.total / Math.max(1, m.months.size), avg: m.total / m.count }))
                        .sort((a, b) => b.total - a.total)
                        .slice(0, 20);
                    if (topMerchantsLocal.length === 0) return null;
                    const maxTotal = topMerchantsLocal[0].total;
                    return (
                        <div className="glass-card p-5">
                            <h3 className="text-sm font-semibold text-white mb-4 flex items-center gap-2">
                                <BarChart3 size={14} className="text-sky-400" /> Top Merchants by Spend
                            </h3>
                            <div className="space-y-2">
                                {topMerchantsLocal.map((m, i) => {
                                    const catColor = CATEGORIES.find(c => c.name === m.category)?.color || '#94a3b8';
                                    return (
                                        <div key={i} className="flex items-center gap-3">
                                            <span className="text-[11px] text-slate-600 w-4 text-right shrink-0">{i+1}</span>
                                            <div className="flex-1 min-w-0">
                                                <div className="flex items-center justify-between mb-0.5">
                                                    <span className="text-xs text-slate-200 truncate">{m.name}</span>
                                                    <div className="flex items-center gap-2 shrink-0 ml-2">
                                                        <span className="text-[10px] text-slate-500">{m.count}× · {fmt(m.avg)} avg</span>
                                                        <span className="font-mono text-xs text-white font-medium">{fmt(m.total)}</span>
                                                    </div>
                                                </div>
                                                <div className="h-1 bg-slate-700/40 rounded-full overflow-hidden">
                                                    <div className="h-full rounded-full" style={{ width: `${(m.total / maxTotal) * 100}%`, background: catColor }} />
                                                </div>
                                            </div>
                                            <span className="text-[9px] px-1.5 py-0.5 rounded-full shrink-0" style={{ color: catColor, background: catColor + '22' }}>{m.category}</span>
                                        </div>
                                    );
                                })}
                            </div>
                        </div>
                    );
                })()}
            </div>
        );
    };

    // ── renderMyRecovery (outer shell with sub-tab switcher) ──
    const subTabs = [
        { id: 'overview',     label: 'Overview',        icon: Target },
        { id: 'diagnostics',  label: 'Diagnostics',     icon: Stethoscope },
        { id: 'goals',        label: 'Goals & Savings', icon: PiggyBank },
    ];
    return (
        <div className="space-y-5 animate-fade-in">
            {/* Sub-tab bar */}
            <div className="flex items-center gap-1 p-1 rounded-xl" style={{ background: 'rgba(56,191,255,0.04)', border: '1px solid rgba(56,191,255,0.1)', width: 'fit-content' }}>
                {subTabs.map(st => (
                    <button key={st.id} onClick={() => setRecoverySubTab(st.id)}
                        className="flex items-center gap-1.5 text-[12px] px-4 py-2 rounded-lg font-semibold transition-all"
                        style={recoverySubTab === st.id
                            ? { background: 'rgba(56,191,255,0.15)', color: '#38BFFF', boxShadow: '0 0 12px rgba(56,191,255,0.2)' }
                            : { color: 'var(--text-faint)' }}>
                        <st.icon size={13} strokeWidth={recoverySubTab === st.id ? 2.2 : 1.7} />
                        {st.label}
                    </button>
                ))}
            </div>

            {/* Overview — Recovery Plan */}
            {recoverySubTab === 'overview' && renderRecovery()}

            {/* Diagnostics — Spend Check + Budget vs Actual + Cash Flow Stress Test */}
            {recoverySubTab === 'diagnostics' && (
                <div className="space-y-5">

                    {/* Flagged Transactions Summary */}
                    {suspiciousFlags.size > 0 && (() => {
                        const flagged = transactions
                            .filter(t => suspiciousFlags.has(t.id))
                            .sort((a, b) => {
                                const aWarn = suspiciousFlags.get(a.id).severity === 'warn' ? 0 : 1;
                                const bWarn = suspiciousFlags.get(b.id).severity === 'warn' ? 0 : 1;
                                return aWarn - bWarn || b.date.localeCompare(a.date);
                            })
                            .slice(0, 15);
                        const warnCount = flagged.filter(t => suspiciousFlags.get(t.id).severity === 'warn').length;
                        return (
                            <div className="glass-card p-5">
                                <div className="flex items-center gap-2 mb-4">
                                    <AlertTriangle size={14} className="text-rose-400 shrink-0" />
                                    <h3 className="text-sm font-semibold text-white">Flagged Transactions</h3>
                                    <span className="ml-auto text-[10px] font-medium text-rose-400">{warnCount} warning{warnCount !== 1 ? 's' : ''} · {suspiciousFlags.size - warnCount} info</span>
                                </div>
                                <div className="space-y-1.5">
                                    {flagged.map(t => {
                                        const f = suspiciousFlags.get(t.id);
                                        return (
                                            <div key={t.id} className={`flex items-center gap-3 px-3 py-2 rounded-lg border text-xs ${f.severity === 'warn' ? 'border-rose-500/25 bg-rose-500/5' : 'border-amber-500/20 bg-amber-500/5'}`}>
                                                <span className={f.severity === 'warn' ? 'text-rose-400' : 'text-amber-400'}>
                                                    {f.severity === 'warn' ? '⚠' : 'ℹ'}
                                                </span>
                                                <span className="text-slate-500 font-mono w-20 shrink-0">{t.date}</span>
                                                <span className="text-slate-200 flex-1 truncate">{t.description}</span>
                                                <span className={`font-mono shrink-0 ${t.amount < 0 ? 'text-rose-400' : 'text-emerald-400'}`}>{fmt(t.amount)}</span>
                                                <span className={`shrink-0 text-[10px] px-1.5 py-0.5 rounded-full border ${f.severity === 'warn' ? 'text-rose-400 border-rose-500/30' : 'text-amber-400 border-amber-500/30'}`}>{f.reason}</span>
                                            </div>
                                        );
                                    })}
                                    {suspiciousFlags.size > 15 && <p className="text-[10px] text-slate-500 pl-3">+ {suspiciousFlags.size - 15} more — see full list in My Finances</p>}
                                </div>
                            </div>
                        );
                    })()}

                    {renderDoctor()}

                    {/* Budget vs Actual */}
                    {categoryData.length > 0 && (() => {
                        const budgetData = (budgetProgress.length > 0 ? budgetProgress.map(b => ({ cat: b.cat, spent: b.spent, budget: b.budget, pct: b.pct }))
                            : autoBudgets.map(b => ({ cat: b.category, spent: b.actual, budget: b.budget, pct: b.pct }))).slice(0, 6);
                        const overCount = budgetData.filter(b => b.pct > 100).length;
                        const warnCount = budgetData.filter(b => b.pct > 80 && b.pct <= 100).length;
                        return (
                            <div className="glass-card p-5">
                                <div className="flex items-center justify-between mb-4">
                                    <div>
                                        <h3 className="text-base font-semibold text-white">Budget vs. Actual</h3>
                                        <p className="text-[11px] text-slate-500 mt-0.5">
                                            {overCount > 0 ? <span className="text-rose-400">{overCount} over budget · </span> : null}
                                            {warnCount > 0 ? <span className="text-amber-400">{warnCount} approaching · </span> : null}
                                            {overCount === 0 && warnCount === 0 ? <span className="text-emerald-400">All categories on track · </span> : null}
                                            monthly avg
                                        </p>
                                    </div>
                                    <button onClick={() => setActiveTab('finances')} className="text-[11px] text-slate-400 hover:text-slate-200 px-2.5 py-1 rounded-lg bg-white/5 hover:bg-white/10 transition-all">Edit Budgets →</button>
                                </div>
                                {budgetData.length > 0 ? (
                                    <div className="space-y-2.5">
                                        {budgetData.map((b, i) => {
                                            const over = b.pct > 100, warn = b.pct > 80;
                                            const catColor = CATEGORIES.find(c => c.name === b.cat)?.color || '#94a3b8';
                                            return (
                                                <div key={i}>
                                                    <div className="flex items-center justify-between mb-1">
                                                        <div className="flex items-center gap-2">
                                                            <div className="w-1.5 h-1.5 rounded-full shrink-0" style={{ background: catColor }} />
                                                            <span className="text-xs text-slate-300">{b.cat}</span>
                                                        </div>
                                                        <div className="flex items-center gap-2 text-[11px]">
                                                            <span className={`font-mono ${over ? 'text-rose-400' : warn ? 'text-amber-400' : 'text-slate-400'}`}>{fmt(b.spent)}</span>
                                                            <span className="text-slate-600">/</span>
                                                            <span className="font-mono text-slate-500">{fmt(b.budget)}</span>
                                                            <span className={`w-8 text-right ${over ? 'text-rose-400' : warn ? 'text-amber-400' : 'text-emerald-500'}`}>{b.pct}%</span>
                                                        </div>
                                                    </div>
                                                    <div className="h-1.5 bg-slate-700/40 rounded-full overflow-hidden">
                                                        <div className={`h-full rounded-full transition-all ${over ? 'bg-rose-500' : warn ? 'bg-amber-500' : 'bg-emerald-500'}`}
                                                            style={{ width: `${Math.min(100, b.pct)}%` }} />
                                                    </div>
                                                    {over && <p className="text-[10px] text-rose-400 mt-0.5">{fmt(b.spent - b.budget)} over budget</p>}
                                                </div>
                                            );
                                        })}
                                    </div>
                                ) : (
                                    <div className="text-center py-4">
                                        <p className="text-xs text-slate-500 mb-3">No budgets set yet. Set monthly targets to track where you're over-spending.</p>
                                        <button onClick={() => setActiveTab('finances')} className="text-xs px-3 py-1.5 bg-emerald-500/10 hover:bg-emerald-500/20 border border-emerald-500/25 text-emerald-400 rounded-lg transition-all">Set Budgets in My Finances →</button>
                                    </div>
                                )}
                            </div>
                        );
                    })()}

                    {/* Cash Flow Calendar */}
                    {transactions.length > 0 && (() => {
                        const { year, month, daysInMonth, firstDay, days, billDays } = calendarData;
                        const dayNames = ['Sun','Mon','Tue','Wed','Thu','Fri','Sat'];
                        const prevMonth = () => {
                            const d = new Date(year, month - 2, 1);
                            setCalendarMonth(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`);
                        };
                        const nextMonth = () => {
                            const d = new Date(year, month, 1);
                            setCalendarMonth(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`);
                        };
                        return (
                            <div className="glass-card p-5">
                                {/* Header */}
                                <div className="flex items-center justify-between mb-4">
                                    <div className="flex items-center gap-2">
                                        <Calendar size={14} className="text-sky-400" />
                                        <h3 className="text-sm font-semibold text-white">Cash Flow Calendar</h3>
                                    </div>
                                    <div className="flex items-center gap-2">
                                        <button onClick={prevMonth} className="w-7 h-7 flex items-center justify-center rounded-lg bg-white/5 hover:bg-white/10 transition-all text-slate-400 hover:text-white"><ChevronLeft size={14} /></button>
                                        <span className="text-xs font-semibold text-white min-w-[100px] text-center">
                                            {new Date(year, month - 1, 1).toLocaleDateString('en-CA', { month: 'long', year: 'numeric' })}
                                        </span>
                                        <button onClick={nextMonth} className="w-7 h-7 flex items-center justify-center rounded-lg bg-white/5 hover:bg-white/10 transition-all text-slate-400 hover:text-white"><ChevronRight size={14} /></button>
                                    </div>
                                </div>
                                {/* Day name headers */}
                                <div className="grid grid-cols-7 gap-1 mb-1">
                                    {dayNames.map(d => <div key={d} className="text-center text-[9px] text-slate-600 font-medium py-1">{d}</div>)}
                                </div>
                                {/* Day cells */}
                                <div className="grid grid-cols-7 gap-1">
                                    {Array.from({ length: firstDay }, (_, i) => <div key={`blank-${i}`} />)}
                                    {Array.from({ length: daysInMonth }, (_, i) => {
                                        const day = i + 1;
                                        const data = days[day];
                                        const bills = billDays[day] || [];
                                        const hasIncome = data?.income > 0;
                                        const hasExpense = data?.expenses > 0;
                                        const hasBill = bills.length > 0 && !data;
                                        const isToday = new Date().getDate() === day && new Date().getMonth() + 1 === month && new Date().getFullYear() === year;
                                        const isSelected = calendarDayPopover?.day === day;
                                        return (
                                            <button key={day}
                                                onClick={() => setCalendarDayPopover(isSelected ? null : { day, ...(data || {}), bills })}
                                                className={`relative rounded-lg p-1.5 text-left transition-all min-h-[44px] ${isSelected ? 'ring-1 ring-sky-400/60 bg-sky-500/10' : isToday ? 'ring-1 ring-emerald-400/30 bg-emerald-500/5' : 'hover:bg-white/5'}`}>
                                                <span className={`text-[10px] font-semibold leading-none ${isToday ? 'text-emerald-400' : 'text-slate-400'}`}>{day}</span>
                                                {(hasIncome || hasExpense || hasBill) && (
                                                    <div className="flex gap-0.5 mt-1 flex-wrap">
                                                        {hasIncome && <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 shrink-0" />}
                                                        {hasExpense && <span className="w-1.5 h-1.5 rounded-full bg-rose-400 shrink-0" />}
                                                        {hasBill && <span className="w-1.5 h-1.5 rounded-full bg-amber-400 shrink-0" />}
                                                    </div>
                                                )}
                                                {data && (
                                                    <div className="mt-0.5">
                                                        {hasIncome && <p className="text-[9px] font-mono text-emerald-400 leading-none">+{fmtShort(data.income)}</p>}
                                                        {hasExpense && <p className="text-[9px] font-mono text-rose-400 leading-none">-{fmtShort(data.expenses)}</p>}
                                                    </div>
                                                )}
                                            </button>
                                        );
                                    })}
                                </div>
                                {/* Day popover */}
                                {calendarDayPopover && (
                                    <div className="mt-3 p-3 bg-white/[0.03] border border-white/10 rounded-xl space-y-1.5">
                                        <div className="flex items-center justify-between mb-2">
                                            <p className="text-xs font-semibold text-white">
                                                {new Date(year, month - 1, calendarDayPopover.day).toLocaleDateString('en-CA', { weekday: 'short', month: 'short', day: 'numeric' })}
                                            </p>
                                            <button onClick={() => setCalendarDayPopover(null)} className="text-slate-500 hover:text-white"><X size={12} /></button>
                                        </div>
                                        {calendarDayPopover.bills?.length > 0 && calendarDayPopover.bills.map((b, i) => (
                                            <div key={i} className="flex items-center justify-between text-[11px] text-amber-300">
                                                <span className="truncate flex items-center gap-1"><Repeat size={10} /> {b.merchant}</span>
                                                <span className="font-mono shrink-0 ml-2">{fmt(b.avgAmount)}</span>
                                            </div>
                                        ))}
                                        {(calendarDayPopover.txns || []).slice(0, 8).map((t, i) => (
                                            <div key={i} className="flex items-center justify-between text-[11px]">
                                                <span className={`truncate ${t.amount > 0 ? 'text-emerald-400' : 'text-slate-300'}`}>{t.description}</span>
                                                <span className={`font-mono shrink-0 ml-2 ${t.amount > 0 ? 'text-emerald-400' : 'text-rose-400'}`}>{t.amount > 0 ? '+' : ''}{fmt(t.amount)}</span>
                                            </div>
                                        ))}
                                        {!calendarDayPopover.txns?.length && !calendarDayPopover.bills?.length && (
                                            <p className="text-[11px] text-slate-500">No transactions this day.</p>
                                        )}
                                    </div>
                                )}
                                {/* Legend */}
                                <div className="flex items-center gap-4 mt-3 text-[10px] text-slate-500">
                                    <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-emerald-400 inline-block" /> Income</span>
                                    <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-rose-400 inline-block" /> Expense</span>
                                    <span className="flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-amber-400 inline-block" /> Upcoming bill</span>
                                </div>
                            </div>
                        );
                    })()}

                    {/* Cash Flow Stress Test */}
                    {summary.monthlyIncome > 0 && (
                        <div className="glass-card p-5">
                            <div className="flex items-center gap-2 mb-4">
                                <span className="text-base">🧪</span>
                                <h3 className="text-base font-semibold text-white">Cash Flow Stress Test</h3>
                                <span className="text-[10px] text-slate-500 ml-auto">What if your income dropped?</span>
                            </div>
                            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                                {[
                                    { label: '−20% Income', cut: 0.20, icon: '📉' },
                                    { label: '−50% Income', cut: 0.50, icon: '⚠️' },
                                    { label: 'Job Loss',    cut: 1.00, icon: '🚨' },
                                ].map(({ label, cut, icon }) => {
                                    const reducedIncome = summary.monthlyIncome * (1 - cut);
                                    const newNet = reducedIncome - summary.monthlySpending;
                                    const savingsBuffer = nwAssets.filter(a => a.type === 'cash').reduce((s, a) => s + Number(a.value), 0)
                                        + Object.entries(accountBalances).filter(([id]) => { const acc = accounts.find(a => a.id === id); return acc?.accountType !== 'credit'; }).reduce((s, [, v]) => s + Math.max(0, Number(v)), 0);
                                    const runwayMo = newNet < 0 && savingsBuffer > 0 ? Math.floor(savingsBuffer / Math.abs(newNet)) : null;
                                    const color = newNet >= 0 ? 'emerald' : runwayMo !== null && runwayMo >= 3 ? 'amber' : 'rose';
                                    const borderCls = color === 'emerald' ? 'border-emerald-500/20 bg-emerald-500/5' : color === 'amber' ? 'border-amber-500/20 bg-amber-500/5' : 'border-rose-500/20 bg-rose-500/5';
                                    const textCls = color === 'emerald' ? 'text-emerald-400' : color === 'amber' ? 'text-amber-400' : 'text-rose-400';
                                    return (
                                        <div key={label} className={`rounded-xl border p-4 ${borderCls}`}>
                                            <div className="flex items-center gap-2 mb-2">
                                                <span className="text-sm">{icon}</span>
                                                <p className="text-xs font-semibold text-slate-300">{label}</p>
                                            </div>
                                            <p className="text-[10px] text-slate-500 mb-2">Income: {fmt(reducedIncome)}/mo</p>
                                            <p className={`font-mono text-base font-bold ${textCls}`}>{newNet >= 0 ? '+' : ''}{fmt(newNet)}/mo</p>
                                            <p className="text-[10px] text-slate-500 mt-1">
                                                {newNet >= 0
                                                    ? 'Still cash-flow positive ✓'
                                                    : runwayMo !== null
                                                    ? `Savings last ~${runwayMo} month${runwayMo !== 1 ? 's' : ''}`
                                                    : 'Immediate shortfall — no buffer'}
                                            </p>
                                        </div>
                                    );
                                })}
                            </div>
                            <p className="text-[10px] text-slate-600 mt-3">Based on current spending pattern of {fmt(summary.monthlySpending)}/mo. Buffer uses savings account balances.</p>
                        </div>
                    )}
                </div>
            )}

            {/* Goals & Savings */}
            {recoverySubTab === 'goals' && renderSavings()}
        </div>
    );
}
