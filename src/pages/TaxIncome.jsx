import React from 'react';
import { Upload, FileText, Loader2, X, CheckCircle, AlertTriangle, DollarSign, Sparkles, Receipt } from 'lucide-react';
import { calculateCanadianTax } from '../utils/taxCalculator';
import { parsePaystubText, extractPDFText, extractImageText } from '../utils/parsers';
import { fmt } from '../utils/format';

const TaxIncome = React.memo(function TaxIncome({
    summary,
    incomeProfile,
    incomeHoursPerWeek,
    paystubs,
    paystubProcessing,
    showManualPaystub,
    manualPaystub,
    rrspContribution,
    taxChecklist,
    transactions,
    savingsGoals,
    showIncomeModal,
    setIncomeProfile,
    setIncomeHoursPerWeek,
    setPaystubs,
    setPaystubProcessing,
    setShowManualPaystub,
    setManualPaystub,
    setRrspContribution,
    setTaxChecklist,
    setShowIncomeModal,
}) {
    // Compute gross annual from income profile
    let grossAnnual = 0;
    if (incomeProfile.type === 'salary') {
        grossAnnual = parseFloat(incomeProfile.grossAmount) || 0;
    } else if (incomeProfile.type === 'hourly') {
        const rate = parseFloat(incomeProfile.grossAmount) || 0;
        const hrs = Math.min(Math.max(parseFloat(incomeHoursPerWeek) || 40, 1), 80);
        grossAnnual = rate * hrs * 52;
    } else if (incomeProfile.type === 'freelance') {
        const base = parseFloat(incomeProfile.grossAmount) || 0;
        const freq = incomeProfile.payFrequency;
        const mult = freq === 'weekly' ? 52 : freq === 'biweekly' ? 26 : freq === 'semimonthly' ? 24 : 12;
        grossAnnual = base * mult;
    }

    const taxCalc = grossAnnual > 0 ? calculateCanadianTax(grossAnnual, incomeProfile.province) : null;
    const totalDeductionsMonthly = (parseFloat(incomeProfile.rrspMonthly) || 0) + (parseFloat(incomeProfile.pensionMonthly) || 0) + (parseFloat(incomeProfile.benefitsMonthly) || 0) + (parseFloat(incomeProfile.otherMonthly) || 0);
    const totalDeductionsAnnual = totalDeductionsMonthly * 12;
    const netTakeHomeAnnual = taxCalc ? taxCalc.netAnnual - totalDeductionsAnnual : 0;
    const netTakeHomeMonthly = netTakeHomeAnnual / 12;

    const freqDivisor = incomeProfile.payFrequency === 'weekly' ? 52 : incomeProfile.payFrequency === 'biweekly' ? 26 : incomeProfile.payFrequency === 'semimonthly' ? 24 : 12;
    const netTakeHomePerPaycheque = netTakeHomeAnnual / freqDivisor;

    // Detected income from transactions
    const detectedMonthlyIncome = summary.monthlyIncome;

    // Donations, Healthcare, Education from transactions
    const donationTotal = transactions.filter(t => t.category === 'Donations' && t.amount < 0).reduce((s,t) => s + Math.abs(t.amount), 0);
    const healthcareTotal = transactions.filter(t => t.category === 'Healthcare' && t.amount < 0).reduce((s,t) => s + Math.abs(t.amount), 0);
    const educationTotal = transactions.filter(t => t.category === 'Education' && t.amount < 0).reduce((s,t) => s + Math.abs(t.amount), 0);

    const rrspRoom = grossAnnual > 0 ? Math.min(Math.round(grossAnnual * 0.18), 32490) : null;
    const rrspTaxSaving = rrspRoom && taxCalc ? Math.round(rrspRoom * (taxCalc.effectiveRate / 100)) : null;
    const rrsp500Saving = taxCalc ? Math.round(500 * 12 * (taxCalc.effectiveRate / 100)) : null;

    const profileSet = grossAnnual > 0;

    return (
        <div className="space-y-6 animate-fade-in">
            <div className="flex items-center justify-between">
                <div>
                    <h2 className="text-xl font-bold text-white">Tax & Income</h2>
                    <p className="text-xs text-slate-500 mt-0.5">Canadian tax estimates for {new Date().getFullYear()}. Not financial advice.</p>
                </div>
                <button onClick={() => setShowIncomeModal(true)}
                    className="btn-primary px-4 py-2 text-white text-sm flex items-center gap-2">
                    <Receipt size={14} /> {profileSet ? 'Edit Income Profile' : 'Set Up Income Profile'}
                </button>
            </div>

            {/* ── PAYSTUB UPLOAD ── */}
            <div className="glass-card p-5">
                <div className="flex items-center justify-between mb-4">
                    <div>
                        <h3 className="text-sm font-semibold text-white flex items-center gap-2">
                            <FileText size={14} className="text-sky-400" /> Paystub Scanner
                        </h3>
                        <p className="text-[10px] text-slate-500 mt-0.5">Upload up to 3 paystubs (PDF or image) — we extract your gross, net, CPP, EI, and tax deductions automatically</p>
                    </div>
                    {paystubs.length > 0 && (
                        <button onClick={() => setPaystubs([])} className="text-[10px] text-slate-500 hover:text-rose-400 transition-colors">Clear all</button>
                    )}
                </div>

                {/* Drop zone */}
                {paystubs.length < 3 && (
                    <label className={`flex flex-col items-center justify-center gap-2 p-6 rounded-xl border-2 border-dashed cursor-pointer transition-all mb-4 ${paystubProcessing ? 'border-sky-500/40 bg-sky-500/5' : 'border-white/10 hover:border-sky-500/40 hover:bg-sky-500/5'}`}>
                        <input type="file" accept=".pdf,.png,.jpg,.jpeg,.webp" multiple className="hidden"
                            onChange={async (e) => {
                                const files = Array.from(e.target.files || []).slice(0, 3 - paystubs.length);
                                if (!files.length) return;
                                setPaystubProcessing(true);
                                const results = [];
                                for (const file of files) {
                                    try {
                                        let text = '';
                                        let ocrUsed = false;
                                        if (file.type === 'application/pdf') {
                                            text = await extractPDFText(file);
                                            ocrUsed = text.replace(/\s/g, '').length < 150;
                                        } else {
                                            text = await extractImageText(file);
                                            ocrUsed = true;
                                        }
                                        const parsed = parsePaystubText(text);
                                        results.push({ filename: file.name, ...parsed, rawLength: text.replace(/\s/g,'').length, rawPreview: text.slice(0, 600), ocrUsed });
                                    } catch(err) {
                                        results.push({ filename: file.name, grossPay: 0, netPay: 0, error: String(err), rawLength: 0, rawPreview: '' });
                                    }
                                }
                                setPaystubs(prev => [...prev, ...results].slice(0, 3));
                                setPaystubProcessing(false);
                                e.target.value = '';
                            }}
                        />
                        {paystubProcessing ? (
                            <>
                                <Loader2 size={20} className="text-sky-400 animate-spin" />
                                <span className="text-xs text-sky-400 font-medium">Scanning paystub… (may take 15–30s for OCR)</span>
                            </>
                        ) : (
                            <>
                                <Upload size={20} className="text-slate-500" />
                                <span className="text-xs text-slate-400">Drop paystubs here or click to browse</span>
                                <span className="text-[10px] text-slate-600">PDF, PNG, JPG · {3 - paystubs.length} slot{3 - paystubs.length !== 1 ? 's' : ''} remaining</span>
                            </>
                        )}
                    </label>
                )}

                {/* Parsed paystub cards */}
                {paystubs.length > 0 && (() => {
                    // Average numbers across all stubs for stability
                    const avg = (key) => paystubs.reduce((s, p) => s + (Number(p[key]) || 0), 0) / paystubs.length;
                    const avgGross    = avg('grossPay');
                    const avgNet      = avg('netPay');
                    const avgFedTax   = avg('federalTax');
                    const avgProvTax  = avg('provincialTax');
                    const avgCpp      = avg('cpp');
                    const avgEi       = avg('ei');
                    const avgRrsp     = avg('rrsp');
                    const avgBenefits = avg('benefits');
                    // Latest YTD from the most recent stub
                    const latest = paystubs[paystubs.length - 1];
                    const ytdCpp  = Number(latest.ytdCpp) || 0;
                    const ytdEi   = Number(latest.ytdEi) || 0;
                    // 2025 employee annual maximums (CPP base $4,034.10 + CPP2 $396)
                    const CPP_MAX = 4430.10;
                    const EI_MAX  = 1077.48;
                    // Detect pay frequency from stubs or fallback
                    const detectedFreq = paystubs.find(p => p.payFrequency)?.payFrequency || 'biweekly';
                    const freqLabel = detectedFreq === 'weekly' ? 'weekly' : detectedFreq === 'biweekly' ? 'bi-weekly' : detectedFreq === 'semimonthly' ? 'semi-monthly' : 'monthly';
                    const freqDiv = detectedFreq === 'weekly' ? 52 : detectedFreq === 'biweekly' ? 26 : detectedFreq === 'semimonthly' ? 24 : 12;
                    const annualGross = avgGross * freqDiv;

                    return (
                        <div className="space-y-4">
                            {/* Individual stub files */}
                            <div className="flex flex-wrap gap-2">
                                {paystubs.map((p, i) => (
                                    <div key={i} className={`flex items-center gap-2 px-3 py-1.5 rounded-lg border text-[11px] ${p.manual ? 'bg-sky-500/8 border-sky-500/25' : p.grossPay > 0 ? 'bg-emerald-500/8 border-emerald-500/20' : 'bg-white/[0.04] border-white/8'}`}>
                                        <FileText size={11} className={p.manual ? 'text-sky-400' : p.grossPay > 0 ? 'text-emerald-400' : 'text-slate-500'} />
                                        <span className="text-slate-300 truncate max-w-[140px]">{p.filename}</span>
                                        {p.manual && <span className="text-[9px] px-1.5 py-0.5 rounded-full bg-sky-500/20 text-sky-400">manual</span>}
                                        {p.grossPay > 0 && !p.manual && <span className="text-[9px] px-1.5 py-0.5 rounded-full bg-emerald-500/20 text-emerald-400">✓ parsed</span>}
                                        {p.employerName && <span className="text-slate-500 truncate max-w-[100px]">· {p.employerName}</span>}
                                        {p.payDate && <span className="text-slate-600">· {p.payDate}</span>}
                                        {p.ocrUsed && !p.manual && p.grossPay > 0 && <span className="text-[9px] text-slate-600">OCR</span>}
                                        <button onClick={() => setPaystubs(prev => prev.filter((_, j) => j !== i))}
                                            className="text-slate-600 hover:text-rose-400 ml-1 transition-colors"><X size={10} /></button>
                                    </div>
                                ))}
                            </div>

                            {/* Parse failure — show debug + manual entry */}
                            {avgGross === 0 && avgNet === 0 && (
                                <div className="space-y-3">
                                    <div className="p-3 bg-amber-500/8 border border-amber-500/25 rounded-xl">
                                        <div className="flex items-center justify-between mb-2">
                                            <p className="text-xs text-amber-300 font-semibold">⚠ Auto-extraction returned no data</p>
                                            <button onClick={() => setShowManualPaystub(v => !v)}
                                                className="text-xs px-3 py-1 rounded-lg bg-sky-500/15 border border-sky-500/30 text-sky-300 hover:text-white transition-colors">
                                                {showManualPaystub ? 'Hide' : '✏️ Enter manually'}
                                            </button>
                                        </div>
                                        {paystubs.some(p => p.rawLength === 0) && (
                                            <p className="text-[11px] text-slate-400 mb-2">Your PDFs appear to be image-scanned — no selectable text was found. OCR is running but may need a cleaner source.</p>
                                        )}
                                        {paystubs.some(p => p.rawPreview) && (
                                            <details className="mt-1">
                                                <summary className="text-[10px] text-slate-500 cursor-pointer hover:text-slate-300">Show extracted text ({paystubs[0]?.rawLength || 0} chars)</summary>
                                                <pre className="text-[9px] text-slate-500 mt-1 overflow-auto max-h-32 whitespace-pre-wrap">{paystubs[0]?.rawPreview || '(empty)'}</pre>
                                            </details>
                                        )}
                                    </div>
                                    {/* Manual entry form */}
                                    {showManualPaystub && (
                                        <div className="p-4 bg-white/[0.03] border border-sky-500/20 rounded-xl space-y-3">
                                            <p className="text-xs font-semibold text-sky-300">Enter values from your paystub</p>
                                            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                                                {[
                                                    { key: 'grossPay', label: 'Gross / Cheque' },
                                                    { key: 'netPay', label: 'Net / Cheque' },
                                                    { key: 'federalTax', label: 'Federal Tax' },
                                                    { key: 'provincialTax', label: 'Provincial Tax' },
                                                    { key: 'cpp', label: 'CPP' },
                                                    { key: 'ei', label: 'EI Premium' },
                                                    { key: 'rrsp', label: 'RRSP (optional)' },
                                                ].map(f => (
                                                    <div key={f.key}>
                                                        <p className="text-[10px] text-slate-500 mb-1">{f.label}</p>
                                                        <input type="number" min="0" placeholder="0.00"
                                                            value={manualPaystub[f.key] || ''}
                                                            onChange={e => setManualPaystub(prev => ({ ...prev, [f.key]: e.target.value }))}
                                                            className="w-full bg-white/5 border border-white/10 rounded-lg px-2 py-1.5 text-xs font-mono text-white focus:outline-none focus:border-sky-500/50" />
                                                    </div>
                                                ))}
                                                <div>
                                                    <p className="text-[10px] text-slate-500 mb-1">Pay Frequency</p>
                                                    <select value={manualPaystub.payFrequency}
                                                        onChange={e => setManualPaystub(prev => ({ ...prev, payFrequency: e.target.value }))}
                                                        className="w-full bg-surface border border-white/10 rounded-lg px-2 py-1.5 text-xs text-slate-300">
                                                        <option value="weekly">Weekly</option>
                                                        <option value="biweekly">Bi-weekly</option>
                                                        <option value="semimonthly">Semi-monthly</option>
                                                        <option value="monthly">Monthly</option>
                                                    </select>
                                                </div>
                                            </div>
                                            <button onClick={() => {
                                                const m = manualPaystub;
                                                const entry = {
                                                    filename: 'Manual Entry',
                                                    grossPay: parseFloat(m.grossPay) || 0,
                                                    netPay: parseFloat(m.netPay) || 0,
                                                    federalTax: parseFloat(m.federalTax) || 0,
                                                    provincialTax: parseFloat(m.provincialTax) || 0,
                                                    cpp: parseFloat(m.cpp) || 0,
                                                    ei: parseFloat(m.ei) || 0,
                                                    rrsp: parseFloat(m.rrsp) || 0,
                                                    benefits: 0,
                                                    payFrequency: m.payFrequency,
                                                    rawLength: 0, rawPreview: '', manual: true,
                                                };
                                                setPaystubs(prev => prev.some(p => p.manual) ? prev.map(p => p.manual ? entry : p) : [...prev.filter(p => p.rawLength > 0 || p.grossPay > 0), entry].slice(0, 3));
                                                setShowManualPaystub(false);
                                                setManualPaystub({ grossPay: '', netPay: '', federalTax: '', provincialTax: '', cpp: '', ei: '', rrsp: '', payFrequency: 'biweekly' });
                                            }} className="btn-primary text-white text-xs px-4 py-2">Save Manual Entry</button>
                                        </div>
                                    )}
                                </div>
                            )}

                            {/* Extracted numbers — averaged */}
                            {avgGross > 0 && (
                            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                                {[
                                    { label: 'Gross / Cheque', value: avgGross, color: 'text-white' },
                                    { label: 'Net / Cheque', value: avgNet, color: 'text-emerald-400' },
                                    { label: 'Est. Gross / Year', value: annualGross, color: 'text-sky-400' },
                                    { label: 'Est. Net / Year', value: avgNet * freqDiv, color: 'text-emerald-300' },
                                ].map(s => (
                                    <div key={s.label} className="p-3 bg-white/[0.03] rounded-xl border border-white/5">
                                        <p className="text-[10px] text-slate-500 mb-1">{s.label}</p>
                                        <p className={`text-base font-bold font-mono ${s.color}`}>{fmt(s.value)}</p>
                                        {paystubs.length > 1 && <p className="text-[9px] text-slate-600 mt-0.5">avg of {paystubs.length} stubs</p>}
                                    </div>
                                ))}
                            </div>
                            )}

                            {/* Deduction breakdown */}
                            {avgGross > 0 && <div className="p-4 bg-white/[0.02] rounded-xl border border-white/5 space-y-1.5">
                                <p className="text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-2">Per-Cheque Deductions ({freqLabel})</p>
                                {[
                                    { label: 'Federal Tax', val: avgFedTax, color: 'text-rose-400' },
                                    { label: 'Provincial Tax', val: avgProvTax, color: 'text-rose-400' },
                                    { label: 'CPP', val: avgCpp, color: 'text-amber-400' },
                                    { label: 'EI Premium', val: avgEi, color: 'text-amber-400' },
                                    avgRrsp > 0 && { label: 'RRSP', val: avgRrsp, color: 'text-sky-400' },
                                    avgBenefits > 0 && { label: 'Benefits', val: avgBenefits, color: 'text-violet-400' },
                                ].filter(Boolean).map((row, i) => (
                                    <div key={i} className="flex justify-between items-center text-xs">
                                        <span className="text-slate-400">{row.label}</span>
                                        <span className={`font-mono font-semibold ${row.color}`}>{row.val > 0 ? `−${fmt(row.val)}` : '—'}</span>
                                    </div>
                                ))}
                                <div className="border-t border-white/8 pt-2 mt-1 flex justify-between text-xs font-semibold">
                                    <span className="text-white">Take-Home</span>
                                    <span className="font-mono text-emerald-400">{fmt(avgNet)}</span>
                                </div>
                            </div>}

                            {/* YTD CPP / EI progress */}
                            {(ytdCpp > 0 || ytdEi > 0) && (
                                <div className="grid grid-cols-2 gap-3">
                                    {[
                                        { label: 'CPP Year-to-Date', ytd: ytdCpp, max: CPP_MAX, color: '#f59e0b' },
                                        { label: 'EI Year-to-Date', ytd: ytdEi, max: EI_MAX, color: '#38BFFF' },
                                    ].map(bar => {
                                        const pct = Math.min(100, (bar.ytd / bar.max) * 100);
                                        const remaining = Math.max(0, bar.max - bar.ytd);
                                        return (
                                            <div key={bar.label} className="p-3 bg-white/[0.02] rounded-xl border border-white/5">
                                                <p className="text-[10px] text-slate-500 mb-2">{bar.label}</p>
                                                <div className="flex items-center justify-between text-xs mb-1.5">
                                                    <span className="font-mono font-bold" style={{ color: bar.color }}>{fmt(bar.ytd)}</span>
                                                    <span className="text-slate-600">/ {fmt(bar.max)}</span>
                                                </div>
                                                <div className="h-1.5 bg-slate-700/50 rounded-full overflow-hidden">
                                                    <div className="h-full rounded-full transition-all" style={{ width: `${pct}%`, background: bar.color }} />
                                                </div>
                                                <p className="text-[10px] text-slate-600 mt-1">
                                                    {pct >= 100 ? '✓ Max reached — take-home increases' : `${fmt(remaining)} until annual max`}
                                                </p>
                                            </div>
                                        );
                                    })}
                                </div>
                            )}

                            {/* Apply to profile button */}
                            <button
                                onClick={() => {
                                    const freqDiv2 = detectedFreq === 'weekly' ? 52 : detectedFreq === 'biweekly' ? 26 : detectedFreq === 'semimonthly' ? 24 : 12;
                                    setIncomeProfile(prev => ({
                                        ...prev,
                                        type: 'salary',
                                        grossAmount: String(Math.round(avgGross * freqDiv2)),
                                        payFrequency: detectedFreq,
                                        rrspMonthly: avgRrsp > 0 ? String(Math.round(avgRrsp * freqDiv2 / 12)) : prev.rrspMonthly,
                                        benefitsMonthly: avgBenefits > 0 ? String(Math.round(avgBenefits * freqDiv2 / 12)) : prev.benefitsMonthly,
                                    }));
                                }}
                                className="w-full py-2.5 rounded-xl text-sm font-semibold text-black transition-all flex items-center justify-center gap-2"
                                style={{ background: 'linear-gradient(135deg, #10F0A0, #38BFFF)' }}>
                                <CheckCircle size={14} /> Apply to Income Profile
                            </button>
                            <p className="text-[10px] text-slate-600 text-center -mt-2">Updates your gross salary, pay frequency, and deductions in the profile</p>
                        </div>
                    );
                })()}
            </div>

            {/* Section A: Income Snapshot */}
            <div className="glass-card p-6">
                <h3 className="text-sm font-semibold text-white mb-4 flex items-center gap-2"><DollarSign size={14} className="text-emerald-400" /> Income Snapshot</h3>
                {profileSet && taxCalc ? (
                    <div className="space-y-4">
                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                            {[
                                { label: 'Gross / Year', value: fmt(taxCalc.grossAnnual), color: 'text-white' },
                                { label: 'Total Tax', value: fmt(taxCalc.totalTax), color: 'text-rose-400' },
                                { label: 'Net Take-Home / Year', value: fmt(netTakeHomeAnnual), color: 'text-emerald-400' },
                                { label: 'Effective Rate', value: taxCalc.effectiveRate + '%', color: 'text-amber-400' },
                            ].map(s => (
                                <div key={s.label} className="p-3 bg-white/[0.03] rounded-xl border border-white/5">
                                    <p className="text-[10px] text-slate-500 uppercase tracking-wider mb-1">{s.label}</p>
                                    <p className={`text-lg font-bold font-mono ${s.color}`}>{s.value}</p>
                                </div>
                            ))}
                        </div>
                        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-xs text-slate-400">
                            <div className="p-3 bg-white/[0.02] rounded-xl">
                                <p className="text-slate-500 mb-1">Federal Tax</p>
                                <p className="font-mono text-slate-200">{fmt(taxCalc.federal)}</p>
                            </div>
                            <div className="p-3 bg-white/[0.02] rounded-xl">
                                <p className="text-slate-500 mb-1">Provincial Tax ({incomeProfile.province})</p>
                                <p className="font-mono text-slate-200">{fmt(taxCalc.provincial)}</p>
                            </div>
                            <div className="p-3 bg-white/[0.02] rounded-xl">
                                <p className="text-slate-500 mb-1">CPP + EI</p>
                                <p className="font-mono text-slate-200">{fmt(taxCalc.cpp + taxCalc.ei)}</p>
                            </div>
                        </div>
                    </div>
                ) : (
                    <div className="text-center py-8 space-y-3">
                        <div className="w-12 h-12 rounded-xl bg-emerald-500/10 flex items-center justify-center mx-auto">
                            <Receipt size={20} className="text-emerald-400" />
                        </div>
                        <p className="text-slate-400 text-sm">Set up your income profile to see tax breakdown, take-home pay, and RRSP/TFSA recommendations.</p>
                        <button onClick={() => setShowIncomeModal(true)} className="btn-primary px-5 py-2 text-white text-sm">Set Up Income Profile</button>
                    </div>
                )}

                {/* Income Comparison */}
                {detectedMonthlyIncome > 0 && (
                    <div className="mt-4 p-3 bg-white/[0.02] rounded-xl border border-white/5">
                        <p className="text-xs text-slate-400 mb-2">Income Comparison</p>
                        <div className="flex items-center justify-between text-sm">
                            <span className="text-slate-400">Expected monthly take-home</span>
                            <span className="font-mono text-emerald-400">{profileSet ? fmt(netTakeHomeMonthly) : 'Not set'}</span>
                        </div>
                        <div className="flex items-center justify-between text-sm mt-1">
                            <span className="text-slate-400">Detected from transactions</span>
                            <span className="font-mono text-sky-400">{fmt(detectedMonthlyIncome)}</span>
                        </div>
                        {profileSet && Math.abs(netTakeHomeMonthly - detectedMonthlyIncome) > netTakeHomeMonthly * 0.25 && (
                            <p className="text-xs text-amber-400 mt-2 flex items-center gap-1"><AlertTriangle size={11} /> Large gap detected — consider updating your income profile or checking for missing income transactions.</p>
                        )}
                    </div>
                )}
            </div>

            {/* Paycheque Breakdown */}
            {profileSet && taxCalc && (
                <div className="glass-card p-5" style={{ borderTop: '1px solid rgba(56,191,255,0.18)' }}>
                    <h3 className="text-sm font-semibold text-white mb-4 flex items-center gap-2">
                        <span>💵</span> Per-Paycheque Breakdown
                        <span className="ml-auto text-[10px] text-slate-500 font-normal">
                            {incomeProfile.payFrequency === 'weekly' ? 'Weekly' : incomeProfile.payFrequency === 'biweekly' ? 'Bi-weekly' : incomeProfile.payFrequency === 'semimonthly' ? 'Semi-monthly' : 'Monthly'}
                        </span>
                    </h3>
                    {(() => {
                        const gross = taxCalc.grossAnnual / freqDivisor;
                        const fed = taxCalc.federal / freqDivisor;
                        const prov = taxCalc.provincial / freqDivisor;
                        const cpp = taxCalc.cpp / freqDivisor;
                        const ei = taxCalc.ei / freqDivisor;
                        const rrsp = (parseFloat(incomeProfile.rrspMonthly) || 0) / (freqDivisor / 12);
                        const pension = (parseFloat(incomeProfile.pensionMonthly) || 0) / (freqDivisor / 12);
                        const benefits = (parseFloat(incomeProfile.benefitsMonthly) || 0) / (freqDivisor / 12);
                        const other = (parseFloat(incomeProfile.otherMonthly) || 0) / (freqDivisor / 12);
                        const net = gross - fed - prov - cpp - ei - rrsp - pension - benefits - other;
                        const rows = [
                            { label: 'Gross Pay', val: gross, color: 'text-white', isGross: true },
                            { label: 'Federal Tax', val: -fed, color: 'text-rose-400' },
                            { label: `Provincial (${incomeProfile.province})`, val: -prov, color: 'text-rose-400' },
                            { label: 'CPP', val: -cpp, color: 'text-amber-400' },
                            { label: 'EI', val: -ei, color: 'text-amber-400' },
                            rrsp > 0 && { label: 'RRSP', val: -rrsp, color: 'text-sky-400' },
                            pension > 0 && { label: 'Pension', val: -pension, color: 'text-sky-400' },
                            benefits > 0 && { label: 'Benefits', val: -benefits, color: 'text-violet-400' },
                            other > 0 && { label: 'Other Deductions', val: -other, color: 'text-slate-400' },
                        ].filter(Boolean);
                        const totalDeductions = fed + prov + cpp + ei + rrsp + pension + benefits + other;
                        return (
                            <div className="space-y-1.5">
                                {rows.map((row, i) => (
                                    <div key={i} className="flex items-center justify-between text-sm">
                                        <span className={`text-slate-400 ${row.isGross ? 'font-medium text-slate-200' : ''}`}>{row.label}</span>
                                        <span className={`font-mono font-medium ${row.color}`}>{row.val >= 0 ? '' : '−'}{fmt(Math.abs(row.val))}</span>
                                    </div>
                                ))}
                                <div className="border-t border-white/10 pt-2 mt-2 flex items-center justify-between">
                                    <span className="text-sm font-semibold text-white">Take-Home Pay</span>
                                    <span className="font-mono font-bold text-emerald-400 text-base">{fmt(net)}</span>
                                </div>
                                <div className="flex items-center justify-between text-[11px] text-slate-500">
                                    <span>Total deducted per cheque</span>
                                    <span className="font-mono">{fmt(totalDeductions)} ({((totalDeductions / gross) * 100).toFixed(1)}% of gross)</span>
                                </div>
                                {/* Gross → Net waterfall bar */}
                                <div className="mt-4">
                                    <p className="text-[10px] text-slate-500 uppercase tracking-wider mb-2">Gross → Take-Home Breakdown</p>
                                    <div className="flex h-6 rounded-lg overflow-hidden gap-px">
                                        {[
                                            { label: 'Tax', val: fed + prov, color: '#ef4444' },
                                            { label: 'CPP+EI', val: cpp + ei, color: '#f59e0b' },
                                            { label: 'Deductions', val: rrsp + pension + benefits + other, color: '#8b5cf6' },
                                            { label: 'Take-Home', val: net, color: '#0ecb81' },
                                        ].filter(s => s.val > 0).map((s, i) => (
                                            <div key={i} title={`${s.label}: ${fmt(s.val)}`}
                                                className="relative group transition-all hover:brightness-110"
                                                style={{ width: `${(s.val / gross) * 100}%`, background: s.color, minWidth: 2 }}>
                                                <span className="hidden group-hover:flex absolute inset-0 items-center justify-center text-[9px] font-bold text-white/90 pointer-events-none">{s.label}</span>
                                            </div>
                                        ))}
                                    </div>
                                    <div className="flex flex-wrap gap-x-4 gap-y-0.5 mt-2">
                                        {[
                                            { label: 'Tax', val: fed + prov, color: '#ef4444' },
                                            { label: 'CPP + EI', val: cpp + ei, color: '#f59e0b' },
                                            rrsp + pension + benefits + other > 0 && { label: 'Deductions', val: rrsp + pension + benefits + other, color: '#8b5cf6' },
                                            { label: 'Take-Home', val: net, color: '#0ecb81' },
                                        ].filter(Boolean).map((s, i) => (
                                            <span key={i} className="text-[10px] flex items-center gap-1">
                                                <span className="w-2 h-2 rounded-sm inline-block shrink-0" style={{ background: s.color }} />
                                                <span className="text-slate-500">{s.label}</span>
                                                <span className="font-mono text-slate-400">{fmt(s.val)}</span>
                                            </span>
                                        ))}
                                    </div>
                                </div>
                            </div>
                        );
                    })()}
                </div>
            )}

            {/* Section B: RRSP & TFSA */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="glass-card p-5">
                    <h3 className="text-sm font-semibold text-white mb-3 flex items-center gap-2">🏦 RRSP Calculator</h3>
                    {rrspRoom ? (
                        <div className="space-y-3">
                            <div className="space-y-1.5 text-sm">
                                <div className="flex justify-between"><span className="text-slate-400">Est. contribution room</span><span className="font-mono text-white">{fmt(rrspRoom)}</span></div>
                                <div className="flex justify-between"><span className="text-slate-400">Tax savings if fully used</span><span className="font-mono text-emerald-400">{fmt(rrspTaxSaving)}</span></div>
                            </div>
                            <div className="border-t border-white/8 pt-3">
                                <p className="text-[10px] text-slate-400 uppercase tracking-wider mb-2">How much do you want to contribute annually?</p>
                                <div className="relative mb-2">
                                    <span className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 text-sm">$</span>
                                    <input type="number" min="0" placeholder={Math.min(rrspRoom, 6000)}
                                        value={rrspContribution}
                                        onChange={e => setRrspContribution(e.target.value)}
                                        className="w-full bg-surface-light border border-white/10 rounded-xl pl-7 pr-3 py-2 text-sm text-white placeholder:text-slate-500 font-mono focus:outline-none focus:border-emerald-500/50" />
                                </div>
                                {(() => {
                                    const contrib = parseFloat(rrspContribution) || 0;
                                    if (contrib <= 0) return <p className="text-[10px] text-slate-500">Enter an amount to see your estimated tax savings.</p>;
                                    const capped = Math.min(contrib, rrspRoom);
                                    const marginalRate = taxCalc ? (taxCalc.totalTax / taxCalc.grossAnnual) : 0.26;
                                    const saving = Math.round(capped * marginalRate);
                                    const monthly = Math.round(capped / 12);
                                    const overRoom = contrib > rrspRoom;
                                    return (
                                        <div className="space-y-1.5 text-sm">
                                            {overRoom && <p className="text-[10px] text-amber-400">⚠ Capped at contribution room of {fmt(rrspRoom)}</p>}
                                            <div className="flex justify-between"><span className="text-slate-400">Monthly contribution</span><span className="font-mono text-white">{fmt(monthly)}/mo</span></div>
                                            <div className="flex justify-between"><span className="text-slate-400">Est. tax refund</span><span className="font-mono text-emerald-400 font-bold">{fmt(saving)}</span></div>
                                            <div className="flex justify-between"><span className="text-slate-400">Net cost after refund</span><span className="font-mono text-sky-400">{fmt(capped - saving)}</span></div>
                                        </div>
                                    );
                                })()}
                            </div>
                            <p className="text-[10px] text-slate-500">18% of gross income, max $32,490 (2025). Check CRA My Account for exact room.</p>
                        </div>
                    ) : (
                        <p className="text-xs text-slate-500">Set up your income profile to see RRSP estimates.</p>
                    )}
                </div>
                <div className="glass-card p-5">
                    <h3 className="text-sm font-semibold text-white mb-3 flex items-center gap-2">💰 TFSA</h3>
                    <div className="space-y-2 text-sm">
                        <div className="flex justify-between"><span className="text-slate-400">2025 annual limit</span><span className="font-mono text-white">{fmt(7000)}</span></div>
                        <div className="flex justify-between"><span className="text-slate-400">Monthly contribution</span><span className="font-mono text-slate-300">{fmt(7000/12)}</span></div>
                        <p className="text-[10px] text-slate-500 pt-1">Growth and withdrawals are tax-free. Ideal for emergency fund (keep in HISA/cash TFSA) or long-term investing.</p>
                    </div>
                </div>
            </div>

            {/* Section B2: Freelancer / Hourly Quarterly Tax Estimator */}
            {(incomeProfile.type === 'freelance' || incomeProfile.type === 'hourly') && profileSet && taxCalc && (
                <div className="glass-card p-5">
                    <h3 className="text-sm font-semibold text-white mb-3 flex items-center gap-2">🗓️ Quarterly Tax Installments</h3>
                    <p className="text-xs text-slate-500 mb-4">As a {incomeProfile.type === 'freelance' ? 'freelancer' : 'hourly worker'} without employer withholdings, CRA may require quarterly installments. Here are your estimated amounts:</p>
                    {(() => {
                        const annualTax = taxCalc.totalTax;
                        const quarterly = Math.ceil(annualTax / 4);
                        const monthly = Math.ceil(annualTax / 12);
                        const dates = ['Mar 15', 'Jun 15', 'Sep 15', 'Dec 15'];
                        const today = new Date();
                        return (
                            <div className="space-y-3">
                                <div className="grid grid-cols-3 gap-3 mb-3">
                                    {[
                                        { label: 'Annual Tax', val: annualTax, color: 'text-rose-400' },
                                        { label: 'Per Quarter', val: quarterly, color: 'text-amber-400' },
                                        { label: 'Per Month (set aside)', val: monthly, color: 'text-sky-400' },
                                    ].map(s => (
                                        <div key={s.label} className="p-3 bg-white/[0.03] rounded-xl border border-white/5 text-center">
                                            <p className="text-[10px] text-slate-500 mb-1">{s.label}</p>
                                            <p className={`font-mono text-base font-bold ${s.color}`}>{fmt(s.val)}</p>
                                        </div>
                                    ))}
                                </div>
                                <div className="grid grid-cols-4 gap-2">
                                    {dates.map((date, i) => {
                                        const dueYear = today.getMonth() >= 2 && i === 0 ? today.getFullYear() + 1 : today.getFullYear();
                                        const isPast = new Date(`${dueYear} ${date}`) < today;
                                        return (
                                            <div key={date} className={`p-3 rounded-xl border text-center ${isPast ? 'bg-white/[0.02] border-white/5 opacity-50' : 'bg-amber-500/8 border-amber-500/20'}`}>
                                                <p className="text-[10px] text-slate-400 mb-1">{date}</p>
                                                <p className={`font-mono text-sm font-semibold ${isPast ? 'text-slate-500' : 'text-amber-300'}`}>{fmt(quarterly)}</p>
                                                {isPast && <p className="text-[9px] text-slate-600">past</p>}
                                            </div>
                                        );
                                    })}
                                </div>
                                <div className="p-3 bg-sky-500/8 border border-sky-500/20 rounded-xl">
                                    <p className="text-xs text-sky-300">💡 Set aside {fmt(monthly)}/mo in a separate account. If total tax owing is under $3,000, you may not need installments — confirm with CRA.</p>
                                </div>
                            </div>
                        );
                    })()}
                </div>
            )}

            {/* Section C: Tax-Deductible Expenses */}
            {(donationTotal > 0 || healthcareTotal > 0 || educationTotal > 0) && (
                <div className="glass-card p-5">
                    <h3 className="text-sm font-semibold text-white mb-4">Tax-Deductible Expenses Found in Transactions</h3>
                    <div className="space-y-2">
                        {donationTotal > 0 && (
                            <div className="flex items-start gap-4 py-2 border-b border-white/5">
                                <span className="text-slate-400 text-xs w-28 shrink-0">Donations</span>
                                <span className="font-mono text-sm text-emerald-400 w-24 shrink-0">{fmt(donationTotal)}</span>
                                <span className="text-xs text-slate-500">Charitable donations → Estimated credit: ~{fmt(donationTotal * 0.15)}–{fmt(donationTotal * 0.29)} at 15–29% federal rate</span>
                            </div>
                        )}
                        {healthcareTotal > 0 && (
                            <div className="flex items-start gap-4 py-2 border-b border-white/5">
                                <span className="text-slate-400 text-xs w-28 shrink-0">Healthcare</span>
                                <span className="font-mono text-sm text-emerald-400 w-24 shrink-0">{fmt(healthcareTotal)}</span>
                                <span className="text-xs text-slate-500">Medical expenses → May qualify if exceeds 3% of net income ({taxCalc ? fmt(taxCalc.netAnnual * 0.03) : '$2,635 threshold'})</span>
                            </div>
                        )}
                        {educationTotal > 0 && (
                            <div className="flex items-start gap-4 py-2">
                                <span className="text-slate-400 text-xs w-28 shrink-0">Education</span>
                                <span className="font-mono text-sm text-emerald-400 w-24 shrink-0">{fmt(educationTotal)}</span>
                                <span className="text-xs text-slate-500">Education / professional development → May be partially deductible if work-related (T2200 required)</span>
                            </div>
                        )}
                    </div>
                </div>
            )}

            {/* Section D: Personalized Tax Tips */}
            <div className="glass-card p-5">
                <h3 className="text-sm font-semibold text-white mb-4 flex items-center gap-2"><Sparkles size={14} className="text-emerald-400" /> Personalized Tax Tips</h3>
                <div className="space-y-3">
                    {[
                        profileSet && taxCalc && rrspRoom && !(incomeProfile.rrspMonthly && parseFloat(incomeProfile.rrspMonthly) * 12 >= rrspRoom * 0.5)
                            ? { icon: '🏦', tip: `Contributing to your RRSP could save you ~${fmt(rrsp500Saving || 0)}/year in taxes. RRSP contributions reduce your taxable income directly.` }
                            : null,
                        summary.monthlyNet < 100 || (savingsGoals || []).length === 0
                            ? { icon: '💰', tip: 'Use your TFSA for emergency savings. Contributions are tax-free, withdrawals are penalty-free, and the $7,000/yr room accumulates if unused.' }
                            : null,
                        summary.monthlyNet < 0
                            ? { icon: '💡', tip: 'If your income is below $49,166, you may qualify for the GST/HST credit — check eligibility on CRA My Account when you file.' }
                            : null,
                        grossAnnual > 80000
                            ? { icon: '👫', tip: 'High income earner? A spousal RRSP lets you contribute to your spouse\'s RRSP, splitting income in retirement and reducing combined taxes.' }
                            : null,
                        donationTotal > 200
                            ? { icon: '🎗️', tip: `You donated ${fmt(donationTotal)}. Combine donations with your spouse and carry forward smaller amounts — the credit rate jumps from 15% to 29% on amounts over $200.` }
                            : null,
                        { icon: '📅', tip: 'File by April 30 — late filing penalties start at 5% of the balance owing plus 1%/month, up to 12 months. Even if you can\'t pay, file on time.' },
                    ].filter(Boolean).map((t, i) => (
                        <div key={i} className="flex items-start gap-3 p-3 bg-white/[0.02] rounded-xl">
                            <span className="text-lg shrink-0">{t.icon}</span>
                            <p className="text-xs text-slate-300 leading-relaxed">{t.tip}</p>
                        </div>
                    ))}
                </div>
            </div>

            {/* Section E: Tax Year Prep Checklist */}
            <div className="glass-card p-5">
                <div className="flex items-center justify-between mb-4">
                    <h3 className="text-sm font-semibold text-white flex items-center gap-2"><CheckCircle size={14} className="text-emerald-400" /> Tax Year Prep Checklist</h3>
                    {taxChecklist.size > 0 && (
                        <span className="text-[10px] text-emerald-400 font-medium">{taxChecklist.size} of 7 ready</span>
                    )}
                </div>
                <div className="space-y-1">
                    {[
                        { id: 'tc_t4',     label: 'T4 from employer', desc: 'Employment income & deductions' },
                        { id: 'tc_t5',     label: 'T5 for investment income', desc: 'Interest, dividends from bank/broker' },
                        { id: 'tc_rrsp',   label: 'RRSP contribution receipts', desc: 'From your bank or investment firm' },
                        { id: 'tc_med',    label: 'Medical receipts > $2,834', desc: '3% of net income threshold for 2025' },
                        { id: 'tc_don',    label: 'Charitable donation receipts', desc: 'Official receipts from registered charities' },
                        { id: 'tc_office', label: 'Home office expenses (T2200 from employer)', desc: 'If you worked from home' },
                        { id: 'tc_move',   label: 'Moving expense receipts (if moved for work)', desc: 'Eligible if you moved 40+ km closer to work' },
                    ].map(item => {
                        const checked = taxChecklist.has(item.id);
                        return (
                            <label key={item.id} className={`flex items-start gap-3 py-2.5 px-3 rounded-xl cursor-pointer transition-all border ${checked ? 'bg-emerald-500/8 border-emerald-500/15' : 'border-transparent hover:bg-white/[0.03]'}`}>
                                <input type="checkbox" checked={checked}
                                    onChange={() => setTaxChecklist(prev => {
                                        const next = new Set(prev);
                                        checked ? next.delete(item.id) : next.add(item.id);
                                        return next;
                                    })}
                                    className="mt-0.5 shrink-0 w-4 h-4 rounded accent-emerald-500 cursor-pointer" />
                                <div>
                                    <p className={`text-sm font-medium ${checked ? 'text-slate-400 line-through' : 'text-slate-200'}`}>{item.label}</p>
                                    <p className="text-[10px] text-slate-500">{item.desc}</p>
                                </div>
                            </label>
                        );
                    })}
                </div>
            </div>
        </div>
    );
});

export default TaxIncome;
