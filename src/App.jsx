import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import Papa from 'papaparse';
import {
    Upload, Plus, Trash2, DollarSign, TrendingUp, TrendingDown, PiggyBank,
    CreditCard, MessageCircle, BarChart3, ArrowUpRight, ArrowDownRight,
    FileText, Target, Sparkles, Send, ChevronRight, AlertTriangle, CheckCircle,
    Wallet, Home, Car, Zap, ShoppingBag, Utensils, Heart, Tv, Bus, Repeat,
    HelpCircle, X, Calendar, Loader2, Bot, User, Info,
    Shield, GraduationCap, Plane, HandHeart, Receipt, Search, ChevronLeft,
    Filter, Hash, Stethoscope, Building2, Wrench, Banknote, Sun, Moon
} from 'lucide-react';

import { fmt, fmtShort, pct } from './utils/format';
import { userLsKey, saveToLS, loadFromLS, clearLS, loadProfiles, saveProfile, deleteProfile } from './utils/storage';
import { CATEGORIES, CATEGORY_KEYWORDS, CHART_COLORS, SUBSCRIPTION_CATALOG, ACCOUNT_TYPES, ADVISOR_CHECKLIST, categorize, normalizeForOverride, isCashflow } from './utils/categories';
import { PERSONAL } from './utils/personal';
import { TABS } from './utils/constants';
import { detectAccountType, detectBankFormat, guessAccountName, extractPDFText, extractPDFViaOCR, extractImageText, parsePaystubText, extractFinancialDataFromImage, detectDocumentType } from './utils/parsers';
import { parseOFX, isOFXFile } from './utils/ofxParser';
import { splitNewRows, resolveAccountMerges } from './utils/dedup';
import { detectTransfers } from './utils/transfers';
import { detectRecurringIncome } from './utils/recurringIncome';
import { listModels, pickDefaultModel, chat as ollamaChat, thinkingControls, DEFAULT_NUM_CTX } from './utils/ollama';
import { parsePDFStatementTable, hasStatementTable } from './utils/pdfStatementParser';
import { calculateCanadianTax } from './utils/taxCalculator';
import { generateDemoData } from './utils/demoData';
import { localAdvisor } from './utils/localAdvisor';
import AnimatedNumber from './components/AnimatedNumber';
import ErrorBoundary from './components/ErrorBoundary';
import GalaxyBackground from './components/GalaxyBackground';
import SunlightBackground from './components/SunlightBackground';
import LoginScreen from './components/LoginScreen';
import Tip from './components/Tip';
import NetWorth from './pages/NetWorth';
import AIAdvisor from './pages/AIAdvisor';
import TaxIncome from './pages/TaxIncome';
import Ledger from './pages/Ledger';
import MyFinances from './pages/MyFinances';
import Dashboard from './pages/Dashboard';
import MyRecovery from './pages/MyRecovery';



/* ═══════════════════════════════════════════
   MAIN APP
   ═══════════════════════════════════════════ */
export default function App() {
    // ── Multi-user: active profile ──
    const [activeUser, setActiveUser] = useState(() => localStorage.getItem('finrecovery_activeUser') || null);

    const handleSelectUser = (name) => {
        localStorage.setItem('finrecovery_activeUser', name);
        const newKey = userLsKey(name);
        const d = loadFromLS(newKey) || {};
        // Restore all user-scoped state from the incoming profile's localStorage key
        setTransactions(d.transactions || []);
        setAccounts(d.accounts || []);
        setDebts(d.debts || []);
        setStartingBalance(d.startingBalance || 0);
        setAccountBalances(d.accountBalances || {});
        setCategoryBudgets(d.categoryBudgets || {});
        setMerchantOverrides(d.merchantOverrides || {});
        setSavingsGoals(d.savingsGoals || []);
        setNwAssets(d.nwAssets || []);
        setTxNotes(d.txNotes || {});
        setOnboardingDone(d.onboardingDone || false);
        setDismissedAdvisorItems(new Set(d.dismissedAdvisorItems || []));
        setChatMessages(d.chatMessages || []);
        setIsDemoMode(d.isDemoMode || false);
        setAdvisorReportGenerated(d.advisorReportGenerated || false);
        // Income & paystub state is user-scoped too — without restoring it here the
        // previous user's income profile leaks into (and gets saved onto) this profile.
        setIncomeProfile(d.incomeProfile || { type: 'salary', grossAmount: '', payFrequency: 'biweekly', province: 'ON', rrspMonthly: '', pensionMonthly: '', benefitsMonthly: '', otherMonthly: '', notes: '' });
        setIncomeHoursPerWeek(d.incomeHoursPerWeek || '');
        setPaystubs(d.paystubs || []);
        // Restore separately-keyed state
        try { const s = localStorage.getItem(`${newKey}_recov_notes`); setRecoveryNotes(s ? JSON.parse(s) : {}); } catch(e) { setRecoveryNotes({}); }
        try { const s = localStorage.getItem(`${newKey}_dismissed_debt`); setDismissedDebtPrompts(s ? new Set(JSON.parse(s)) : new Set()); } catch(e) { setDismissedDebtPrompts(new Set()); }
        try { const s = localStorage.getItem(`${newKey}_tileOrder`); setTileOrder(s ? JSON.parse(s) : ['networth','net','income','spending','debt']); } catch(e) { setTileOrder(['networth','net','income','spending','debt']); }
        try { const s = localStorage.getItem(`${newKey}_taxChecklist`); setTaxChecklist(s ? new Set(JSON.parse(s)) : new Set()); } catch(e) { setTaxChecklist(new Set()); }
        try { const s = localStorage.getItem(`${newKey}_weekly_checkin`); setWeeklyCheckin(s ? JSON.parse(s) : {}); } catch(e) { setWeeklyCheckin({}); }
        try {
            const s = localStorage.getItem(`${newKey}_wfDone`);
            const { done, week } = s ? JSON.parse(s) : {};
            setWeeklyFocusDone(!!done && week === Math.floor(Date.now() / (7 * 24 * 60 * 60 * 1000)));
        } catch(e) { setWeeklyFocusDone(false); }
        // Reset UI state
        setActiveTab('dashboard');
        setCsvError(null);
        setActiveUser(name);
    };
    const handleSwitchUser = () => {
        localStorage.removeItem('finrecovery_activeUser');
        setActiveUser(null);
    };

    // ── Load persisted state ──
    const currentLsKey = userLsKey(activeUser);
    const saved = useRef(loadFromLS(currentLsKey));
    const [activeTab, setActiveTab] = useState('dashboard');
    const [transactions, setTransactions] = useState(() => saved.current?.transactions || []);
    const [accounts, setAccounts] = useState(() => saved.current?.accounts || []);
    const [debts, setDebts] = useState(() => saved.current?.debts || []);
    const [startingBalance, setStartingBalance] = useState(() => saved.current?.startingBalance || 0);
    const [dragActive, setDragActive] = useState(false);
    const [csvLoading, setCsvLoading] = useState(false);
    const [csvError, setCsvError] = useState(null);
    const [importSummary, setImportSummary] = useState(null); // { count, accounts, income, spending }
    const [txAccountFilter, setTxAccountFilter] = useState('All');
    const [isDemoMode, setIsDemoMode] = useState(() => saved.current?.isDemoMode || false);
    const [accountBalances, setAccountBalances] = useState(() => saved.current?.accountBalances || {});
    const [categoryBudgets, setCategoryBudgets] = useState(() => saved.current?.categoryBudgets || {});
    const [showBudgetEditor, setShowBudgetEditor] = useState(false);
    const [chatMessages, setChatMessages] = useState(() => saved.current?.chatMessages || []);
    const [chatInput, setChatInput] = useState('');
    const [chatLoading, setChatLoading] = useState(false);
    const [advisorReportGenerated, setAdvisorReportGenerated] = useState(() => saved.current?.advisorReportGenerated || false);
    const fileInputRef = useRef(null);
    const ghostFileInputRef = useRef(null);
    const [ghostUploadType, setGhostUploadType] = useState(null);
    const [ghostManualModal, setGhostManualModal] = useState(null); // { item: ADVISOR_CHECKLIST item }
    const [ghostManualForm, setGhostManualForm] = useState({ name: '', balance: '', interestRate: '', monthlyPayment: '', notes: '' });
    const [showCsvGuide, setShowCsvGuide] = useState(false);
    const [showProfilesModal, setShowProfilesModal] = useState(false);
    const [profiles, setProfiles] = useState(() => loadProfiles());
    const [profileName, setProfileName] = useState('');
    const chatEndRef = useRef(null);
    // v2: search, filter, pagination
    const [txSearch, setTxSearch] = useState('');
    const [txCatFilter, setTxCatFilter] = useState('All');
    const [txPage, setTxPage] = useState(0);
    const TX_PER_PAGE = 50;
    // v3: sort, date range filter, debt editing
    const [txSort, setTxSort] = useState({ key: 'date', dir: 'desc' });
    const [txDateFrom, setTxDateFrom] = useState('');
    const [txDateTo, setTxDateTo] = useState('');
    const [editingDebtId, setEditingDebtId] = useState(null);
    const [showConfirm, setShowConfirm] = useState(null); // { action, message, onConfirm }
    const [dupWarning, setDupWarning] = useState(null);
    // Merchant category learning (persists user corrections across imports)
    const [merchantOverrides, setMerchantOverrides] = useState(() => saved.current?.merchantOverrides || {});
    // Dashboard period filter: 'all' | 'last3' | 'last6' | 'YYYY-MM'
    const [dashboardPeriod, setDashboardPeriod] = useState('all');
    // Smooth chart hover overlay
    const [chartHoverData, setChartHoverData] = useState(null);
    const chartContainerRef = useRef(null);
    const chartOverlayRef = useRef(null);
    // Dashboard tile order (drag-and-drop)
    const [tileOrder, setTileOrder] = useState(() => {
        try { const s = localStorage.getItem(`${currentLsKey}_tileOrder`); return s ? JSON.parse(s) : ['networth','net','income','spending','debt']; } catch(e) { return ['networth','net','income','spending','debt']; }
    });
    // Pie period filter & drilldown
    const [piePeriod, setPiePeriod] = useState('all');
    const [drillCategory, setDrillCategory] = useState(null);
    // Recovery Plan accordion
    const [expandedStep, setExpandedStep] = useState(null);
    // My Recovery sub-tab
    const [recoverySubTab, setRecoverySubTab] = useState('overview');
    const [debtCelebration, setDebtCelebration] = useState(null); // { name, amount }
    const [recoveryNotes, setRecoveryNotes] = useState(() => {
        try { const s = localStorage.getItem(`${currentLsKey}_recov_notes`); return s ? JSON.parse(s) : {}; } catch(e) { return {}; }
    });
    // Cash flow calendar display month
    const [calendarMonth, setCalendarMonth] = useState(() => {
        const n = new Date(); return `${n.getFullYear()}-${String(n.getMonth() + 1).padStart(2, '0')}`;
    });
    // Net Worth assets
    const [nwAssets, setNwAssets] = useState(() => saved.current?.nwAssets || []);
    const [nwAssetForm, setNwAssetForm] = useState({ name: '', value: '', type: 'cash' });
    // Transaction notes
    const [txNotes, setTxNotes] = useState(() => saved.current?.txNotes || {});
    const [expandedNoteTxId, setExpandedNoteTxId] = useState(null);
    // Onboarding
    const [onboardingDone, setOnboardingDone] = useState(() => saved.current?.onboardingDone || false);
    const [darkMode, setDarkMode] = useState(() => localStorage.getItem('fr-theme') !== 'light');
    useEffect(() => {
        document.documentElement.setAttribute('data-theme', darkMode ? 'dark' : 'light');
        localStorage.setItem('fr-theme', darkMode ? 'dark' : 'light');
    }, [darkMode]);
    // Savings Goals
    const [savingsGoals, setSavingsGoals] = useState(() => saved.current?.savingsGoals || []);
    const [showGoalForm, setShowGoalForm] = useState(false);
    const [editingGoalId, setEditingGoalId] = useState(null);
    const [goalForm, setGoalForm] = useState({ name: '', target: '', current: '', deadline: '', icon: '🎯' });
    // Calendar day click popover
    const [calendarDayPopover, setCalendarDayPopover] = useState(null); // { day, txns, income, expenses }
    // Dashboard pie chart — click to filter
    const [selectedCategory, setSelectedCategory] = useState(null);
    // Transactions — manual entry form
    const [showManualTxForm, setShowManualTxForm] = useState(false);
    const [manualTxForm, setManualTxForm] = useState({ date: '', description: '', amount: '', category: 'Other', accountId: '', type: 'expense' });
    // Transactions — expanded account folder
    const [expandedAccountId, setExpandedAccountId] = useState(null);
    // CSV trust modal — staged files waiting for user to confirm source
    const [pendingUpload, setPendingUpload] = useState(null); // { files: File[], forcedType?: string } | null
    // Debt tab ghost prompts — dismissed items
    const [dismissedDebtPrompts, setDismissedDebtPrompts] = useState(() => {
        try { const s = localStorage.getItem(`${currentLsKey}_dismissed_debt`); return s ? new Set(JSON.parse(s)) : new Set(); } catch(e) { return new Set(); }
    });
    // Advisor checklist — items user has explicitly marked as "I don't have this"
    const [dismissedAdvisorItems, setDismissedAdvisorItems] = useState(() => new Set(saved.current?.dismissedAdvisorItems || []));
    // Ollama connection status (null=unknown, true=connected, false=offline/local)
    const [ollamaOnline, setOllamaOnline] = useState(null);
    const [showOllamaGuide, setShowOllamaGuide] = useState(false);
    // Which local model answers. Discovered from Ollama rather than hard-coded,
    // so pulling a different model does not silently break the advisor.
    const [ollamaModels, setOllamaModels] = useState([]);
    const [ollamaModel, setOllamaModel] = useState(() => {
        try { return localStorage.getItem('finrecovery_ollama_model') || ''; } catch (e) { return ''; }
    });
    useEffect(() => {
        try { if (ollamaModel) localStorage.setItem('finrecovery_ollama_model', ollamaModel); } catch (e) {}
    }, [ollamaModel]);

    // Discover installed models once on mount; also doubles as the health check.
    useEffect(() => {
        const ac = new AbortController();
        listModels(ac.signal)
            .then(models => {
                setOllamaModels(models);
                setOllamaOnline(true);
                setOllamaModel(prev => (prev && models.some(m => m.name === prev))
                    ? prev
                    : (pickDefaultModel(models) || ''));
            })
            .catch(() => { if (!ac.signal.aborted) setOllamaOnline(false); });
        return () => ac.abort();
    }, []);
    // PDF export in progress
    const [pdfExporting, setPdfExporting] = useState(false);
    // File type detection modal
    const [fileTypeModal, setFileTypeModal] = useState(null); // { file, text, filename, resolve }
    const [unsupportedFileMsg, setUnsupportedFileMsg] = useState(null);
    // Income profile
    const [incomeProfile, setIncomeProfile] = useState(() => saved.current?.incomeProfile || { type: 'salary', grossAmount: '', payFrequency: 'biweekly', province: 'ON', rrspMonthly: '', pensionMonthly: '', benefitsMonthly: '', otherMonthly: '', notes: '' });
    const [showIncomeModal, setShowIncomeModal] = useState(false);
    // Hourly rate hours/week (separate from incomeProfile to avoid mixing)
    const [incomeHoursPerWeek, setIncomeHoursPerWeek] = useState(() => saved.current?.incomeHoursPerWeek || '');
    const [paystubs, setPaystubs] = useState(() => saved.current?.paystubs || []);
    const [paystubProcessing, setPaystubProcessing] = useState(false);
    const [showManualPaystub, setShowManualPaystub] = useState(false);
    const [manualPaystub, setManualPaystub] = useState({ grossPay: '', netPay: '', federalTax: '', provincialTax: '', cpp: '', ei: '', rrsp: '', payFrequency: 'biweekly' });
    // Weekly focus — did user mark this week's ONE THING as done?
    const [weeklyFocusDone, setWeeklyFocusDone] = useState(() => {
        try {
            const s = localStorage.getItem(`${userLsKey(localStorage.getItem('finrecovery_activeUser'))}_wfDone`);
            if (!s) return false;
            const { done, week } = JSON.parse(s);
            return done && week === Math.floor(Date.now() / (7 * 24 * 60 * 60 * 1000));
        } catch(e) { return false; }
    });

    // ── Net Worth — expanded asset groups ──
    const [expandedNwGroups, setExpandedNwGroups] = useState(new Set());

    // ── Image account import modal ──
    const [imageAccountModal, setImageAccountModal] = useState(null); // { filename, accountType, balance, interestRate, monthlyPayment, name, lines }
    const [imageAccountForm, setImageAccountForm] = useState({ name: '', type: 'mortgage', balance: '', interestRate: '', monthlyPayment: '' });
    // ── Same-card merge prompt ──
    const [sameCardPrompt, setSameCardPrompt] = useState(null); // { groups: [[acc,...]], resolve: fn }
    // ── Finances sub-tab ──
    const [financesSubTab, setFinancesSubTab] = useState('accounts');
    // ── Extra payment scenario calculator ──
    const [extraPaymentInput, setExtraPaymentInput] = useState('');
    // ── Weekly check-in (Recovery tab) ──
    const [weeklyCheckin, setWeeklyCheckin] = useState(() => {
        try { const s = localStorage.getItem(`${currentLsKey}_weekly_checkin`); return s ? JSON.parse(s) : {}; } catch(e) { return {}; }
    });
    const [weeklyCheckinForm, setWeeklyCheckinForm] = useState({ confidence: 0, blocker: '', win: '' });
    const [showWeeklyCheckin, setShowWeeklyCheckin] = useState(false);
    // ── RRSP interactive calculator ──
    const [rrspContribution, setRrspContribution] = useState('');
    // ── Tax prep checklist (persisted) ──
    const [taxChecklist, setTaxChecklist] = useState(() => {
        try { const s = localStorage.getItem(`${currentLsKey}_taxChecklist`); return s ? new Set(JSON.parse(s)) : new Set(); } catch(e) { return new Set(); }
    });

    // Live mirror of transactions for async flows (CSV import dedup) that would
    // otherwise close over a stale copy of the state.
    const transactionsRef = useRef(transactions);
    useEffect(() => { transactionsRef.current = transactions; }, [transactions]);

    // ── Persist to localStorage on change (debounced 600ms to avoid thrashing during CSV import) ──
    const lsSaveTimer = useRef(null);
    useEffect(() => {
        if (lsSaveTimer.current) clearTimeout(lsSaveTimer.current);
        lsSaveTimer.current = setTimeout(() => {
            saveToLS({ transactions, accounts, debts, startingBalance, chatMessages, advisorReportGenerated, isDemoMode, accountBalances, categoryBudgets, merchantOverrides, savingsGoals, nwAssets, txNotes, onboardingDone, dismissedAdvisorItems: [...dismissedAdvisorItems], incomeProfile, incomeHoursPerWeek, paystubs }, currentLsKey);
        }, 600);
        return () => { if (lsSaveTimer.current) clearTimeout(lsSaveTimer.current); };
    }, [transactions, accounts, debts, startingBalance, chatMessages, advisorReportGenerated, isDemoMode, accountBalances, categoryBudgets, merchantOverrides, savingsGoals, nwAssets, txNotes, onboardingDone, dismissedAdvisorItems, incomeProfile, incomeHoursPerWeek, paystubs, currentLsKey]);

    // Persist tile order
    useEffect(() => {
        try { localStorage.setItem(`${currentLsKey}_tileOrder`, JSON.stringify(tileOrder)); } catch(e) {}
    }, [tileOrder, currentLsKey]);

    // Persist recovery notes
    useEffect(() => {
        try { localStorage.setItem(`${currentLsKey}_recov_notes`, JSON.stringify(recoveryNotes)); } catch(e) {}
    }, [recoveryNotes, currentLsKey]);

    // Persist dismissed debt prompts
    useEffect(() => {
        try { localStorage.setItem(`${currentLsKey}_dismissed_debt`, JSON.stringify([...dismissedDebtPrompts])); } catch(e) {}
    }, [dismissedDebtPrompts, currentLsKey]);

    // Persist tax checklist
    useEffect(() => {
        try { localStorage.setItem(`${currentLsKey}_taxChecklist`, JSON.stringify([...taxChecklist])); } catch(e) {}
    }, [taxChecklist, currentLsKey]);

    // Persist weekly check-in
    useEffect(() => {
        try { localStorage.setItem(`${currentLsKey}_weekly_checkin`, JSON.stringify(weeklyCheckin)); } catch(e) {}
    }, [weeklyCheckin, currentLsKey]);

    // Persist weekly focus done state
    useEffect(() => {
        try { localStorage.setItem(`${currentLsKey}_wfDone`, JSON.stringify({ done: weeklyFocusDone, week: Math.floor(Date.now() / (7 * 24 * 60 * 60 * 1000)) })); } catch(e) {}
    }, [weeklyFocusDone, currentLsKey]);

    // ── Re-categorize stored transactions when keyword rules change ──
    // Runs once on mount. Respects manual merchantOverrides.
    useEffect(() => {
        setTransactions(prev => {
            if (!prev.length) return prev;
            let changed = false;
            const migrated = prev.map(t => {
                const override = merchantOverrides[normalizeForOverride(t.description)];
                if (override) return t; // keep manual overrides untouched
                const fresh = categorize(t.description);
                if (fresh !== t.category) { changed = true; return { ...t, category: fresh }; }
                return t;
            });
            return changed ? migrated : prev;
        });
    }, []); // eslint-disable-line react-hooks/exhaustive-deps

    // ── Debt form state ──
    const [debtForm, setDebtForm] = useState({
        name: '', amount: '', monthlyPayment: '', minimumPayment: '', interestRate: '',
        type: 'debt', debtCategory: 'credit_card', monthsRemaining: '', priority: 'medium', lender: '', notes: '',
    });

    // ── CSV PARSING ──
    // Handles both:
    //   1. Header-based CSVs (Date, Description, Amount, Type)
    //   2. Headerless TD-style CSVs (Date, Description, Debit, Credit, Balance)
    // Supports multiple files at once; each file becomes a named Account.
    const parseOneFile = useCallback((file, accountId) => {
        return new Promise((resolve) => {
            const reader = new FileReader();
            reader.onload = (evt) => {
                const text = evt.target.result;
                const { bank: detectedBank, format: bankFmt } = detectBankFormat(file.name, text);
                const detectedAccountType = detectAccountType(file.name, text.substring(0, 800));
                let detectedStartingBalance = undefined;
                const firstLine = text.split('\n')[0];
                const isHeaderless = bankFmt === 'headerless'
                    || /^"?\d{4}-\d{2}-\d{2}/.test(firstLine.trim())
                    || /^"?\d{1,2}\/\d{1,2}\/\d{4}/.test(firstLine.trim());

                // Normalize many date formats → YYYY-MM-DD
                const MON = { jan:'01',feb:'02',mar:'03',apr:'04',may:'05',jun:'06',jul:'07',aug:'08',sep:'09',oct:'10',nov:'11',dec:'12' };
                const normalizeDate = (raw) => {
                    const s = raw.replace(/"/g, '').trim();
                    // Already ISO
                    if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s;
                    // MM/DD/YYYY or M/D/YYYY
                    const mdy = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
                    if (mdy) return `${mdy[3]}-${mdy[1].padStart(2,'0')}-${mdy[2].padStart(2,'0')}`;
                    // DD-Mon-YY or DD-Mon-YYYY (e.g. "15-Jan-24", "05-Mar-2025")
                    const dMonY = s.match(/^(\d{1,2})[- ]([A-Za-z]{3})[- ](\d{2,4})$/);
                    if (dMonY) {
                        const yr = dMonY[3].length === 2 ? (parseInt(dMonY[3]) > 50 ? '19' : '20') + dMonY[3] : dMonY[3];
                        return `${yr}-${MON[dMonY[2].toLowerCase()] || '01'}-${dMonY[1].padStart(2,'0')}`;
                    }
                    // Mon DD, YYYY (e.g. "Jan 15, 2024")
                    const monDY = s.match(/^([A-Za-z]{3})\s+(\d{1,2}),?\s+(\d{4})$/);
                    if (monDY) return `${monDY[3]}-${MON[monDY[1].toLowerCase()] || '01'}-${monDY[2].padStart(2,'0')}`;
                    // YYYY/MM/DD
                    const ymd = s.match(/^(\d{4})\/(\d{2})\/(\d{2})$/);
                    if (ymd) return `${ymd[1]}-${ymd[2]}-${ymd[3]}`;
                    return s;
                };
                Papa.parse(text, {
                    header: !isHeaderless,
                    skipEmptyLines: true,
                    dynamicTyping: false,
                    complete: (results) => {
                        let rows;
                        let currentBalance = 0;
                        if (isHeaderless) {
                            // Parse all raw rows first (keep balance col for starting-balance / current-balance calc)
                            const rawRows = results.data.map((arr, i) => {
                                const fields = Array.isArray(arr) ? arr : Object.values(arr);
                                const dateVal = normalizeDate((fields[0] || '').toString());
                                const descVal = (fields[1] || '').toString().replace(/"/g, '').trim();
                                const debit = parseFloat((fields[2] || '').toString().replace(/[$,"]/g, '')) || 0;
                                const credit = parseFloat((fields[3] || '').toString().replace(/[$,"]/g, '')) || 0;
                                const balance = parseFloat((fields[4] || '').toString().replace(/[$,"]/g, '')) || 0;
                                const amount = credit > 0 ? credit : -debit;
                                return { i, dateVal, descVal, amount, balance };
                            }).filter(r => r.dateVal && r.amount !== 0);

                            if (rawRows.length > 0) {
                                const sortedRaw = [...rawRows].sort((a, b) => a.dateVal.localeCompare(b.dateVal));
                                // Return starting balance through the promise — do NOT call
                                // setStartingBalance here, which would race when multiple files
                                // are parsed simultaneously via Promise.all.
                                detectedStartingBalance = sortedRaw[0].balance - sortedRaw[0].amount;
                                // Use NEWEST row's balance as current account balance
                                currentBalance = sortedRaw[sortedRaw.length - 1].balance;
                            }

                            // Build final rows sorted date ascending
                            rows = rawRows
                                .map(r => ({ id: `csv-${accountId}-${r.i}`, date: r.dateVal, description: r.descVal, amount: r.amount, category: merchantOverrides[normalizeForOverride(r.descVal)] || categorize(r.descVal), accountId }))
                                .sort((a, b) => a.date.localeCompare(b.date));
                        } else {
                            // Bank-aware header-based parsing
                            const keys = Object.keys(results.data[0] || {});
                            const ksL = keys.map(k => k.toLowerCase().trim());
                            // Find the first column whose header matches any of the given patterns
                            const findCol = (...pats) => {
                                for (const p of pats) {
                                    const i = ksL.findIndex(k => new RegExp(p, 'i').test(k));
                                    if (i >= 0) return keys[i];
                                }
                                return null;
                            };
                            const dateCol  = findCol('transaction date', '^date$', 'date', 'time');
                            const desc1Col = findCol('description 1', 'transaction description', 'description', 'narr', 'memo', 'detail', 'merchant', '^name$');
                            const desc2Col = findCol('description 2');    // RBC secondary description
                            const amtCol   = findCol('^cad\\$', '^amount$', '^amount', 'sum', '^value$');
                            const wdCol    = findCol('^withdrawals', '^withdrawal', '^debit');   // Scotia/BMO/CIBC debit
                            const crCol    = findCol('^deposits', '^deposit', '^credit');        // Scotia/BMO/CIBC credit

                            rows = results.data.map((row, i) => {
                                const rawDate = String(row[dateCol] || row[keys[0]] || '');
                                let desc = String(row[desc1Col] || row[keys[1]] || '').replace(/"/g, '').trim();
                                // RBC: merge Description 1 + Description 2
                                if (desc2Col && row[desc2Col]?.toString().trim()) {
                                    desc = `${desc} ${row[desc2Col].toString().trim()}`.trim();
                                }

                                let amtVal = 0;
                                if (amtCol && row[amtCol] !== undefined && row[amtCol] !== '') {
                                    // Single amount column (may already be signed — RBC CAD$ is negative for debits)
                                    amtVal = parseFloat(String(row[amtCol]).replace(/[$,]/g, '')) || 0;
                                } else if (wdCol !== null || crCol !== null) {
                                    // Separate withdrawal/deposit or debit/credit columns
                                    // Values are always positive; withdrawals = money out (negative)
                                    const wd = Math.abs(parseFloat(String(row[wdCol] || '0').replace(/[$,]/g, '')) || 0);
                                    const cr = Math.abs(parseFloat(String(row[crCol] || '0').replace(/[$,]/g, '')) || 0);
                                    amtVal = cr > 0 ? cr : -wd;
                                } else {
                                    // Fallback: first numeric-looking column after date+desc
                                    const numKey = keys.find((k, idx) => idx >= 2 && !isNaN(parseFloat(String(row[k]).replace(/[$,]/g, ''))));
                                    if (numKey) amtVal = parseFloat(String(row[numKey]).replace(/[$,]/g, '')) || 0;
                                }

                                // Honour a "Type" column (credit/debit labels used by some exports)
                                const typeKey = keys.find(k => /^type$|^kind$/i.test(k));
                                const typeVal = (row[typeKey] || '').toString().toLowerCase();
                                if (typeVal === 'credit' && amtVal < 0) amtVal = Math.abs(amtVal);
                                if (typeVal === 'debit'  && amtVal > 0) amtVal = -amtVal;

                                return { id: `csv-${accountId}-${i}`, date: normalizeDate(rawDate), description: desc, amount: amtVal, category: merchantOverrides[normalizeForOverride(desc)] || categorize(desc), accountId };
                            }).sort((a, b) => a.date.localeCompare(b.date));
                        }
                        const filteredRows = rows.filter(r => r.date && r.amount !== 0);
                        resolve({ rows: filteredRows, currentBalance, detectedAccountType, detectedBank, detectedStartingBalance });
                    },
                    error: () => resolve({ rows: [], currentBalance: 0, detectedAccountType: 'chequing', detectedBank: '', detectedStartingBalance: undefined }),
                });
            };
            reader.onerror = () => resolve({ rows: [], currentBalance: 0, detectedAccountType: 'chequing', detectedBank: '', detectedStartingBalance: undefined });
            reader.readAsText(file);
        });
    }, [merchantOverrides]);

    // ── Shared importer for structured statements (OFX/QBO/QFX + tabular PDFs) ──
    // Each statement becomes one Account. Unlike the CSV path, these formats carry a
    // bank-assigned unique id per transaction (FITID), so re-importing an overlapping
    // download dedups exactly instead of guessing from date+description+amount.
    // `pool` is the running list of transactions already accounted for. React
    // state updates are async, so several files dropped together would each see
    // a stale transactionsRef and re-add each other's rows; the caller threads
    // one pool through every file in the batch instead.
    const importStatements = useCallback((statements, forcedAccountType = null, pool = null) => {
        if (!statements.length) return { added: 0, duplicates: 0, accounts: [], rows: [] };

        const existing = pool || transactionsRef.current;
        const newAccounts = [];
        const rowsToAdd = [];
        const balances = {};
        let duplicates = 0;

        statements.forEach((st) => {
            const accId = `acc-${Date.now()}-${Math.random().toString(36).slice(2)}`;
            const accountType = forcedAccountType || st.accountType || 'chequing';
            const acc = {
                id: accId,
                fileName: st.sourceFile || '',
                accountName: st.accountName,
                accountType,
                accountNumber: st.accountNumber || '',
                bank: st.bank || '',
                currency: st.currency || 'CAD',
                periodStart: st.dtStart || '',
                periodEnd: st.dtEnd || '',
            };

            const candidates = st.transactions.map((t, i) => ({
                id: `ofx-${accId}-${i}`,
                date: t.date,
                description: t.description,
                amount: t.amount,
                category: merchantOverrides[normalizeForOverride(t.description)] || categorize(t.description),
                accountId: accId,
                fitid: t.fitid || undefined,
                // Bank's own account number — FITIDs are only unique within one
                // account, so dedup needs it alongside the id.
                acctKey: st.accountNumber || acc.accountName,
            }));
            const { fresh: keptRaw, duplicates: dupRows, matches } = splitNewRows(existing.concat(rowsToAdd), candidates);
            duplicates += dupRows.length;

            // If this statement's overlap says it is an account already on file
            // (the same account downloaded again, or in another format), attach
            // the new rows to it rather than creating a second card for it.
            const merges = resolveAccountMerges(matches);
            const mergeTo = merges.get(accId);
            if (mergeTo) {
                rowsToAdd.push(...keptRaw.map(r => ({ ...r, accountId: mergeTo })));
                if (typeof st.balance === 'number' && Number.isFinite(st.balance)) balances[mergeTo] = st.balance;
                return;
            }
            const kept = keptRaw;

            if (!kept.length) return;   // whole statement was a duplicate — skip the account too
            newAccounts.push(acc);
            rowsToAdd.push(...kept);
            if (typeof st.balance === 'number' && Number.isFinite(st.balance)) balances[accId] = st.balance;
        });

        if (rowsToAdd.length) {
            setTransactions(prev => [...prev, ...rowsToAdd]);
            setAccounts(prev => [...prev, ...newAccounts]);
            if (Object.keys(balances).length) setAccountBalances(prev => ({ ...prev, ...balances }));

            // Starting balance comes from the deposit account with the longest history,
            // so the cash-flow baseline reflects the main chequing account.
            const deposit = newAccounts
                .map((a, i) => ({ a, st: statements.find(s => s.accountName === a.accountName) }))
                .filter(x => (x.a.accountType === 'chequing' || x.a.accountType === 'savings') && x.st);
            if (deposit.length) {
                const main = deposit.sort((x, y) => y.st.transactions.length - x.st.transactions.length)[0];
                if (typeof main.st.balance === 'number') {
                    const net = main.st.transactions.reduce((sum, t) => sum + t.amount, 0);
                    setStartingBalance(main.st.balance - net);
                }
            }
        }

        return { added: rowsToAdd.length, duplicates, accounts: newAccounts.map(a => a.accountName), rows: rowsToAdd };
    }, [merchantOverrides]);

    const handleFiles = useCallback(async (fileList, trustedBank = false, forcedAccountType = null) => {
        const allFiles = Array.from(fileList || []);
        // One de-dup pool for the whole batch. setTransactions is async, so files
        // processed later in this call would otherwise not see rows added by the
        // earlier ones and would re-import overlapping periods.
        const pool = transactionsRef.current.slice();

        // ── OFX / QBO / QFX ──────────────────────────────────────────────
        // Banks hand these out under several extensions, and TD's export often
        // arrives with no extension at all, so sniff the content too. One file can
        // hold several statements (TD packs every account into a single download).
        const handled = new Set();
        const ofxStatements = [];
        for (const f of allFiles) {
            const ext = (f.name.split('.').pop() || '').toLowerCase();
            const looksOfx = /^(ofx|qbo|qfx)$/.test(ext);
            const couldSniff = !['csv', 'pdf', 'jpg', 'jpeg', 'png', 'json', 'xlsx'].includes(ext);
            if (!looksOfx && !couldSniff) continue;

            let text = '';
            try { text = await f.text(); } catch (e) { continue; }
            if (!isOFXFile(f.name, text)) continue;

            handled.add(f);
            const parsed = parseOFX(text, f.name);
            if (!parsed.length) {
                setCsvError(`"${f.name}" looks like an OFX/QBO file but no transactions could be read from it. Try re-downloading it from your bank.`);
                continue;
            }
            parsed.forEach(st => ofxStatements.push({ ...st, sourceFile: f.name }));
        }
        if (ofxStatements.length) {
            setCsvLoading(true);
            const res = importStatements(ofxStatements, forcedAccountType, pool);
            pool.push(...res.rows);
            setCsvLoading(false);
            setCsvError(null);
            setDupWarning(res.duplicates > 0
                ? `${res.duplicates} transaction${res.duplicates > 1 ? 's were' : ' was'} already imported and skipped.`
                : null);
            if (res.added > 0) {
                const rows = ofxStatements.flatMap(s => s.transactions);
                setImportSummary({
                    count: res.added,
                    accounts: res.accounts,
                    income: rows.filter(r => r.amount > 0).reduce((s, r) => s + r.amount, 0),
                    spending: rows.filter(r => r.amount < 0).reduce((s, r) => s + Math.abs(r.amount), 0),
                });
            }
        }

        // Handle non-CSV files first
        for (const f of allFiles) {
            if (handled.has(f)) continue;
            const ext = f.name.split('.').pop().toLowerCase();
            if (['jpg','jpeg','png'].includes(ext)) {
                setCsvLoading(true);
                setUnsupportedFileMsg(`Reading "${f.name}" — this may take a few seconds…`);
                const imgText = await extractImageText(f);
                setUnsupportedFileMsg(null);
                setCsvLoading(false);
                if (!imgText.trim()) {
                    setCsvError(`Could not read any text from "${f.name}". Try a clearer/higher-res image.`);
                    continue;
                }
                // Extract structured financial data from OCR text
                const extracted = extractFinancialDataFromImage(imgText);
                // Show the confirmation modal — user reviews/edits then confirms
                await new Promise((resolve) => {
                    setImageAccountModal({ filename: f.name, ...extracted, resolve });
                    setImageAccountForm({
                        name: extracted.name || '',
                        type: extracted.accountType === 'unknown' ? 'mortgage' : extracted.accountType,
                        balance: extracted.balance != null ? String(extracted.balance) : '',
                        interestRate: extracted.interestRate != null ? String(extracted.interestRate) : '',
                        monthlyPayment: extracted.monthlyPayment != null ? String(extracted.monthlyPayment) : '',
                    });
                });
                continue;
            }
            if (ext === 'pdf') {
                setCsvLoading(true);
                const pdfText = await extractPDFText(f);
                const docType = detectDocumentType(f.name, pdfText);
                setCsvLoading(false);
                if (docType === 'paystub') {
                    setCsvError(`Pay stub detected: "${f.name}". Pay stub data can be entered manually in the Tax & Income tab to set up your income profile.`);
                } else if (hasStatementTable(pdfText)) {
                    // The PDF holds a real transaction table (National Bank, Desjardins
                    // and Tangerine web exports all do). Parse the columns directly —
                    // routing this through the CSV parser mangles it, because the
                    // columns are separated by whitespace and the amount column marks
                    // direction with a leading "+" rather than a sign.
                    setCsvLoading(true);
                    const { transactions: pdfTxns, cardNumber, balance, skipped } = parsePDFStatementTable(pdfText);
                    setCsvLoading(false);
                    if (pdfTxns.length) {
                        const bankName = /national bank|banque nationale|\bnbc\b/i.test(pdfText + ' ' + f.name) ? 'National Bank'
                            : /desjardins/i.test(pdfText) ? 'Desjardins'
                            : /tangerine/i.test(pdfText) ? 'Tangerine'
                            : (guessAccountName(f.name).split(' ')[0] || '');
                        const isCard = docType === 'credit_card' || /mastercard|visa|credit card/i.test(pdfText.slice(0, 400));
                        const label = isCard ? 'Credit Card' : 'Account';
                        const res = importStatements([{
                            accountName: [bankName, label, cardNumber ? `\u2022\u2022${cardNumber}` : ''].filter(Boolean).join(' ').trim() || guessAccountName(f.name),
                            accountType: forcedAccountType || (isCard ? 'credit' : detectAccountType(f.name, pdfText.slice(0, 800))),
                            accountNumber: cardNumber,
                            bank: bankName,
                            currency: 'CAD',
                            balance,
                            dtStart: pdfTxns[0].date,
                            dtEnd: pdfTxns[pdfTxns.length - 1].date,
                            transactions: pdfTxns,
                            sourceFile: f.name,
                        }], forcedAccountType, pool);
                        pool.push(...res.rows);
                        setCsvError(null);
                        setDupWarning(res.duplicates > 0
                            ? `${res.duplicates} transaction${res.duplicates > 1 ? 's were' : ' was'} already imported and skipped.`
                            : null);
                        if (skipped.length) {
                            setCsvError(`Imported ${res.added} transactions from "${f.name}", but ${skipped.length} row${skipped.length > 1 ? 's' : ''} could not be read. Check the Ledger against your statement.`);
                        }
                        if (res.added > 0) {
                            setImportSummary({
                                count: res.added,
                                accounts: res.accounts,
                                income: pdfTxns.filter(r => r.amount > 0).reduce((s, r) => s + r.amount, 0),
                                spending: pdfTxns.filter(r => r.amount < 0).reduce((s, r) => s + Math.abs(r.amount), 0),
                            });
                        }
                    } else {
                        setCsvError(`Could not read the transaction table in "${f.name}". Try downloading the CSV version from your bank instead.`);
                    }
                } else if (docType === 'bank_statement' || docType === 'credit_card') {
                    // Try to use extracted text as CSV
                    const csvBlob = new File([pdfText], f.name.replace(/\.pdf$/i, '.csv'), { type: 'text/csv' });
                    setCsvLoading(true);
                    const accId = `acc-${Date.now()}-${Math.random().toString(36).slice(2)}`;
                    const newAcc = { id: accId, fileName: f.name, accountName: guessAccountName(f.name), accountType: forcedAccountType || detectAccountType(f.name) };
                    const { rows, currentBalance: cbPdf } = await parseOneFile(csvBlob, accId);
                    setCsvLoading(false);
                    if (rows.length > 0) {
                        setTransactions(prev => [...prev, ...rows]);
                        setAccounts(prev => [...prev, newAcc]);
                        if (cbPdf) setAccountBalances(prev => ({ ...prev, [accId]: cbPdf }));
                        setImportSummary({ count: rows.length, accounts: [newAcc.accountName], income: rows.filter(r=>r.amount>0).reduce((s,r)=>s+r.amount,0), spending: rows.filter(r=>r.amount<0).reduce((s,r)=>s+Math.abs(r.amount),0) });
                    } else {
                        setCsvError(`PDF "${f.name}" was detected as a ${docType === 'credit_card' ? 'credit card' : 'bank'} statement but no tabular data could be extracted. Please download the CSV version from your bank's website instead.`);
                    }
                } else if (docType === 'mortgage' || docType === 'loan') {
                    setCsvError(`${docType === 'mortgage' ? 'Mortgage' : 'Loan'} statement detected: "${f.name}". To track this debt, go to the Debts tab and add it manually with your current balance and interest rate.`);
                } else {
                    // unknown — show modal
                    const resolvedType = await new Promise((resolve) => {
                        setFileTypeModal({ file: f, text: pdfText, filename: f.name, resolve });
                    });
                    if (resolvedType === 'paystub') {
                        setCsvError(`Pay stub noted. Visit the Tax & Income tab to set up your income profile manually.`);
                    } else if (resolvedType === 'bank_statement' || resolvedType === 'credit_card') {
                        const csvBlob2 = new File([pdfText], f.name.replace(/\.pdf$/i, '.csv'), { type: 'text/csv' });
                        const accId2 = `acc-${Date.now()}-${Math.random().toString(36).slice(2)}`;
                        const newAcc2 = { id: accId2, fileName: f.name, accountName: guessAccountName(f.name), accountType: resolvedType === 'credit_card' ? 'credit' : 'chequing' };
                        setCsvLoading(true);
                        const { rows: rows2, currentBalance: cbPdf2 } = await parseOneFile(csvBlob2, accId2);
                        setCsvLoading(false);
                        if (rows2.length > 0) {
                            setTransactions(prev => [...prev, ...rows2]);
                            setAccounts(prev => [...prev, newAcc2]);
                            if (cbPdf2) setAccountBalances(prev => ({ ...prev, [accId2]: cbPdf2 }));
                            setImportSummary({ count: rows2.length, accounts: [newAcc2.accountName], income: rows2.filter(r=>r.amount>0).reduce((s,r)=>s+r.amount,0), spending: rows2.filter(r=>r.amount<0).reduce((s,r)=>s+Math.abs(r.amount),0) });
                        } else {
                            setCsvError(`Could not extract transactions from PDF "${f.name}". Please download the CSV version from your bank instead.`);
                        }
                    } else if (resolvedType === 'loan') {
                        setCsvError(`Debt statement noted. Visit the Debts tab to add your loan/mortgage manually.`);
                    }
                }
            }
        }

        const files = allFiles.filter(f => { if (handled.has(f)) return false; const ext = f.name.split('.').pop().toLowerCase(); return ext === 'csv' || ext === 'txt'; });
        if (!files.length) return;
        setCsvLoading(true);
        const newAccounts = files.map(f => ({
            id: `acc-${Date.now()}-${Math.random().toString(36).slice(2)}`,
            fileName: f.name,
            accountName: guessAccountName(f.name),
            accountType: forcedAccountType || detectAccountType(f.name),
        }));
        const parsedBatches = await Promise.all(files.map((f, i) => parseOneFile(f, newAccounts[i].id)));
        // Auto-populate account balances, types, and names from parsed content
        const parsedBalances = {}; // accountId → balance detected in this batch
        parsedBatches.forEach(({ currentBalance, detectedAccountType, detectedBank }, i) => {
            if (currentBalance) {
                parsedBalances[newAccounts[i].id] = currentBalance;
                setAccountBalances(prev => ({ ...prev, [newAccounts[i].id]: currentBalance }));
            }
            if (!forcedAccountType && detectedAccountType) newAccounts[i].accountType = detectedAccountType;
            // Upgrade name if bank was recognised from file contents (not just filename)
            if (detectedBank) newAccounts[i].accountName = guessAccountName(files[i].name, detectedBank);
        });
        // Set starting balance from the first chequing account that has one.
        // Done here (not inside parseOneFile) to avoid a race condition when
        // multiple files are parsed in parallel via Promise.all.
        const chequingBatch = parsedBatches.find((b, i) =>
            b.detectedStartingBalance !== undefined &&
            (newAccounts[i].accountType === 'chequing' || newAccounts[i].accountType === 'savings')
        );
        if (chequingBatch) setStartingBalance(chequingBatch.detectedStartingBalance);
        const allNewRows = parsedBatches.flatMap(b => b.rows);

        if (allNewRows.length === 0) {
            setCsvError(`We couldn't read ${files.length === 1 ? `"${files[0].name}"` : `these ${files.length} files`}. Make sure you're uploading a CSV exported directly from your bank — not a PDF, statement image, or formatted report. Common fix: log into your bank's website → Accounts → Download Transactions → CSV.`);
            setCsvLoading(false);
            return;
        }
        setCsvError(null);

        // Dedup against everything already imported, including rows added earlier in
        // this same batch. This always runs — confirming a file came from your bank
        // says nothing about whether its date range overlaps an earlier import, and
        // skipping the check here silently double-counted overlapping downloads.
        //
        // Matching is count-aware: a chequing export genuinely repeats the same
        // date/description/amount (two identical vending-machine taps in one
        // afternoon), and those repeats must survive.
        const { fresh: freshRows, duplicates: dupRows, matches } = splitNewRows(pool, allNewRows);
        const dupCount = dupRows.length;

        // A file covering the same account as an earlier import arrives as a brand
        // new account. Left alone that lists one real account twice and double
        // counts its balance in net worth. Where the overlap says two accounts are
        // the same, fold the new rows into the account already on file.
        const merges = resolveAccountMerges(matches);
        const rowsToAdd = merges.size
            ? freshRows.map(r => merges.has(r.accountId) ? { ...r, accountId: merges.get(r.accountId) } : r)
            : freshRows;
        const mergedNames = [];
        if (merges.size) {
            newAccounts.forEach(a => {
                if (!merges.has(a.id)) return;
                mergedNames.push(a.accountName);
                // 'chequing' is the fallback when a format states no account type
                // (TD's OFX sends an empty ACCTTYPE). A file that positively says
                // "savings" is better evidence, so let it correct the record.
                if (a.accountType && a.accountType !== 'chequing') {
                    const target = merges.get(a.id);
                    setAccounts(prev => prev.map(x =>
                        x.id === target && x.accountType === 'chequing'
                            ? { ...x, accountType: a.accountType, accountName: x.accountName.replace(/Chequing/, 'Savings') }
                            : x));
                }
                // The longer file usually ends later, so its closing balance is the
                // fresher one; move it onto the surviving account.
                const bal = parsedBalances[a.id];
                if (typeof bal === 'number' && Number.isFinite(bal)) {
                    setAccountBalances(prev => ({ ...prev, [merges.get(a.id)]: bal }));
                }
            });
        }

        pool.push(...rowsToAdd);
        setDupWarning(dupCount > 0
            ? `${dupCount} transaction${dupCount > 1 ? 's were' : ' was'} already imported and skipped.`
              + (mergedNames.length ? ` Added the rest to your existing ${mergedNames.length > 1 ? 'accounts' : 'account'}.` : '')
            : null);

        // Drop accounts whose rows were all duplicates (avoids empty account cards on
        // re-import) and those folded into an account already on file.
        const keptAccountIds = new Set(rowsToAdd.map(r => r.accountId));
        const keptAccounts = newAccounts.filter(a => keptAccountIds.has(a.id) && !merges.has(a.id));

        if (rowsToAdd.length === 0) {
            setImportSummary(null);
            setCsvLoading(false);
            return;
        }

        const importIncome = rowsToAdd.filter(r => r.amount > 0).reduce((s, r) => s + r.amount, 0);
        const importSpending = rowsToAdd.filter(r => r.amount < 0).reduce((s, r) => s + Math.abs(r.amount), 0);
        setImportSummary({ count: rowsToAdd.length, accounts: keptAccounts.map(a => a.accountName), income: importIncome, spending: importSpending });

        setTransactions(prev => [...prev, ...rowsToAdd]);
        setAccounts(prev => [...prev, ...keptAccounts]);

        // ── Same-card detection: ask user to merge credit accounts with similar names ──
        const newCreditAccs = keptAccounts.filter(a => a.accountType === 'credit');
        if (newCreditAccs.length > 1) {
            const groups = {};
            newCreditAccs.forEach(acc => {
                const key = acc.accountName.replace(/[^a-zA-Z]/g, '').substring(0, 10).toLowerCase();
                if (!groups[key]) groups[key] = [];
                groups[key].push(acc);
            });
            const multiGroups = Object.values(groups).filter(g => g.length > 1);
            if (multiGroups.length > 0) {
                const shouldMerge = await new Promise(res => setSameCardPrompt({ groups: multiGroups, resolve: res }));
                setSameCardPrompt(null);
                if (shouldMerge) {
                    const updatedRows = rowsToAdd.map(r => ({ ...r }));
                    const toDeleteIds = new Set();
                    const balanceUpdates = {};
                    multiGroups.forEach(group => {
                        const withLatest = group.map(acc => {
                            const txs = updatedRows.filter(r => r.accountId === acc.id);
                            const latest = txs.length > 0 ? txs.map(t => t.date).sort().pop() : '';
                            return { acc, latest };
                        }).sort((a, b) => b.latest.localeCompare(a.latest));
                        const primary = withLatest[0].acc;
                        const secondary = withLatest.slice(1).map(w => w.acc.id);
                        secondary.forEach(sid => {
                            updatedRows.forEach(r => { if (r.accountId === sid) r.accountId = primary.id; });
                            toDeleteIds.add(sid);
                        });
                        // Use this batch's parsed balances — the accountBalances state
                        // hasn't committed yet, so reading it here would always yield 0.
                        const bals = group.map(a => Number(parsedBalances[a.id]) || 0);
                        if (Math.max(...bals) > 0) balanceUpdates[primary.id] = Math.max(...bals);
                    });
                    setTransactions(prev => {
                        const newIds = new Set(updatedRows.map(r => r.id));
                        const kept = prev.filter(r => !newIds.has(r.id));
                        return [...kept, ...updatedRows];
                    });
                    setAccounts(prev => prev.filter(a => !toDeleteIds.has(a.id)));
                    setAccountBalances(prev => {
                        const next = { ...prev, ...balanceUpdates };
                        toDeleteIds.forEach(id => delete next[id]);
                        return next;
                    });
                }
            }
        }

        setCsvLoading(false);
    }, [parseOneFile]);

    const removeAccount = useCallback((accountId) => {
        setShowConfirm({
            message: 'Remove this account and all its transactions?',
            onConfirm: () => {
                setAccounts(prev => prev.filter(a => a.id !== accountId));
                setTransactions(prev => prev.filter(t => t.accountId !== accountId));
                setAccountBalances(prev => { const next = { ...prev }; delete next[accountId]; return next; });
                setShowConfirm(null);
            }
        });
    }, []);

    // Account detail drill-in (My Finances tab) — pass 'all' for the combined view
    const openAccountDetail = useCallback((accountId) => {
        setExpandedAccountId(accountId);
        setTxSearch(''); setTxCatFilter('All'); setTxDateFrom(''); setTxDateTo('');
        if (accountId !== 'all') setTxAccountFilter(accountId); else setTxAccountFilter('All');
        setTxPage(0);
    }, []);

    const closeAccountDetail = useCallback(() => {
        setExpandedAccountId(null);
        setTxAccountFilter('All');
        setTxPage(0);
    }, []);

    const updateAccount = useCallback((accountId, changes) => {
        setAccounts(prev => prev.map(a => a.id === accountId ? { ...a, ...changes } : a));
    }, []);

    const loadDemoData = useCallback(() => {
        const { accounts: demoAccounts, transactions: demoTxs } = generateDemoData();
        setTransactions(demoTxs);
        setAccounts(demoAccounts);
        setDebts([
            { id: 'demo-debt-1', name: 'TD Visa Balance', amount: '3200', monthlyPayment: '150', interestRate: '19.99', type: 'credit', monthsRemaining: '24', priority: 'high' },
            { id: 'demo-debt-2', name: 'Car Loan',         amount: '8500', monthlyPayment: '280', interestRate: '6.9',   type: 'loan',   monthsRemaining: '32', priority: 'medium' },
        ]);
        setIsDemoMode(true);
        setActiveTab('dashboard');
    }, []);

    const onDrop = useCallback((e) => {
        e.preventDefault(); setDragActive(false);
        const allDropped = Array.from(e.dataTransfer?.files || []);
        // Only plain CSV/TXT goes through the "is this really from your bank?"
        // prompt — its column layout has to be guessed. Everything else is a
        // self-describing format, so it imports directly.
        const csvTxt = allDropped.filter(f => /\.(csv|txt)$/i.test(f.name));
        // Anything not CSV/TXT is handed to handleFiles, which sniffs content.
        // TD's OFX download often has no extension at all, so an unknown or
        // missing extension must still reach the importer rather than be dropped.
        const others = allDropped.filter(f => !/\.(csv|txt)$/i.test(f.name));
        if (csvTxt.length) setPendingUpload({ files: csvTxt });
        if (others.length) handleFiles(others, false, null);
    }, [handleFiles]);

    const onDragOver = useCallback((e) => { e.preventDefault(); setDragActive(true); }, []);
    const onDragLeave = useCallback(() => setDragActive(false), []);

    // ── COMPUTED DATA (v2: monthly normalized, transfers separated) ──
    const dataRange = useMemo(() => {
        const dates = transactions.map(t => new Date(t.date)).filter(d => !isNaN(d)).sort((a, b) => a - b);
        if (dates.length === 0) return { months: 1, first: null, last: null, label: '' };
        const first = dates[0];
        const last = dates[dates.length - 1];
        const ms = last - first;
        const months = Math.max(1, ms / (1000 * 60 * 60 * 24 * 30.44));
        const opts = { month: 'short', day: 'numeric', year: 'numeric' };
        return { months, first, last, label: `${first.toLocaleDateString('en-US', opts)} – ${last.toLocaleDateString('en-US', opts)}` };
    }, [transactions]);

    // Available months for the period filter picker
    const availableMonths = useMemo(() =>
        [...new Set(transactions.map(t => t.date.slice(0, 7)).filter(m => /^\d{4}-\d{2}$/.test(m)))].sort()
    , [transactions]);

    // Period-filtered transactions for dashboard (pattern detection always uses full history)
    const dashboardTx = useMemo(() => {
        if (dashboardPeriod === 'all') return transactions;
        if (dashboardPeriod === 'last3') {
            const cutoff = availableMonths.slice(-3)[0] || '';
            return transactions.filter(t => t.date.slice(0, 7) >= cutoff);
        }
        if (dashboardPeriod === 'last6') {
            const cutoff = availableMonths.slice(-6)[0] || '';
            return transactions.filter(t => t.date.slice(0, 7) >= cutoff);
        }
        return transactions.filter(t => t.date.startsWith(dashboardPeriod));
    }, [transactions, dashboardPeriod, availableMonths]);

    // Date range computed from the dashboard period
    const dashboardRange = useMemo(() => {
        const dates = dashboardTx.map(t => new Date(t.date)).filter(d => !isNaN(d)).sort((a, b) => a - b);
        if (dates.length === 0) return { months: 1, first: null, last: null, label: 'No data' };
        const first = dates[0], last = dates[dates.length - 1];
        const months = Math.max(1, (last - first) / (1000 * 60 * 60 * 24 * 30.44));
        const opts = { month: 'short', year: 'numeric' };
        return { months, first, last, label: `${first.toLocaleDateString('en-US', opts)} – ${last.toLocaleDateString('en-US', opts)}` };
    }, [dashboardTx]);

    // ── Internal transfers ──
    // Money moved between the user's own accounts appears twice in the data —
    // once leaving, once arriving. Both legs are excluded from income and
    // spending below, so neither figure is inflated by shuffling funds around.
    // See utils/transfers.js for the signals used.
    const { ids: transferTxIds, reasons: transferReasons } = useMemo(
        () => detectTransfers(transactions, accounts),
        [transactions, accounts]
    );

    const summary = useMemo(() => {
        // Use stored t.category (set at import time) — only check live override on top.
        // Avoids re-running categorize() over thousands of rows on every render.
        const liveCategory = (t) => merchantOverrides[normalizeForOverride(t.description)] || t.category || 'Other';
        const liveIsTransfer = (t) => !isCashflow(liveCategory(t));
        const nonTransfer = dashboardTx.filter(t => !liveIsTransfer(t) && !transferTxIds.has(t.id));
        const income = nonTransfer.filter(t => t.amount > 0).reduce((s, t) => s + t.amount, 0);
        // Separate debt payments from discretionary spending to avoid inflation
        const debtPaymentTxs = nonTransfer.filter(t => t.amount < 0 && liveCategory(t) === 'Debt Payments');
        const spendingTxs = nonTransfer.filter(t => t.amount < 0 && liveCategory(t) !== 'Debt Payments');
        const spending = spendingTxs.reduce((s, t) => s + Math.abs(t.amount), 0);
        const debtPaymentsVol = debtPaymentTxs.reduce((s, t) => s + Math.abs(t.amount), 0);
        const transferVol = dashboardTx.filter(t => liveIsTransfer(t) || transferTxIds.has(t.id)).reduce((s, t) => s + Math.abs(t.amount), 0);
        const m = dashboardRange.months;
        return {
            income, spending, net: income - spending - debtPaymentsVol, transferVol, debtPaymentsVol,
            monthlyIncome: income / m, monthlySpending: spending / m, monthlyNet: (income - spending - debtPaymentsVol) / m,
            monthlyDebtPayments: debtPaymentsVol / m,
            months: m, monthsOfData: m,
        };
    }, [dashboardTx, dashboardRange, transferTxIds, merchantOverrides]);

    // ── Keep tracked debts in step with imported debt accounts ──
    // Importing a credit card or loan gives us its real balance straight from the
    // bank, but debts used to be a separate, manually-typed list — so a freshly
    // imported profile showed "$0 total debt, 0 active debts" while carrying tens
    // of thousands in balances, and every payoff plan was computed from nothing.
    //
    // Each debt-type account gets one linked debt entry. The balance is refreshed
    // from the account (the bank is authoritative), while interest rate, payment
    // and notes stay exactly as the user set them.
    useEffect(() => {
        const DEBT_TYPES = {
            credit: 'credit_card',
            loc: 'line_of_credit',
            mortgage: 'mortgage',
            vehicle: 'car_loan',
        };
        const debtAccounts = accounts.filter(a => DEBT_TYPES[a.accountType]);
        if (!debtAccounts.length) return;

        setDebts(prev => {
            let changed = false;
            const next = [...prev];
            for (const acc of debtAccounts) {
                const bal = Number(accountBalances[acc.id]);
                if (!Number.isFinite(bal) || bal === 0) continue;
                const owed = Math.abs(bal);   // stored as a positive amount owed
                const i = next.findIndex(d => d.linkedAccountId === acc.id);
                if (i >= 0) {
                    if (Math.abs((Number(next[i].amount) || 0) - owed) > 0.005) {
                        next[i] = { ...next[i], amount: owed };
                        changed = true;
                    }
                } else {
                    next.push({
                        id: `debt-acc-${acc.id}`,
                        linkedAccountId: acc.id,
                        name: acc.accountName,
                        lender: acc.bank || '',
                        amount: owed,
                        monthlyPayment: 0,
                        minimumPayment: 0,
                        interestRate: 0,
                        monthsRemaining: 0,
                        type: 'debt',
                        debtCategory: DEBT_TYPES[acc.accountType],
                        priority: 'medium',
                        notes: 'Added automatically from an imported statement. Add the interest rate and minimum payment to get an accurate payoff plan.',
                    });
                    changed = true;
                }
            }
            return changed ? next : prev;
        });
    }, [accounts, accountBalances]);

    // ── Recurring income ──
    // Detected separately from recurring bills: rent and similar arrive under a
    // different label every month ("MOBILE DEPOSIT", then "E-TRANSFER ***5fz"),
    // so grouping by merchant the way subscriptions are found scatters one
    // steady stream into unrelated one-offs. See utils/recurringIncome.js.
    const recurringIncome = useMemo(
        () => detectRecurringIncome(transactions.filter(t => !transferTxIds.has(t.id)), isCashflow),
        [transactions, transferTxIds]
    );

    const totalDebtBalance = useMemo(() => debts.reduce((s, d) => s + (Number(d.amount) || 0), 0), [debts]);
    const totalDebtPayments = useMemo(() => debts.reduce((s, d) => s + (Number(d.monthlyPayment) || 0), 0), [debts]);

    // ── Net Worth (enhanced with manual assets) ──
    const netWorth = useMemo(() => {
        const assetTotal = nwAssets.reduce((s, a) => s + (Number(a.value) || 0), 0);
        let balAssets = 0, balLiabilities = 0;
        // Every borrowing product is a liability, not just credit cards. Treating a
        // line of credit, mortgage or car loan as an "asset holding a negative
        // balance" happens to land on the right total, but it reports negative
        // assets and understates what is owed everywhere the two are shown apart.
        const DEBT_TYPES = new Set(['credit', 'loc', 'mortgage', 'vehicle']);
        accounts.forEach(acc => {
            const bal = Number(accountBalances[acc.id]) || 0;
            if (DEBT_TYPES.has(acc.accountType)) balLiabilities += Math.abs(bal);
            else balAssets += bal;
        });
        // Debts linked to an imported account are already counted through that
        // account's balance above — adding them again would double the amount owed.
        // Only debts typed in by hand (a loan with no statement imported) are added.
        const debtTotal = debts.reduce((sum, d) =>
            d.linkedAccountId ? sum : sum + (Number(d.amount) || 0), 0);
        const total = assetTotal + balAssets - balLiabilities - debtTotal;
        const balTotal = balAssets;
        const byType = {};
        nwAssets.forEach(a => { byType[a.type] = (byType[a.type] || 0) + (Number(a.value) || 0); });
        return { total, assetTotal, balTotal, balLiabilities, debtTotal, byType, assets: assetTotal + balAssets, liabilities: balLiabilities + debtTotal, net: total };
    }, [nwAssets, accounts, accountBalances, debts]);

    // ── Income Source Breakdown ──
    const incomeBreakdown = useMemo(() => {
        const incomeTx = dashboardTx.filter(t => t.amount > 0 && isCashflow(t.category) && !transferTxIds.has(t.id));
        const groups = {};
        incomeTx.forEach(t => {
            const desc = t.description.toLowerCase();
            let source;
            if (/payroll|salary|employer|direct dep/.test(desc) || (PERSONAL.payroll || []).some(k => desc.includes(k))) source = 'Salary / Payroll';
            else if (/e-transfer|etransfer|mobile deposit|freelance/.test(desc)) source = 'E-Transfers';
            else if (/refund|cashback|reimburs/.test(desc)) source = 'Refunds';
            else if (/dividend|interest earned/.test(desc)) source = 'Investment Income';
            else source = 'Other Income';
            groups[source] = (groups[source] || 0) + t.amount;
        });
        const total = Object.values(groups).reduce((s, v) => s + v, 0);
        return Object.entries(groups)
            .map(([name, amt]) => ({ name, total: amt, monthly: amt / dashboardRange.months, pct: total > 0 ? (amt / total) * 100 : 0 }))
            .sort((a, b) => b.total - a.total);
    }, [dashboardTx, dashboardRange, transferTxIds]);

    // ── Budget Progress ──
    const budgetProgress = useMemo(() => {
        return Object.entries(categoryBudgets)
            .filter(([, b]) => Number(b) > 0)
            .map(([cat, budget]) => {
                const spent = dashboardTx.filter(t => t.amount < 0 && t.category === cat && !transferTxIds.has(t.id))
                    .reduce((s, t) => s + Math.abs(t.amount), 0) / dashboardRange.months;
                return { cat, budget: Number(budget), spent, pct: Math.round((spent / Number(budget)) * 100) };
            })
            .sort((a, b) => b.pct - a.pct);
    }, [categoryBudgets, dashboardTx, dashboardRange, transferTxIds]);

    const categoryData = useMemo(() => {
        const map = {};
        const countMap = {};
        dashboardTx.filter(t => t.amount < 0 && !transferTxIds.has(t.id)).forEach(t => {
            const cat = merchantOverrides[normalizeForOverride(t.description)] || t.category || 'Other';
            if (cat === 'Transfers' || cat === 'Debt Payments') return;
            map[cat] = (map[cat] || 0) + Math.abs(t.amount);
            countMap[cat] = (countMap[cat] || 0) + 1;
        });
        const total = Object.values(map).reduce((s, v) => s + v, 0);
        return Object.entries(map)
            .map(([name, value]) => ({
                name, value: Math.round(value * 100) / 100,
                count: countMap[name] || 0,
                pct: total > 0 ? (value / total * 100) : 0,
                monthly: value / dashboardRange.months,
                color: CATEGORIES.find(c => c.name === name)?.color || '#94a3b8',
            }))
            .sort((a, b) => b.value - a.value);
    }, [dashboardTx, dashboardRange, transferTxIds, merchantOverrides]);

    const monthlyData = useMemo(() => {
        const map = {};
        transactions.filter(t => {
            const cat = merchantOverrides[normalizeForOverride(t.description)] || categorize(t.description) || t.category;
            return cat !== 'Transfers' && !transferTxIds.has(t.id);
        }).forEach(t => {
            const d = new Date(t.date);
            if (isNaN(d)) return;
            const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
            if (!map[key]) map[key] = { month: key, income: 0, expenses: 0 };
            if (t.amount > 0) map[key].income += t.amount;
            else map[key].expenses += Math.abs(t.amount);
        });
        return Object.values(map).sort((a, b) => a.month.localeCompare(b.month));
    }, [transactions, transferTxIds, merchantOverrides]);

    // ── Net Worth Monthly Trend ──
    // Walk backwards from current NW, subtracting each month's net to approximate past NW
    const nwTrend = useMemo(() => {
        if (monthlyData.length < 2) return [];
        const sorted = [...monthlyData].sort((a, b) => a.month.localeCompare(b.month));
        let nw = netWorth.total;
        const points = [];
        for (let i = sorted.length - 1; i >= 0; i--) {
            const net = sorted[i].income - sorted[i].expenses;
            points.unshift({ label: sorted[i].month.slice(5) + '/' + sorted[i].month.slice(2, 4), nw: Math.round(nw) });
            nw -= net;
        }
        return points;
    }, [monthlyData, netWorth.total]);


    // v2: spending insights
    const insights = useMemo(() => {
        const spending = dashboardTx.filter(t => t.amount < 0 && isCashflow(t.category) && !transferTxIds.has(t.id));
        if (spending.length === 0) return null;
        const largest = spending.reduce((max, t) => Math.abs(t.amount) > Math.abs(max.amount) ? t : max, spending[0]);
        const merchantMap = {};
        spending.forEach(t => { const k = t.description.substring(0, 20).trim(); merchantMap[k] = (merchantMap[k] || 0) + 1; });
        const topMerchant = Object.entries(merchantMap).sort((a, b) => b[1] - a[1])[0];
        const days = dashboardRange.months * 30.44;
        const dailyAvg = summary.spending / days;
        return { largest, topMerchant: topMerchant?.[0], topMerchantCount: topMerchant?.[1], dailyAvg };
    }, [dashboardTx, dashboardRange, transferTxIds, summary]);

    // ═══ V4: PATTERN DETECTION ENGINE ═══

    // Recurring payment detection
    const recurringPayments = useMemo(() => {
        if (transactions.length < 3) return [];

        // ── Step 1: Merchant normalization ──
        // Strip location numbers (#1234), chain suffixes, special chars
        // Keep enough chars to distinguish merchants but ignore store-level noise
        const normalizeMerchant = (desc) =>
            desc.toLowerCase()
                .replace(/#\S+/g, '')           // strip #1234 store numbers
                .replace(/\*\S+/g, '')           // strip *suffix (NETFLIX*ANNUAL)
                .replace(/\b\d{4,}\b/g, '')      // strip long standalone numbers
                .replace(/[^a-z0-9 ]/g, ' ')     // special chars → space
                .replace(/\s+/g, ' ')
                .trim()
                .substring(0, 22)
                .trim();

        // ── Step 2: Known fixed-interval patterns (boost confidence automatically) ──
        const KNOWN_SUBS = ['netflix', 'spotify', 'apple', 'disney', 'youtube', 'hbo', 'amazon prime',
            'adobe', 'patreon', 'rogers', 'bell ', 'telus', 'dropbox', 'google one', 'microsoft'];

        // ── Step 3: Group by normalized merchant ──
        const groups = {};
        transactions.filter(t => t.amount < 0).forEach(t => {
            const key = normalizeMerchant(t.description);
            if (!key || key.length < 3) return;
            if (!groups[key]) groups[key] = [];
            groups[key].push({
                id: t.id,
                date: new Date(t.date),
                amount: Math.abs(t.amount),
                desc: t.description,
                category: t.category,
                origDate: t.date,
            });
        });

        const FREQ_BANDS = [
            { label: 'Weekly',      days: 7,   min: 5,   max: 9   },
            { label: 'Bi-weekly',   days: 14,  min: 12,  max: 16  },
            { label: 'Monthly',     days: 30,  min: 27,  max: 35  },
            { label: 'Bi-monthly',  days: 61,  min: 55,  max: 67  },
            { label: 'Quarterly',   days: 91,  min: 85,  max: 97  },
            { label: 'Semi-annual', days: 183, min: 170, max: 197 },
            { label: 'Annual',      days: 365, min: 350, max: 380 },
        ];

        const recurring = [];

        Object.entries(groups).forEach(([key, txns]) => {
            if (txns.length < 2) return;
            txns.sort((a, b) => a.date - b.date);

            // ── Step 4: Amount analysis ──
            const amounts = txns.map(t => t.amount).sort((a, b) => a - b);
            const median = amounts[Math.floor(amounts.length / 2)];
            if (median < 1) return; // ignore micro-amounts

            // Coefficient of variation for amount — measures how fixed the price is
            const amtMean = amounts.reduce((s, v) => s + v, 0) / amounts.length;
            const amtStd = Math.sqrt(amounts.reduce((s, v) => s + (v - amtMean) ** 2, 0) / amounts.length);
            const amtCoV = amtMean > 0 ? amtStd / amtMean : 1;

            // Adaptive threshold: tight for fixed subs, loose for variable bills
            const amtThreshold = amtCoV < 0.03 ? 0.05 : amtCoV < 0.15 ? 0.25 : 0.40;
            const consistent = txns.filter(t => Math.abs(t.amount - median) / median <= amtThreshold);
            if (consistent.length < 2) return;

            // ── Step 5: Interval analysis — no hard cap, evaluate all bands ──
            const intervals = [];
            for (let i = 1; i < consistent.length; i++) {
                const diff = (consistent[i].date - consistent[i - 1].date) / 86400000;
                if (diff >= 4) intervals.push(diff); // only filter out same-day duplicates
            }
            if (intervals.length === 0) return;

            const avgInterval = intervals.reduce((s, v) => s + v, 0) / intervals.length;
            const intStd = Math.sqrt(intervals.reduce((s, v) => s + (v - avgInterval) ** 2, 0) / intervals.length);
            const intCoV = avgInterval > 0 ? intStd / avgInterval : 1;

            // Match to a frequency band
            const band = FREQ_BANDS.find(b => avgInterval >= b.min && avgInterval <= b.max);
            if (!band) return;

            // ── Step 6: Confidence scoring (0–100) ──
            let confidence = 0;

            // Occurrences: 2=15, 3=25, 4=35, 5+=45 pts
            confidence += Math.min(45, consistent.length * 10 + 5);

            // Interval regularity: lower CoV = more regular = more pts (up to 35)
            confidence += Math.max(0, Math.round((1 - Math.min(intCoV * 2.5, 1)) * 35));

            // Amount fixedness: lower CoV = higher pts (up to 15)
            confidence += Math.max(0, Math.round((1 - Math.min(amtCoV * 4, 1)) * 15));

            // Recency bonus: last payment within 1.5x the interval = +5
            const daysSinceLast = (Date.now() - consistent[consistent.length - 1].date) / 86400000;
            if (daysSinceLast < band.days * 1.5) confidence += 5;

            // Known subscription brand = always high confidence floor
            const isKnownSub = KNOWN_SUBS.some(k => key.includes(k));
            if (isKnownSub) confidence = Math.max(confidence, 75);

            confidence = Math.min(100, Math.max(0, Math.round(confidence)));
            if (confidence < 30) return; // not convincing enough

            // ── Step 7: Transaction type classification ──
            let type;
            if (isKnownSub || amtCoV < 0.02) type = 'Subscription';
            else if (amtCoV < 0.12) type = 'Fixed Bill';
            else type = 'Variable Bill';

            // ── Step 8: Next due date + day-of-month estimate ──
            const lastPayment = consistent[consistent.length - 1];
            const nextDue = new Date(lastPayment.date.getTime() + band.days * 86400000);
            const dayOfMonth = band.label === 'Monthly'
                ? Math.round(consistent.reduce((s, t) => s + t.date.getDate(), 0) / consistent.length)
                : null;

            recurring.push({
                merchant: consistent[0].desc.substring(0, 28).trim(),
                category: consistent[0].category,
                type,
                confidence,
                avgAmount: Math.round(median * 100) / 100,
                amountVariability: Math.round(amtCoV * 100), // % how much amount varies
                frequency: band.label,
                intervalDays: band.days,
                occurrences: consistent.length,
                lastDate: lastPayment.origDate,
                nextDue: nextDue.toISOString().slice(0, 10),
                dayOfMonth,
                totalSpent: Math.round(consistent.reduce((s, t) => s + t.amount, 0) * 100) / 100,
                isActive: daysSinceLast < band.days * 2.5,
                txIds: new Set(consistent.map(t => t.id)),
            });
        });

        return recurring
            .filter(r => r.isActive)
            .sort((a, b) => b.confidence - a.confidence || b.avgAmount - a.avgAmount);
    }, [transactions]);

    // Top merchants by spend
    const topMerchants = useMemo(() => {
        const cleanMerchant = (desc) => desc
            .replace(/#\S+/g, '').replace(/\*\S+/g, '').replace(/\b\d{4,}\b/g, '')
            .replace(/[^a-zA-Z0-9 '&]/g, ' ').replace(/\s+/g, ' ').trim()
            .replace(/\b\w/g, c => c.toUpperCase()).substring(0, 28).trim();
        const map = {};
        dashboardTx.filter(t => t.amount < 0 && isCashflow(t.category) && !transferTxIds.has(t.id)).forEach(t => {
            const key = cleanMerchant(t.description);
            if (!key || key.length < 2) return;
            if (!map[key]) map[key] = { name: key, total: 0, count: 0, category: t.category };
            map[key].total += Math.abs(t.amount);
            map[key].count++;
        });
        return Object.values(map)
            .map(m => ({ ...m, monthly: m.total / dashboardRange.months }))
            .sort((a, b) => b.total - a.total)
            .slice(0, 10);
    }, [dashboardTx, dashboardRange, transferTxIds]);

    // Month-over-month category trends
    const categoryTrends = useMemo(() => {
        if (dashboardTx.length === 0) return {};
        const catMonthMap = {};
        dashboardTx.filter(t => t.amount < 0 && isCashflow(t.category) && !transferTxIds.has(t.id)).forEach(t => {
            const d = new Date(t.date);
            if (isNaN(d)) return;
            const month = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
            const cat = t.category || 'Other';
            if (!catMonthMap[cat]) catMonthMap[cat] = {};
            catMonthMap[cat][month] = (catMonthMap[cat][month] || 0) + Math.abs(t.amount);
        });
        const trends = {};
        Object.entries(catMonthMap).forEach(([cat, monthData]) => {
            const months = Object.keys(monthData).sort();
            if (months.length < 2) { trends[cat] = 'stable'; return; }
            // Compare last 3 months average vs first 3 months average
            const firstHalf = months.slice(0, Math.ceil(months.length / 2));
            const secondHalf = months.slice(Math.ceil(months.length / 2));
            const avgFirst = firstHalf.reduce((s, m) => s + monthData[m], 0) / firstHalf.length;
            const avgSecond = secondHalf.reduce((s, m) => s + monthData[m], 0) / secondHalf.length;
            const change = avgFirst > 0 ? ((avgSecond - avgFirst) / avgFirst) * 100 : 0;
            if (change > 15) trends[cat] = 'rising';
            else if (change < -15) trends[cat] = 'falling';
            else trends[cat] = 'stable';
        });
        return trends;
    }, [dashboardTx, transferTxIds]);

    // Day-of-week spending heatmap
    const weekdaySpending = useMemo(() => {
        const days = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
        const map = days.map(d => ({ day: d, total: 0, count: 0 }));
        dashboardTx.filter(t => t.amount < 0 && isCashflow(t.category) && !transferTxIds.has(t.id)).forEach(t => {
            const d = new Date(t.date);
            if (isNaN(d)) return;
            map[d.getDay()].total += Math.abs(t.amount);
            map[d.getDay()].count++;
        });
        const maxTotal = Math.max(...map.map(d => d.total), 1);
        return map.map(d => ({ ...d, avg: d.count > 0 ? d.total / (dashboardRange.months || 1) : 0, pct: d.total / maxTotal }));
    }, [dashboardTx, dashboardRange, transferTxIds]);

    // Set of recurring transaction IDs (for marking in table)
    const recurringTxKeys = useMemo(() => {
        const keys = new Set();
        recurringPayments.forEach(rp => rp.txIds?.forEach(id => keys.add(id)));
        return keys;
    }, [recurringPayments]);

    // ── Suspicious Transaction Flags ──
    const suspiciousFlags = useMemo(() => {
        const flags = new Map(); // id → { reason, severity }
        const spending = transactions.filter(t => t.amount < 0 && isCashflow(t.category) && !transferTxIds.has(t.id));

        // Helper: normalize merchant key (first 28 chars, lowercase, strip trailing numbers/noise)
        const merchantKey = (desc) => desc.trim().toLowerCase().replace(/\s+#?\d+$/, '').replace(/\s{2,}/g, ' ').slice(0, 28);

        // 1. Exact same-day duplicates: same description + amount + accountId, same day
        const dayDupSeen = new Map();
        [...transactions].sort((a, b) => a.date.localeCompare(b.date)).forEach(t => {
            const key = `${merchantKey(t.description)}|${t.amount}|${t.accountId}|${t.date}`;
            const existing = dayDupSeen.get(key);
            if (existing) {
                flags.set(t.id, { reason: 'Same-day duplicate', severity: 'warn' });
                flags.set(existing.id, { reason: 'Same-day duplicate', severity: 'warn' });
            } else {
                dayDupSeen.set(key, t);
            }
        });

        // 2. Near-duplicates: group by merchant+amount+account, then find pairs within 3 days
        // O(n log n) vs the previous O(n²) nested loop
        const nearDupGroups = new Map();
        spending.forEach(t => {
            const key = `${merchantKey(t.description)}|${Math.round(Math.abs(t.amount) * 100)}|${t.accountId}`;
            if (!nearDupGroups.has(key)) nearDupGroups.set(key, []);
            nearDupGroups.get(key).push(t);
        });
        nearDupGroups.forEach(group => {
            if (group.length < 2) return;
            const grpSorted = group.sort((a, b) => a.date.localeCompare(b.date));
            for (let i = 0; i < grpSorted.length - 1; i++) {
                const dayDiff = (new Date(grpSorted[i + 1].date) - new Date(grpSorted[i].date)) / 86400000;
                if (dayDiff === 0) continue; // handled by rule 1
                if (dayDiff <= 3) {
                    if (!flags.has(grpSorted[i].id))     flags.set(grpSorted[i].id,     { reason: 'Possible duplicate (within 3 days)', severity: 'warn' });
                    if (!flags.has(grpSorted[i + 1].id)) flags.set(grpSorted[i + 1].id, { reason: 'Possible duplicate (within 3 days)', severity: 'warn' });
                }
            }
        });

        // 3. Merchant appearing more times per month than its historical norm
        // Build: merchantKey → { monthKey → [txs] }
        const merchantMonths = {};
        spending.forEach(t => {
            const mk = merchantKey(t.description);
            const month = t.date.slice(0, 7);
            if (!merchantMonths[mk]) merchantMonths[mk] = {};
            if (!merchantMonths[mk][month]) merchantMonths[mk][month] = [];
            merchantMonths[mk][month].push(t);
        });
        Object.entries(merchantMonths).forEach(([mk, months]) => {
            const monthCounts = Object.values(months).map(txs => txs.length);
            if (monthCounts.length < 2) return; // need history
            const avgPerMonth = monthCounts.reduce((s, v) => s + v, 0) / monthCounts.length;
            // Flag months where count is 2× the average AND average is < 3 (not a daily coffee shop)
            if (avgPerMonth >= 3) return; // expected high-freq merchant
            Object.values(months).forEach(txs => {
                if (txs.length >= Math.max(2, Math.ceil(avgPerMonth * 2.5))) {
                    txs.forEach(t => {
                        if (!flags.has(t.id)) flags.set(t.id, { reason: `Appears ${txs.length}× this month (avg ${avgPerMonth.toFixed(1)}×/mo)`, severity: 'warn' });
                    });
                }
            });
        });

        // 4. A merchant that ONLY appears in one month with 4+ hits — possible fraud burst
        // Threshold raised to 4 (was 3) to reduce false positives on new subscriptions/merchants.
        // Skip if already identified as recurring.
        const recurringIds = new Set(recurringPayments.flatMap(rp => rp.txIds ? [...rp.txIds] : []));
        Object.entries(merchantMonths).forEach(([mk, months]) => {
            if (Object.keys(months).length !== 1) return;
            const txs = Object.values(months)[0];
            if (txs.length >= 4 && !txs.some(t => recurringIds.has(t.id))) {
                txs.forEach(t => {
                    if (!flags.has(t.id)) flags.set(t.id, { reason: `${txs.length} charges, only in one month`, severity: 'warn' });
                });
            }
        });

        // 5. Large cash/ATM withdrawals > $400 round number
        // Threshold raised to $400 (was $200) — weekly $200 cash budgets are normal.
        transactions.forEach(t => {
            if (t.amount < -400 && Math.abs(t.amount) % 50 === 0) {
                const d = t.description.toLowerCase();
                if (d.includes('atm') || d.includes('cash') || d.includes('withdrawal') || d.includes('withdra')) {
                    if (!flags.has(t.id)) flags.set(t.id, { reason: 'Large cash withdrawal', severity: 'info' });
                }
            }
        });

        // 6. Unusually large single transaction (> 4× the per-transaction avg for that category)
        const catAmounts = {};
        spending.forEach(t => {
            if (!catAmounts[t.category]) catAmounts[t.category] = [];
            catAmounts[t.category].push(Math.abs(t.amount));
        });
        spending.forEach(t => {
            const arr = catAmounts[t.category];
            if (!arr || arr.length < 3) return;
            const avg = arr.reduce((s, v) => s + v, 0) / arr.length;
            if (Math.abs(t.amount) > avg * 4 && Math.abs(t.amount) > 80) {
                if (!flags.has(t.id)) flags.set(t.id, { reason: `Unusually large for ${t.category}`, severity: 'info' });
            }
        });

        return flags;
    }, [transactions, transferTxIds, recurringPayments]);

    // ═══ V5: DASHBOARD INTELLIGENCE ═══

    // Financial Health Score (0-100) with factor breakdown
    const healthScore = useMemo(() => {
        if (transactions.length === 0) return null;
        let score = 50;
        const factors = [];

        // Factor 1: Savings Rate
        const savingsRate = summary.monthlyIncome > 0 ? (summary.monthlyNet / summary.monthlyIncome) * 100 : 0;
        let srPoints = savingsRate >= 20 ? 20 : savingsRate >= 10 ? 10 : savingsRate >= 0 ? 0 : -15;
        score += srPoints;
        factors.push({ name: 'Savings Rate', value: savingsRate.toFixed(1) + '%', status: savingsRate >= 20 ? 'great' : savingsRate >= 10 ? 'good' : savingsRate >= 0 ? 'fair' : 'poor', desc: savingsRate >= 20 ? 'Saving 20%+ of income' : savingsRate >= 10 ? 'Saving 10–20% — on track' : savingsRate >= 0 ? 'Saving less than 10%' : 'Spending more than earning' });

        // Factor 2: Debt Burden (DTI)
        // A monthly payment of zero means "not filled in yet" far more often than
        // "debt-free", so the debt-free bonus is only given when nothing is owed.
        // Otherwise a freshly imported profile carrying five figures of debt scored
        // as though it had none.
        const hasBalances = totalDebtBalance > 0;
        const dti = summary.monthlyIncome > 0 ? (totalDebtPayments / summary.monthlyIncome) * 100 : 0;
        const paymentsKnown = totalDebtPayments > 0;
        let dtiPoints;
        if (!hasBalances) dtiPoints = 10;
        else if (!paymentsKnown) dtiPoints = 0;
        else dtiPoints = dti < 20 ? 5 : dti > 40 ? -15 : dti > 30 ? -10 : 0;
        score += dtiPoints;
        factors.push({
            name: 'Debt Burden',
            value: !hasBalances ? '0%' : !paymentsKnown ? 'Add payments' : dti.toFixed(1) + '%',
            status: !hasBalances ? 'great' : !paymentsKnown ? 'fair' : dti < 20 ? 'good' : dti < 35 ? 'fair' : 'poor',
            desc: !hasBalances ? 'No debt payments'
                : !paymentsKnown ? 'Enter monthly payments on the Debts tab for an accurate figure'
                : dti < 20 ? 'Healthy debt level' : dti < 35 ? 'Moderate debt load' : 'High debt burden',
        });

        // Factor 2b: Debt Load — what is owed against a year of income. Payment-based
        // DTI alone says nothing about the size of the hole, which is the thing a
        // recovery plan exists to close.
        const annualIncome = summary.monthlyIncome * 12;
        if (hasBalances && annualIncome > 0) {
            const loadRatio = totalDebtBalance / annualIncome;
            const loadPoints = loadRatio < 0.15 ? 5 : loadRatio < 0.35 ? 0 : loadRatio < 0.6 ? -8 : loadRatio < 1 ? -14 : -20;
            score += loadPoints;
            factors.push({
                name: 'Debt Load',
                value: (loadRatio * 100).toFixed(0) + '% of income',
                status: loadRatio < 0.15 ? 'great' : loadRatio < 0.35 ? 'good' : loadRatio < 0.6 ? 'fair' : 'poor',
                desc: `${fmt(totalDebtBalance)} owed against ${fmt(annualIncome)} of yearly income`,
            });
        }

        // Factor 2c: Net worth — the single number a recovery plan moves.
        if (netWorth && Number.isFinite(netWorth.net) && (netWorth.assets > 0 || netWorth.liabilities > 0)) {
            const nw = netWorth.net;
            const nwPoints = nw > 0 ? 8 : nw > -5000 ? 0 : nw > -25000 ? -8 : -14;
            score += nwPoints;
            factors.push({
                name: 'Net Worth',
                value: fmt(nw),
                status: nw > 0 ? 'great' : nw > -5000 ? 'fair' : 'poor',
                desc: nw > 0 ? 'You own more than you owe' : 'You owe more than you own — this is what the plan closes',
            });
        }

        // Factor 3: Spending Trend
        const fallingCount = Object.values(categoryTrends).filter(t => t === 'falling').length;
        const risingCount = Object.values(categoryTrends).filter(t => t === 'rising').length;
        score += fallingCount * 3 - risingCount * 3;
        factors.push({ name: 'Spending Trend', value: risingCount > 0 ? `${risingCount} rising` : fallingCount > 0 ? `${fallingCount} falling` : 'Stable', status: risingCount > fallingCount ? 'poor' : fallingCount > risingCount ? 'good' : 'fair', desc: risingCount > fallingCount ? `${risingCount} categories trending up` : fallingCount > 0 ? `${fallingCount} categories trending down — good` : 'Spending patterns stable' });

        // Factor 4: Bills Awareness
        if (recurringPayments.length > 0) score += 5;
        factors.push({ name: 'Bills Tracked', value: recurringPayments.length + ' detected', status: recurringPayments.length >= 4 ? 'good' : recurringPayments.length > 0 ? 'fair' : 'poor', desc: recurringPayments.length >= 4 ? 'Recurring bills identified' : recurringPayments.length > 0 ? 'Some recurring payments found' : 'No recurring patterns found' });

        // Factor 5: Income Consistency (CoV)
        const incomeByMonth = {};
        transactions.filter(t => t.amount > 0 && isCashflow(t.category) && !transferTxIds.has(t.id)).forEach(t => {
            const m = t.date.slice(0, 7);
            incomeByMonth[m] = (incomeByMonth[m] || 0) + t.amount;
        });
        const incomeVals = Object.values(incomeByMonth);
        let incomeConsistency = 'Variable';
        if (incomeVals.length >= 3) {
            const mean = incomeVals.reduce((s, v) => s + v, 0) / incomeVals.length;
            const variance = incomeVals.reduce((s, v) => s + Math.pow(v - mean, 2), 0) / incomeVals.length;
            const cov = mean > 0 ? Math.sqrt(variance) / mean : 1;
            incomeConsistency = cov < 0.1 ? 'Consistent' : cov < 0.25 ? 'Mostly Steady' : cov < 0.5 ? 'Variable' : 'Irregular';
            if (cov < 0.1) score += 5;
            else if (cov < 0.25) score += 2;
            else if (cov >= 0.5) score -= 5;
            factors.push({ name: 'Income Stability', value: incomeConsistency, status: cov < 0.1 ? 'great' : cov < 0.25 ? 'good' : cov < 0.5 ? 'fair' : 'poor', desc: cov < 0.1 ? 'Income is very steady' : cov < 0.25 ? 'Income is mostly predictable' : cov < 0.5 ? 'Income varies month to month' : 'Highly irregular income' });
        }

        const grade = Math.max(0, Math.min(100, Math.round(score)));
        const label = grade >= 80 ? 'Excellent' : grade >= 65 ? 'Good' : grade >= 50 ? 'Fair' : grade >= 35 ? 'Needs Work' : 'Critical';
        const color = grade >= 80 ? '#0ecb81' : grade >= 65 ? '#3b82f6' : grade >= 50 ? '#f59e0b' : grade >= 35 ? '#f97316' : '#ef4444';
        return { score: grade, label, color, savingsRate, dti, factors };
    }, [transactions, summary, totalDebtPayments, totalDebtBalance, netWorth, categoryTrends, recurringPayments, transferTxIds]);

    // Month-over-Month category comparison
    const momComparison = useMemo(() => {
        if (dashboardTx.length === 0) return [];
        const catMonth = {};
        dashboardTx.filter(t => t.amount < 0 && isCashflow(t.category) && !transferTxIds.has(t.id)).forEach(t => {
            const d = new Date(t.date);
            if (isNaN(d)) return;
            const m = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
            const cat = t.category || 'Other';
            if (!catMonth[cat]) catMonth[cat] = {};
            catMonth[cat][m] = (catMonth[cat][m] || 0) + Math.abs(t.amount);
        });
        const allMonths = [...new Set(dashboardTx.map(t => { const d = new Date(t.date); return isNaN(d) ? null : `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`; }).filter(Boolean))].sort();
        if (allMonths.length < 2) return [];
        const latest = allMonths[allMonths.length - 1];
        const prev = allMonths[allMonths.length - 2];
        return Object.entries(catMonth)
            .map(([cat, months]) => {
                const cur = months[latest] || 0;
                const prv = months[prev] || 0;
                const change = prv > 0 ? ((cur - prv) / prv) * 100 : cur > 0 ? 100 : 0;
                return { category: cat, current: cur, previous: prv, change, currentMonth: latest, prevMonth: prev };
            })
            .filter(c => c.current > 0 || c.previous > 0)
            .sort((a, b) => Math.abs(b.change) - Math.abs(a.change));
    }, [dashboardTx, transferTxIds]);

    // Cash Flow Waterfall
    const cashFlowWaterfall = useMemo(() => {
        if (dashboardTx.length === 0) return [];
        const fixedTotal = recurringPayments.filter(r => r.frequency === 'Monthly').reduce((s, r) => s + r.avgAmount, 0);
        const variableSpending = summary.monthlySpending - fixedTotal;
        return [
            { name: 'Income', value: summary.monthlyIncome, fill: '#0ecb81', type: 'income' },
            { name: 'Fixed Bills', value: -fixedTotal, fill: '#f43f5e', type: 'expense' },
            { name: 'Variable', value: -Math.max(0, variableSpending), fill: '#f59e0b', type: 'expense' },
            { name: 'Debt Payments', value: -totalDebtPayments, fill: '#e11d48', type: 'expense' },
            { name: 'Left Over', value: Math.max(0, summary.monthlyIncome - summary.monthlySpending - totalDebtPayments), fill: '#06b6d4', type: 'savings' },
        ];
    }, [summary, recurringPayments, totalDebtPayments, dashboardTx]);

    // Upcoming Bills (next 14 days)
    const upcomingBills = useMemo(() => {
        const today = new Date();
        const in14 = new Date(today.getTime() + 14 * 24 * 60 * 60 * 1000);
        return recurringPayments
            .filter(rp => {
                const due = new Date(rp.nextDue);
                return due >= today && due <= in14;
            })
            .sort((a, b) => a.nextDue.localeCompare(b.nextDue));
    }, [recurringPayments]);

    // Auto-suggested budgets (based on last 3 month average per category)
    const autoBudgets = useMemo(() => {
        if (dashboardTx.length === 0) return [];
        const catMonth = {};
        dashboardTx.filter(t => t.amount < 0 && isCashflow(t.category) && !transferTxIds.has(t.id)).forEach(t => {
            const d = new Date(t.date);
            if (isNaN(d)) return;
            const m = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
            const cat = t.category || 'Other';
            if (!catMonth[cat]) catMonth[cat] = {};
            catMonth[cat][m] = (catMonth[cat][m] || 0) + Math.abs(t.amount);
        });
        const allMonths = [...new Set(Object.values(catMonth).flatMap(m => Object.keys(m)))].sort();
        const lastMonth = allMonths[allMonths.length - 1];
        if (!lastMonth) return [];
        return Object.entries(catMonth)
            .map(([cat, months]) => {
                const vals = Object.values(months);
                const avg = vals.reduce((s, v) => s + v, 0) / vals.length;
                const budget = Math.ceil(avg / 10) * 10; // round up to nearest 10
                const actual = months[lastMonth] || 0;
                const pct = budget > 0 ? (actual / budget) * 100 : 0;
                return { category: cat, budget, actual, pct, over: actual > budget };
            })
            .sort((a, b) => b.actual - a.actual)
            .slice(0, 8);
    }, [dashboardTx, transferTxIds]);

    // Anomaly detection
    const anomalies = useMemo(() => {
        if (dashboardTx.length === 0) return [];
        const catMonth = {};
        dashboardTx.filter(t => t.amount < 0 && isCashflow(t.category) && !transferTxIds.has(t.id)).forEach(t => {
            const d = new Date(t.date);
            if (isNaN(d)) return;
            const m = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
            const cat = t.category || 'Other';
            if (!catMonth[cat]) catMonth[cat] = {};
            catMonth[cat][m] = (catMonth[cat][m] || 0) + Math.abs(t.amount);
        });
        const flags = [];
        Object.entries(catMonth).forEach(([cat, months]) => {
            const vals = Object.values(months);
            if (vals.length < 3) return;
            const avg = vals.slice(0, -1).reduce((s, v) => s + v, 0) / (vals.length - 1);
            const latest = vals[vals.length - 1];
            const ratio = avg > 0 ? latest / avg : 0;
            if (ratio > 1.25 && latest - avg > 50) flags.push({ category: cat, latest, avg, ratio, type: 'high' });
            else if (ratio < 0.75 && avg - latest > 50 && latest > 0) flags.push({ category: cat, latest, avg, ratio, type: 'low' });
        });
        return flags.sort((a, b) => b.ratio - a.ratio);
    }, [dashboardTx, transferTxIds]);

    // Income source breakdown
    const incomeSources = useMemo(() => {
        const map = {};
        dashboardTx.filter(t => t.amount > 0 && isCashflow(t.category) && !transferTxIds.has(t.id)).forEach(t => {
            const key = t.description.substring(0, 22).trim();
            if (!map[key]) map[key] = { name: key, total: 0, count: 0 };
            map[key].total += t.amount;
            map[key].count++;
        });
        return Object.values(map)
            .map(s => ({ ...s, monthly: s.total / (dashboardRange.months || 1) }))
            .sort((a, b) => b.total - a.total)
            .slice(0, 8);
    }, [dashboardTx, dashboardRange, transferTxIds]);

    // Subscription audit
    const subscriptionAudit = useMemo(() => {
        return recurringPayments
            .filter(rp =>
                rp.category === 'Subscriptions' ||
                rp.category === 'Entertainment' ||
                ['netflix','spotify','disney','apple','youtube','hbo','adobe','amazon prime','rogers','patreon','microsoft','hulu','linkedin','dropbox','paramount','crave','peloton'].some(k => rp.merchant.toLowerCase().includes(k))
            )
            .map(rp => {
                const entry = SUBSCRIPTION_CATALOG.find(c => rp.merchant.toLowerCase().includes(c.match));
                return { ...rp, canonicalName: entry?.name || rp.merchant, cat: entry?.cat || 'Subscription', tip: entry?.tip || 'Review if still actively used — cancel if not used in the last 30 days.' };
            });
    }, [recurringPayments]);


    // ── SAVINGS CALCULATIONS (v2: uses monthly averages) ──
    const savingsData = useMemo(() => {
        const monthlyIncome = summary.monthlyIncome || 0;
        const monthlyExpenses = summary.monthlySpending;
        const canSave = Math.max(0, summary.monthlyNet);
        const emergencyTarget3 = summary.monthlySpending * 3;
        const emergencyTarget6 = summary.monthlySpending * 6;
        const monthsTo3 = canSave > 0 ? Math.ceil(emergencyTarget3 / canSave) : Infinity;
        const monthsTo6 = canSave > 0 ? Math.ceil(emergencyTarget6 / canSave) : Infinity;
        const debtProjections = debts.map(d => {
            const bal = Number(d.amount) || 0;
            const pmt = Number(d.monthlyPayment) || 0;
            const rate = (Number(d.interestRate) || 0) / 100 / 12;
            if (pmt <= 0) return { ...d, monthsToPayoff: Infinity, totalInterest: 0 };
            let remaining = bal, months = 0, totalInterest = 0;
            while (remaining > 0 && months < 600) {
                const interest = remaining * rate;
                totalInterest += interest;
                remaining = remaining + interest - pmt;
                months++;
            }
            return { ...d, monthsToPayoff: months, totalInterest: Math.round(totalInterest * 100) / 100 };
        });
        return { canSave, emergencyTarget3, emergencyTarget6, monthsTo3, monthsTo6, debtProjections, monthlyIncome, monthlyExpenses };
    }, [summary, debts, totalDebtPayments]);


    // ── DEBT PAYOFF STRATEGIES (Avalanche vs Snowball) ──
    const debtStrategies = useMemo(() => {
        const eligible = debts.filter(d => Number(d.amount) > 0 && Number(d.monthlyPayment) > 0);
        if (eligible.length === 0) return null;
        const simulate = (sortFn) => {
            let pool = eligible.map(d => ({
                id: d.id, name: d.name,
                balance: Number(d.amount),
                rate: (Number(d.interestRate) || 0) / 100 / 12,
                min: Number(d.monthlyPayment),
            }));
            const budget = pool.reduce((s, d) => s + d.min, 0);
            let months = 0, totalInterest = 0;
            const payoffOrder = [];
            while (pool.length > 0 && months < 600) {
                months++;
                pool.forEach(d => { const i = d.balance * d.rate; totalInterest += i; d.balance += i; });
                pool.sort(sortFn);
                let remaining = budget;
                // Pay minimum on non-target debts
                for (let i = 1; i < pool.length; i++) {
                    const pay = Math.min(pool[i].min, pool[i].balance, remaining);
                    pool[i].balance -= pay; remaining -= pay;
                }
                // Throw everything remaining at target debt
                pool[0].balance = Math.max(0, pool[0].balance - remaining);
                const paid = pool.filter(d => d.balance < 0.01);
                paid.forEach(d => payoffOrder.push({ name: d.name, month: months }));
                pool = pool.filter(d => d.balance >= 0.01);
            }
            return { months, totalInterest: Math.round(totalInterest * 100) / 100, payoffOrder };
        };
        const avalanche = simulate((a, b) => b.rate - a.rate);   // highest rate first
        const snowball  = simulate((a, b) => a.balance - b.balance); // smallest balance first

        // Strategy 3: Minimum Only — pay only minimums, no rollover freed funds
        const simulateMinOnly = () => {
            let pool = eligible.map(d => ({ id: d.id, name: d.name, balance: Number(d.amount), rate: (Number(d.interestRate) || 0) / 100 / 12, min: Number(d.minimumPayment || d.monthlyPayment) }));
            let months = 0, totalInterest = 0;
            const payoffOrder = [];
            while (pool.length > 0 && months < 600) {
                months++;
                pool.forEach(d => { const i = d.balance * d.rate; totalInterest += i; d.balance += i; });
                pool.forEach(d => { d.balance = Math.max(0, d.balance - d.min); });
                const paid = pool.filter(d => d.balance < 0.01);
                paid.forEach(d => payoffOrder.push({ name: d.name, month: months }));
                pool = pool.filter(d => d.balance >= 0.01);
            }
            return { months, totalInterest: Math.round(totalInterest * 100) / 100, payoffOrder };
        };

        // Strategy 4: Hybrid — snowball to clear first debt quickly, then avalanche
        const simulateHybrid = () => {
            let pool = eligible.map(d => ({ id: d.id, name: d.name, balance: Number(d.amount), rate: (Number(d.interestRate) || 0) / 100 / 12, min: Number(d.monthlyPayment) }));
            const budget = pool.reduce((s, d) => s + d.min, 0);
            let months = 0, totalInterest = 0;
            const payoffOrder = [];
            let useSnowball = true;
            while (pool.length > 0 && months < 600) {
                months++;
                pool.forEach(d => { const i = d.balance * d.rate; totalInterest += i; d.balance += i; });
                // Switch to avalanche after first debt is cleared
                if (useSnowball) pool.sort((a, b) => a.balance - b.balance);
                else pool.sort((a, b) => b.rate - a.rate);
                let remaining = budget;
                for (let i = 1; i < pool.length; i++) { const pay = Math.min(pool[i].min, pool[i].balance, remaining); pool[i].balance -= pay; remaining -= pay; }
                pool[0].balance = Math.max(0, pool[0].balance - remaining);
                const paid = pool.filter(d => d.balance < 0.01);
                if (paid.length > 0) { useSnowball = false; paid.forEach(d => payoffOrder.push({ name: d.name, month: months })); }
                pool = pool.filter(d => d.balance >= 0.01);
            }
            return { months, totalInterest: Math.round(totalInterest * 100) / 100, payoffOrder };
        };

        const minimumOnly = simulateMinOnly();
        const hybrid = simulateHybrid();

        return { avalanche, snowball, hybrid, minimumOnly, interestSaved: Math.round((snowball.totalInterest - avalanche.totalInterest) * 100) / 100, totalBudget: eligible.reduce((s, d) => s + Number(d.monthlyPayment), 0) };
    }, [debts]);



    // ── FINANCIAL PRIORITY STACK ──
    const priorityStack = useMemo(() => {
        const monthlyExpenses = summary.monthlySpending;
        const buffer1k = 1000;
        const fund3mo = monthlyExpenses * 3;
        const fund6mo = monthlyExpenses * 6;
        const highRateDebts = debts.filter(d => Number(d.interestRate) >= 8 && Number(d.amount) > 0);
        const savingsAccGoal = savingsGoals.find(g => g.name.toLowerCase().includes('emergency') || g.name.toLowerCase().includes('fund'));
        const efCurrent = savingsAccGoal ? Number(savingsAccGoal.current) || 0 : 0;
        const steps = [
            { id: 1, label: 'Cover Essential Expenses', desc: 'Housing, food, utilities, and transport come first', done: summary.monthlyIncome >= monthlyExpenses, icon: '🏠' },
            { id: 2, label: 'Build a $1,000 Buffer', desc: 'Small emergency buffer stops you going into debt for surprises', done: efCurrent >= buffer1k, target: buffer1k, current: Math.min(efCurrent, buffer1k), icon: '🛡️' },
            { id: 3, label: 'Make All Minimum Payments', desc: 'Never miss a minimum — late fees and credit damage cost more', done: totalDebtPayments > 0 || debts.length === 0, icon: '💳' },
            { id: 4, label: '3-Month Emergency Fund', desc: `Target ${fmt(fund3mo)} — covers job loss or major repair`, done: efCurrent >= fund3mo, target: fund3mo, current: Math.min(efCurrent, fund3mo), icon: '⛑️' },
            { id: 5, label: 'Attack High-Interest Debt', desc: highRateDebts.length > 0 ? `You have ${highRateDebts.length} debt${highRateDebts.length > 1 ? 's' : ''} above 8% APR — avalanche or snowball` : 'No high-interest debt — great!', done: highRateDebts.length === 0, icon: '🔥' },
            { id: 6, label: '6-Month Emergency Fund', desc: `Target ${fmt(fund6mo)} — full safety net`, done: efCurrent >= fund6mo, target: fund6mo, current: Math.min(efCurrent, fund6mo), icon: '🏦' },
            { id: 7, label: 'Invest (RRSP / TFSA)', desc: 'Once debts are under control, put surplus into registered accounts', done: false, icon: '📈' },
        ];
        const activeStep = steps.findIndex(s => !s.done);
        return { steps, activeStep };
    }, [summary, debts, totalDebtPayments, savingsGoals]);

    // ── ACTION PLAN (3 clear priority actions for dashboard) ──
    const actionPlan = useMemo(() => {
        if (transactions.length === 0) return [];
        const actions = [];
        const highRateDebts = debts.filter(d => Number(d.interestRate) >= 8 && Number(d.amount) > 0).sort((a, b) => Number(b.interestRate) - Number(a.interestRate));
        const topSpend = [...categoryData].sort((a, b) => b.monthly - a.monthly).find(c => ['Food & Dining', 'Shopping', 'Entertainment', 'Subscriptions', 'Transport'].includes(c.name));
        const savingsRate = summary.monthlyIncome > 0 ? (summary.monthlyNet / summary.monthlyIncome) * 100 : 0;

        // Priority 1: Close monthly gap if in deficit
        if (summary.monthlyNet < 0) {
            actions.push({
                icon: '🚨',
                priority: 'critical',
                title: 'Close your monthly gap',
                desc: `You're spending ${fmt(Math.abs(summary.monthlyNet))}/mo more than you earn. Find cuts in your top spending category first.`,
                action: 'View Diagnostics',
                tab: 'myrecovery',
            });
        }
        // Priority 1 (or 2): Attack highest-rate debt
        if (highRateDebts.length > 0) {
            actions.push({
                icon: '🔥',
                priority: summary.monthlyNet < 0 ? 'high' : 'critical',
                title: `Attack ${highRateDebts[0].name}`,
                desc: `At ${highRateDebts[0].interestRate}% APR, this debt costs you roughly ${fmt((Number(highRateDebts[0].amount) * Number(highRateDebts[0].interestRate) / 100) / 12)}/mo in interest. Every extra dollar here is a guaranteed return.`,
                action: 'View Debts',
                tab: 'debts',
            });
        }
        // Savings rate action
        if (savingsRate < 10 && summary.monthlyNet >= 0) {
            actions.push({
                icon: '💰',
                priority: 'medium',
                title: 'Automate your savings',
                desc: `You can save ${fmt(savingsData.canSave)}/mo. Set up an automatic transfer on payday — even ${fmt(Math.max(50, savingsData.canSave * 0.5))}/mo builds to ${fmt(Math.max(50, savingsData.canSave * 0.5) * 12)} in a year.`,
                action: 'View Goals',
                tab: 'myrecovery',
            });
        }
        // Top spend cut
        if (topSpend && actions.length < 3) {
            actions.push({
                icon: '✂️',
                priority: 'medium',
                title: `Trim ${topSpend.name}`,
                desc: `Your biggest cuttable expense is ${fmt(topSpend.monthly)}/mo. A 20% reduction frees ${fmt(topSpend.monthly * 0.2)}/mo — that's ${fmt(topSpend.monthly * 0.2 * 12)}/yr.`,
                action: 'See Breakdown',
                tab: 'dashboard',
            });
        }
        // Default positive action if all is well
        if (actions.length === 0) {
            actions.push({
                icon: '📈',
                priority: 'low',
                title: 'Start investing',
                desc: `Great position — positive cash flow and manageable debt. Your next step is maximizing your TFSA (${fmt(7000)} room/year) then RRSP contributions.`,
                action: 'View Net Worth',
                tab: 'networth',
            });
        }
        return actions.slice(0, 3);
    }, [transactions, debts, summary, categoryData, savingsData]);

    // ── SPENDING CUTS CALCULATOR ──
    const spendingCuts = useMemo(() => {
        const cuttable = ['Food & Dining', 'Shopping', 'Entertainment', 'Subscriptions', 'Transport'];
        return categoryData
            .filter(c => cuttable.includes(c.name) && c.monthly > 0)
            .sort((a, b) => b.monthly - a.monthly)
            .slice(0, 4)
            .map(c => {
                const freed = c.monthly * 0.25;
                const monthsFaster = savingsGoals.length > 0
                    ? savingsGoals.map(g => {
                        const remaining = Math.max(0, (Number(g.target) || 0) - (Number(g.current) || 0));
                        const baseRate = savingsData.canSave > 0 ? savingsData.canSave : 0;
                        const newRate = baseRate + freed;
                        if (baseRate <= 0 || remaining <= 0) return null;
                        const baseMo = Math.ceil(remaining / baseRate);
                        const newMo = Math.ceil(remaining / newRate);
                        return { name: g.name, fasterBy: baseMo - newMo };
                    }).filter(Boolean)
                    : [];
                const moPayoffFn = (bal, pmt, r) => {
                    if (pmt <= 0) return 999;
                    if (r <= 0) return Math.ceil(bal / pmt);
                    if (pmt <= bal * r) return 999;
                    return Math.ceil(-Math.log(1 - (r * bal / pmt)) / Math.log(1 + r));
                };
                const debtFaster = debts
                    .filter(d => Number(d.amount) > 0 && Number(d.monthlyPayment) > 0)
                    .slice(0, 3)
                    .map(d => {
                        const bal = Number(d.amount);
                        const pmt = Number(d.monthlyPayment);
                        const r = (Number(d.interestRate) || 0) / 100 / 12;
                        const current = moPayoffFn(bal, pmt, r);
                        const withExtra = moPayoffFn(bal, pmt + freed, r);
                        const fasterBy = current < 999 && withExtra < 999 ? current - withExtra : 0;
                        return fasterBy > 0 ? { name: d.name, fasterBy } : null;
                    }).filter(Boolean);
                return { category: c.name, monthly: c.monthly, freed: Math.round(freed * 100) / 100, monthsFaster, debtFaster };
            });
    }, [categoryData, savingsGoals, savingsData]);


    // ── THIS MONTH SO FAR ──
    const thisMonth = useMemo(() => {
        const now = new Date();
        const key = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
        const dayOfMonth = now.getDate();
        const daysInMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
        const txThisMonth = transactions.filter(t =>
            t.date.startsWith(key) && isCashflow(t.category) && !transferTxIds.has(t.id)
        );
        const spentSoFar = txThisMonth.filter(t => t.amount < 0).reduce((s, t) => s + Math.abs(t.amount), 0);
        const earnedSoFar = txThisMonth.filter(t => t.amount > 0).reduce((s, t) => s + t.amount, 0);
        const pace = dayOfMonth > 0 ? (spentSoFar / dayOfMonth) * daysInMonth : 0;
        return {
            key, dayOfMonth, daysInMonth,
            spentSoFar, earnedSoFar,
            pace: Math.round(pace),
            vsAvg: summary.monthlySpending > 0 ? pace - summary.monthlySpending : null,
            pctOfMonth: Math.round((dayOfMonth / daysInMonth) * 100),
        };
    }, [transactions, transferTxIds, summary]);

    // ── RUNWAY (months of savings runway if currently in deficit) ──
    const runway = useMemo(() => {
        if (summary.monthlyNet >= 0) return null;
        const deficit = Math.abs(summary.monthlyNet);
        const totalSavings = netWorth.balTotal + netWorth.assetTotal;
        if (totalSavings <= 0) return { months: 0, critical: true };
        const months = totalSavings / deficit;
        return { months: Math.floor(months), critical: months < 3 };
    }, [summary, netWorth]);

    // ── SAVINGS RATE SPARKLINE (last 6 months) ──
    const savingsRateTrend = useMemo(() => {
        if (monthlyData.length < 2) return [];
        return [...monthlyData]
            .sort((a, b) => a.month.localeCompare(b.month))
            .slice(-6)
            .map(m => ({
                month: m.month.slice(5) + '/' + m.month.slice(2, 4),
                rate: m.income > 0 ? Math.round(((m.income - m.expenses) / m.income) * 100) : 0,
            }));
    }, [monthlyData]);

    // ── WINS (positive reinforcement) ──
    const wins = useMemo(() => {
        if (transactions.length === 0) return [];
        const w = [];
        if (summary.monthlyNet > 0) w.push({ icon: '✅', text: `Positive cash flow — saving ${fmt(summary.monthlyNet)}/mo` });
        if (healthScore && healthScore.score >= 65) w.push({ icon: '🏆', text: `Health score ${healthScore.score} — ${healthScore.label}` });
        const fallingCats = Object.entries(categoryTrends).filter(([, t]) => t === 'falling').map(([c]) => c);
        if (fallingCats.length > 0) w.push({ icon: '📉', text: `${fallingCats.slice(0, 2).join(', ')} spending is trending down` });
        if (totalDebtBalance === 0 && debts.length === 0) w.push({ icon: '🎉', text: 'No debt tracked — keep it up!' });
        if (savingsGoals.some(g => Number(g.current) >= Number(g.target))) w.push({ icon: '🎯', text: 'A savings goal is fully funded!' });
        if (healthScore && healthScore.dti < 15 && totalDebtPayments > 0) w.push({ icon: '💪', text: `Debt-to-income at ${healthScore.dti.toFixed(0)}% — well managed` });
        return w.slice(0, 4);
    }, [transactions, summary, healthScore, categoryTrends, totalDebtBalance, debts, savingsGoals, totalDebtPayments]);

    // ── WEEKLY FOCUS (top 1 priority action — upgraded with steps + time) ──
    const weeklyFocus = useMemo(() => {
        if (transactions.length === 0) return null;
        const highRateDebt = debts.filter(d => Number(d.interestRate) >= 8).sort((a, b) => Number(b.interestRate) - Number(a.interestRate))[0];
        const topSpend = [...categoryData].sort((a, b) => b.monthly - a.monthly).find(c => ['Food & Dining','Shopping','Entertainment','Subscriptions'].includes(c.name));
        const extraAmt = fmt(Math.max(50, savingsData.canSave * 0.7));
        if (summary.monthlyNet < 0) {
            return { icon: '🔥', title: 'Audit every subscription you pay for', detail: `You're spending more than you earn. Most people find $50–$150/mo in forgotten or unused subscriptions. That's your fastest win right now.`, steps: ['Open your bank app and look at every recurring charge from the last 30 days', 'Write them all down — total them up', 'Cancel anything you haven\'t actively used this month, starting with the most expensive'], time: '20 min', urgency: 'critical', tab: 'myrecovery' };
        } else if (highRateDebt) {
            return { icon: '🎯', title: `Send an extra payment to ${highRateDebt.name}`, detail: `At ${highRateDebt.interestRate}% APR this is a guaranteed ${highRateDebt.interestRate}% return on every dollar — better than any savings account.`, steps: ['Log into your bank and go to Bill Payments', `Add ${highRateDebt.lender || highRateDebt.name} as a payee if not already there`, `Send an extra one-time payment of ${extraAmt} today — not next week, today`], time: '10 min', urgency: 'high', tab: 'debts' };
        } else if (topSpend && topSpend.monthly > 200) {
            return { icon: '✂️', title: `Cut your ${topSpend.name} spending by 20%`, detail: `At ${fmt(topSpend.monthly)}/mo, a 20% cut frees ${fmt(topSpend.monthly * 0.2)}/mo — that's ${fmt(topSpend.monthly * 0.2 * 12)}/yr. Small habit change, real money.`, steps: ['Open Spend Check and find your top 3 merchants in this category', `Set yourself a personal monthly limit of ${fmt(topSpend.monthly * 0.8)}`, 'Delete one app or unsubscribe from one service right now while you\'re thinking about it'], time: '5 min', urgency: 'medium', tab: 'myrecovery' };
        } else {
            const saveAmt = fmt(Math.max(50, savingsData.canSave * 0.5));
            return { icon: '💰', title: 'Set up an automatic savings transfer', detail: `Paying yourself before you see the money is the most effective habit in personal finance. Set up ${saveAmt}/mo today.`, steps: ['Log into your bank and find Recurring Transfers or Automatic Savings', `Create a transfer of ${saveAmt} to your savings account`, 'Set the date to 1 day after your payday so it moves before you spend it'], time: '5 min', urgency: 'low', tab: 'myrecovery' };
        }
    }, [transactions, debts, summary, categoryData, savingsData]);

    // ── SITUATION SUMMARY (plain English — for desperate user who needs a verdict) ──
    const situationSummary = useMemo(() => {
        if (transactions.length === 0) return null;
        const parts = [];
        if (summary.monthlyNet < -500) {
            parts.push(`You're spending ${fmt(Math.abs(summary.monthlyNet))} more than you earn every month. That gap is the root cause of everything else.`);
        } else if (summary.monthlyNet < 0) {
            parts.push(`You're spending ${fmt(Math.abs(summary.monthlyNet))}/mo more than you earn — a small gap that compounds fast.`);
        } else if (summary.monthlyNet < 300) {
            parts.push(`You're barely breaking even — ${fmt(summary.monthlyNet)}/mo left after all expenses. Very little room to work with.`);
        } else {
            parts.push(`You have ${fmt(summary.monthlyNet)}/mo left after all expenses — that's your tool to work with.`);
        }
        const highRateDebt = debts.filter(d => Number(d.interestRate) >= 10).sort((a, b) => Number(b.interestRate) - Number(a.interestRate))[0];
        if (highRateDebt) {
            const annualInterest = Number(highRateDebt.amount) * Number(highRateDebt.interestRate) / 100;
            parts.push(`Your ${highRateDebt.name} at ${highRateDebt.interestRate}% APR is costing roughly ${fmt(annualInterest / 12)}/mo in interest alone — money that builds nothing.`);
        } else if (totalDebtBalance > 0) {
            parts.push(`You're carrying ${fmt(totalDebtBalance)} in total debt.`);
        }
        const topSpend = [...categoryData].sort((a, b) => b.monthly - a.monthly).find(c => !['Income', 'Transfers', 'Debt Payments'].includes(c.name));
        if (topSpend && topSpend.monthly > 150) parts.push(`Biggest spending category: ${topSpend.name} at ${fmt(topSpend.monthly)}/mo.`);
        return parts.join(' ');
    }, [transactions, summary, totalDebtBalance, debts, categoryData]);

    // ── SURVIVABILITY VERDICT ──
    const survivabilityVerdict = useMemo(() => {
        if (transactions.length === 0) return null;
        const dti = healthScore?.dti || 0;
        const isDeficit = summary.monthlyNet < 0;
        const highDebt = totalDebtBalance > summary.monthlyIncome * 12;
        const moToDebtFree = totalDebtBalance > 0 && totalDebtPayments > 0 ? Math.ceil(totalDebtBalance / totalDebtPayments) : null;
        if (isDeficit && (dti > 40 || totalDebtBalance > summary.monthlyIncome * 18)) {
            return { label: 'Critical — Act Now', color: 'rose', message: `This is a serious situation — but people come back from worse. Your only job right now is to stop the bleeding: close the ${fmt(Math.abs(summary.monthlyNet))}/mo gap. Everything else comes after.`, timeline: 'Focus on 30 days at a time. Don\'t look at the full picture yet — just the next step.' };
        } else if (isDeficit || dti > 30 || highDebt) {
            return { label: 'Tight — But Fixable', color: 'amber', message: `You\'re in a tight spot, but this is genuinely fixable. Most people in a similar position reach positive cash flow within 3–6 months by cutting one or two key expenses. The debt feels permanent — it isn\'t.`, timeline: moToDebtFree ? `At current payments: debt-free in ~${moToDebtFree} months. A small amount of extra effort each month cuts that significantly.` : 'Add your debts to see a payoff timeline.' };
        } else {
            return { label: 'Manageable — Stay Consistent', color: 'emerald', message: `Your situation is manageable. Positive cash flow means you have something to work with. The main risk right now is inaction — high-interest debt costs you real money every single month you carry it.`, timeline: moToDebtFree ? `At current payments: debt-free in ~${moToDebtFree} months. Every extra dollar you throw at it accelerates that.` : 'You\'re on solid ground. Focus on building a 3-month emergency fund next.' };
        }
    }, [transactions, summary, totalDebtBalance, totalDebtPayments, debts, healthScore]);

    // ── DO NOTHING PROJECTION (12-month cost of inaction) ──
    const doNothingProjection = useMemo(() => {
        if (transactions.length === 0 || totalDebtBalance === 0) return null;
        const monthlyInterest = debts.reduce((s, d) => s + Number(d.amount) * (Number(d.interestRate) || 0) / 100 / 12, 0);
        const interestThisYear = Math.round(monthlyInterest * 12);
        const monthlyDebtChange = Math.max(0, -summary.monthlyNet) + monthlyInterest - totalDebtPayments;
        const debtGrowth = Math.max(0, Math.round(monthlyDebtChange * 12));
        const debtIn12Months = totalDebtBalance + debtGrowth;
        if (interestThisYear < 100 && debtGrowth < 100) return null;
        return { interestThisYear, debtGrowth, debtIn12Months };
    }, [transactions, totalDebtBalance, debts, summary, totalDebtPayments]);

    // ── FINANCIAL SUMMARY FOR AI (v2: monthly figures) ──
    const financialContext = useMemo(() => {
        const totalMinPayments = debts.reduce((s, d) => s + (Number(d.minimumPayment) || Number(d.monthlyPayment) || 0), 0);
        const dti = summary.monthlyIncome > 0 ? ((totalMinPayments / summary.monthlyIncome) * 100).toFixed(1) : 'N/A';
        const accountLines = accounts.map(a => {
            const bal = accountBalances[a.id];
            return bal !== undefined ? `- ${a.accountName} (${a.accountType}): ${fmt(Number(bal))}` : null;
        }).filter(Boolean);
        const goalLines = savingsGoals.map(g => `- ${g.name}: ${fmt(Number(g.current || 0))} / ${fmt(Number(g.target))} (${g.target > 0 ? Math.round((Number(g.current || 0) / Number(g.target)) * 100) : 0}%)`);
        return `FINANCIAL DATA SUMMARY (${dataRange.label}, ${dataRange.months.toFixed(1)} months of data):
Monthly Income (avg): ${fmt(summary.monthlyIncome)}
Monthly Spending (avg): ${fmt(summary.monthlySpending)}
Monthly Net Cashflow: ${fmt(summary.monthlyNet)}
Period Total Income: ${fmt(summary.income)}
Period Total Spending: ${fmt(summary.spending)}
Total Transactions: ${transactions.length}
Financial Health Score: ${healthScore ? `${healthScore.score}/100 (${healthScore.label})` : 'N/A'}
Debt-to-Income Ratio: ${dti}%

NET WORTH:
Total Assets: ${fmt(netWorth.assets)}
Total Liabilities: ${fmt(netWorth.liabilities)}
Net Worth: ${fmt(netWorth.net)}

BANK ACCOUNTS:
${accountLines.length ? accountLines.join('\n') : 'No accounts connected.'}

SPENDING BY CATEGORY (monthly averages):
${categoryData.map(c => `- ${c.name}: ${fmt(c.monthly)}/mo (${c.pct.toFixed(1)}%, ${c.count} txns)`).join('\n')}

DEBTS:
${debts.length ? debts.map(d => `- ${d.name}: Balance ${fmt(d.amount)}, Min Payment ${fmt(d.minimumPayment || d.monthlyPayment)}/mo, Rate ${d.interestRate}%, Priority: ${d.priority}`).join('\n') : 'No debts entered.'}
Total Debt Balance: ${fmt(totalDebtBalance)}
Total Monthly Debt Payments: ${fmt(totalDebtPayments)}

SAVINGS GOALS:
${goalLines.length ? goalLines.join('\n') : 'No savings goals set.'}

RECURRING INCOME STREAMS (detected):
${recurringIncome.length
    ? recurringIncome.map(r => `- ${r.label} — ${r.cadence}, about ${fmt(r.perMonth)}/month across ${r.occurrences} payments (${r.first} to ${r.last})`).join('\n')
    : 'None detected.'}

SAVINGS CAPACITY:
Can save per month: ${fmt(savingsData.canSave)}
Emergency fund target (3mo): ${fmt(savingsData.emergencyTarget3)}
Emergency fund target (6mo): ${fmt(savingsData.emergencyTarget6)}
Months to 3-month fund: ${savingsData.monthsTo3 === Infinity ? 'N/A (negative cashflow)' : savingsData.monthsTo3}
Months to 6-month fund: ${savingsData.monthsTo6 === Infinity ? 'N/A (negative cashflow)' : savingsData.monthsTo6}`;
    }, [summary, categoryData, debts, totalDebtBalance, totalDebtPayments, savingsData, dataRange, accounts, accountBalances, netWorth, healthScore, savingsGoals, transactions, recurringIncome]);

    // ── AI CHAT (local model via Ollama) ──
    // Everything the advisor sees stays on this machine: the prompt goes to a
    // model running on localhost and no financial data leaves the device.
    const sendChat = useCallback(async (message, isAuto = false) => {
        if (!message.trim() && !isAuto) return;
        const model = ollamaModel;
        const userMsg = isAuto
            ? { role: 'user', content: message, isSystem: true }
            : { role: 'user', content: message };
        setChatMessages(prev => [...prev, userMsg]);
        setChatInput('');
        setChatLoading(true);

        const systemPrompt = `You are a senior financial advisor inside a Personal Financial Recovery App. Your single mission is to help the user achieve complete financial freedom — meaning: zero high-interest debt, a fully-funded 6-month emergency fund, consistent monthly savings, and a clear path to building wealth.

You have FULL access to the user's real financial data below. Always reference specific numbers. Be direct, warm, non-judgmental, and action-oriented. When things are bad, name them clearly but constructively. When things are good, celebrate. Format with clear headers and bullet points.

CORE PRINCIPLES you always apply:
1. Emergency fund before investing
2. High-interest debt is a financial emergency — attack it aggressively
3. Automate savings — pay yourself first
4. Cut lifestyle inflation before cutting necessities
5. Every dollar should have a job (zero-based thinking)
6. Small consistent wins compound into massive results

${financialContext}`;

        try {
            if (!model) throw new Error('Failed to fetch');
            const { suffix } = thinkingControls(model);
            // Keep the tail of the conversation only. The system prompt holds every
            // balance and category total, and it is what gets evicted first when the
            // window fills — the model would then answer money questions with no
            // money data and no error shown.
            const historyMsgs = [...chatMessages]
                .filter(m => !m.isSystem || m.role === 'user')
                .slice(-12)
                .map(m => ({ role: m.role === 'assistant' ? 'assistant' : 'user', content: m.content }));
            const msgs = [
                { role: 'system', content: systemPrompt },
                ...historyMsgs,
                { role: 'user', content: message + suffix },
            ];

            // Show the reply as it streams rather than freezing on a spinner.
            let streamed = '';
            setChatMessages(prev => [...prev, { role: 'assistant', content: '', streaming: true }]);
            const finish = (text, extra = {}) => setChatMessages(prev => {
                const next = [...prev];
                for (let i = next.length - 1; i >= 0; i--) {
                    if (next[i].streaming) { next[i] = { role: 'assistant', content: text, ...extra }; break; }
                }
                return next;
            });

            const reply = await ollamaChat({
                model,
                messages: msgs,
                numCtx: DEFAULT_NUM_CTX,
                onToken: (piece) => {
                    streamed += piece;
                    setChatMessages(prev => {
                        const next = [...prev];
                        for (let i = next.length - 1; i >= 0; i--) {
                            if (next[i].streaming) { next[i] = { ...next[i], content: streamed }; break; }
                        }
                        return next;
                    });
                },
            });

            setOllamaOnline(true);
            finish(reply || 'The model returned an empty response. Try asking again.', { model });
        } catch (err) {
            // Strip the placeholder before falling back so no empty bubble is left.
            setChatMessages(prev => prev.filter(m => !m.streaming));
            const msg = String(err?.message || err);
            const isOllamaDown = /Failed to fetch|ECONNREFUSED|NetworkError|net::ERR|Load failed/i.test(msg);
            if (isOllamaDown) {
                setOllamaOnline(false);
                // Seamless local fallback — the rule-based advisor still answers.
                const localData = { summary, categoryData, debts, totalDebtBalance, totalDebtPayments, healthScore, savingsData, priorityStack, wins, runway };
                setChatMessages(prev => [...prev, { role: 'assistant', content: localAdvisor(message, localData), isLocal: true }]);
            } else {
                setChatMessages(prev => [...prev, { role: 'assistant', content: `⚠️ ${msg}` }]);
            }
        }
        setChatLoading(false);
    }, [chatMessages, financialContext, ollamaModel, summary, categoryData, debts, totalDebtBalance, totalDebtPayments, healthScore, savingsData, priorityStack, wins, runway]);

    // Auto-generate report when advisor tab is first opened with data
    useEffect(() => {
        if (activeTab === 'advisor' && !advisorReportGenerated && transactions.length > 0) {
            setAdvisorReportGenerated(true);
            sendChat('Generate my comprehensive financial health report', true);
        }
    }, [activeTab, advisorReportGenerated, transactions.length]);

    useEffect(() => { chatEndRef.current?.scrollIntoView({ behavior: 'smooth' }); }, [chatMessages]);

    // ── ADD/EDIT DEBT (v4: expanded fields) ──
    const addDebt = useCallback(() => {
        if (!debtForm.name || !debtForm.amount) return;
        const entry = {
            ...debtForm,
            id: editingDebtId || `debt-${Date.now()}`,
            amount: Number(debtForm.amount),
            monthlyPayment: Number(debtForm.monthlyPayment) || 0,
            minimumPayment: Number(debtForm.minimumPayment) || Number(debtForm.monthlyPayment) || 0,
            interestRate: Number(debtForm.interestRate) || 0,
            monthsRemaining: Number(debtForm.monthsRemaining) || 0,
        };
        if (editingDebtId) {
            setDebts(prev => prev.map(d => d.id === editingDebtId ? entry : d));
            setEditingDebtId(null);
        } else {
            setDebts(prev => [...prev, entry]);
        }
        setDebtForm({ name: '', amount: '', monthlyPayment: '', minimumPayment: '', interestRate: '', type: 'debt', debtCategory: 'credit_card', monthsRemaining: '', priority: 'medium', lender: '', notes: '' });
    }, [debtForm, editingDebtId]);

    // ── ADD MANUAL TRANSACTION ──
    const addManualTransaction = useCallback(() => {
        if (!manualTxForm.date || !manualTxForm.description || !manualTxForm.amount) return;
        const rawAmt = Number(manualTxForm.amount);
        const amount = manualTxForm.type === 'expense' ? -Math.abs(rawAmt) : Math.abs(rawAmt);
        const accountId = manualTxForm.accountId || (accounts[0]?.id || 'manual');
        const tx = {
            id: `manual-${Date.now()}`,
            date: manualTxForm.date,
            description: manualTxForm.description,
            amount,
            category: manualTxForm.category || categorize(manualTxForm.description),
            accountId,
            manual: true,
        };
        setTransactions(prev => [...prev, tx]);
        setManualTxForm({ date: '', description: '', amount: '', category: 'Other', accountId: '', type: 'expense' });
        setShowManualTxForm(false);
    }, [manualTxForm, accounts]);

    const submitGhostManual = useCallback(() => {
        if (!ghostManualModal) return;
        const { item } = ghostManualModal;
        const accId = `acc-${Date.now()}-${Math.random().toString(36).slice(2)}`;
        const acc = {
            id: accId,
            fileName: null,
            accountName: ghostManualForm.name || item.label,
            accountType: item.accountType,
            manualEntry: true,
        };
        setAccounts(prev => [...prev, acc]);
        // Store balance
        const bal = Number(ghostManualForm.balance) || 0;
        if (bal !== 0) setAccountBalances(prev => ({ ...prev, [accId]: ghostManualForm.balance }));
        // For debt-type accounts, also create a debt entry
        const debtTypes = ['credit', 'loc', 'mortgage', 'vehicle'];
        if (debtTypes.includes(item.accountType) && bal > 0) {
            const categoryMap = { credit: 'credit_card', loc: 'line_of_credit', mortgage: 'mortgage', vehicle: 'car_loan' };
            setDebts(prev => [...prev, {
                id: `debt-${Date.now()}`,
                name: ghostManualForm.name || item.label,
                amount: String(Math.abs(bal)),
                monthlyPayment: ghostManualForm.monthlyPayment || '',
                minimumPayment: ghostManualForm.monthlyPayment || '',
                interestRate: ghostManualForm.interestRate || '',
                type: 'debt',
                debtCategory: categoryMap[item.accountType] || 'other',
                priority: 'medium',
                lender: '',
                notes: ghostManualForm.notes || '',
            }]);
        }
        setGhostManualModal(null);
        setGhostManualForm({ name: '', balance: '', interestRate: '', monthlyPayment: '', notes: '' });
    }, [ghostManualModal, ghostManualForm]);

    const editDebt = useCallback((debt) => {
        setDebtForm({ name: debt.name, amount: String(debt.amount), monthlyPayment: String(debt.monthlyPayment || ''), minimumPayment: String(debt.minimumPayment || ''), interestRate: String(debt.interestRate || ''), type: debt.type || 'debt', debtCategory: debt.debtCategory || 'credit_card', monthsRemaining: String(debt.monthsRemaining || ''), priority: debt.priority || 'medium', lender: debt.lender || '', notes: debt.notes || '' });
        setEditingDebtId(debt.id);
    }, []);

    const removeDebt = useCallback((id) => {
        setShowConfirm({ message: 'Delete this debt?', onConfirm: () => { setDebts(prev => prev.filter(d => d.id !== id)); setShowConfirm(null); } });
    }, []);

    // ── REASSIGN CATEGORY (with merchant learning) ──
    const reassignCategory = useCallback((txId, newCat) => {
        setTransactions(prev => prev.map(t => {
            if (t.id !== txId) return t;
            const key = normalizeForOverride(t.description);
            if (key) setMerchantOverrides(ov => ({ ...ov, [key]: newCat }));
            return { ...t, category: newCat };
        }));
    }, []);

    const removeTransaction = useCallback((txId) => {
        setShowConfirm({ message: 'Delete this transaction?', onConfirm: () => { setTransactions(prev => prev.filter(t => t.id !== txId)); setShowConfirm(null); } });
    }, []);

    // ── SAVINGS GOALS ──
    const addGoal = useCallback(() => {
        if (!goalForm.name || !goalForm.target) return;
        const entry = { ...goalForm, id: editingGoalId || `goal-${Date.now()}`, target: Number(goalForm.target), current: Number(goalForm.current) || 0 };
        if (editingGoalId) {
            setSavingsGoals(prev => prev.map(g => g.id === editingGoalId ? entry : g));
            setEditingGoalId(null);
        } else {
            setSavingsGoals(prev => [...prev, entry]);
        }
        setGoalForm({ name: '', target: '', current: '', deadline: '', icon: '🎯' });
        setShowGoalForm(false);
    }, [goalForm, editingGoalId]);

    const removeGoal = useCallback((id) => {
        setShowConfirm({ message: 'Delete this savings goal?', onConfirm: () => { setSavingsGoals(prev => prev.filter(g => g.id !== id)); setShowConfirm(null); } });
    }, []);

    const editGoal = useCallback((goal) => {
        setGoalForm({ name: goal.name, target: String(goal.target), current: String(goal.current || ''), deadline: goal.deadline || '', icon: goal.icon || '🎯' });
        setEditingGoalId(goal.id);
        setShowGoalForm(true);
    }, []);

    const updateGoalProgress = useCallback((goalId, newCurrent) => {
        setSavingsGoals(prev => prev.map(g => g.id === goalId ? { ...g, current: Math.max(0, Number(newCurrent) || 0) } : g));
    }, []);



    const saveNote = useCallback((txId, note) => {
        setTxNotes(prev => {
            if (!note.trim()) { const n = { ...prev }; delete n[txId]; return n; }
            return { ...prev, [txId]: note.trim() };
        });
    }, []);

    const clearAllData = useCallback(() => {
        setShowConfirm({
            message: 'Clear ALL data? This cannot be undone.', onConfirm: () => {
                setTransactions([]); setAccounts([]); setDebts([]); setStartingBalance(0); setChatMessages([]);
                setAccountBalances({}); setCategoryBudgets({}); setMerchantOverrides({}); setSavingsGoals([]);
                setNwAssets([]); setTxNotes({}); setPaystubs([]); setDismissedAdvisorItems(new Set());
                setAdvisorReportGenerated(false); setIsDemoMode(false);
                clearLS(currentLsKey);
                ['_recov_notes', '_dismissed_debt', '_tileOrder', '_taxChecklist', '_weekly_checkin', '_wfDone']
                    .forEach(suffix => clearLS(`${currentLsKey}${suffix}`));
                setShowConfirm(null);
            }
        });
    }, [currentLsKey]);

    const customTooltip = ({ active, payload, label }) => {
        if (!active || !payload?.length) return null;
        return (
            <div className="border rounded-lg p-3 shadow-2xl" style={{ background: '#0d0e17', borderColor: 'rgba(255,255,255,0.065)' }}>
                <p className="text-xs text-slate-400 mb-1">{label}</p>
                {payload.map((p, i) => (
                    <p key={i} className="text-sm font-mono" style={{ color: p.color }}>{p.name}: {fmt(p.value)}</p>
                ))}
            </div>
        );
    };

    /* ═══════════════════════════════════════
       MAIN LAYOUT
       ═══════════════════════════════════════ */
    if (!activeUser) {
        return <LoginScreen onSelect={handleSelectUser} darkMode={darkMode} />;
    }

    return (
        <div className="app-shell">
            {darkMode ? <GalaxyBackground /> : <SunlightBackground />}

            {/* ── TOP NAV ── */}
            <header className="topbar">
                {/* Logo */}
                <div className="topnav-logo">
                    <div className="logo-mark">
                        <DollarSign size={13} className="text-black" strokeWidth={2.8} />
                    </div>
                    <div>
                        <div className="wordmark">Recovery</div>
                        <div className="wordmark-sub">Finance OS</div>
                    </div>
                </div>

                {/* Nav tabs */}
                <nav className="topnav-tabs">
                    {TABS.map(tab => {
                        const legacyMyRecovery = tab.id === 'myrecovery' && ['recovery','savings','doctor'].includes(activeTab);
                        const isActive = activeTab === tab.id || legacyMyRecovery;
                        return (
                            <button key={tab.id} onClick={() => setActiveTab(tab.id)}
                                className={`topnav-item ${isActive ? 'active' : ''}`}>
                                <tab.icon size={13} strokeWidth={isActive ? 2.2 : 1.7} />
                                <span>{tab.label}</span>
                            </button>
                        );
                    })}
                </nav>

                {/* Right: user + actions */}
                <div className="topbar-right">
                    {/* User badge */}
                    <div style={{ display: 'flex', alignItems: 'center', gap: 6, padding: '4px 8px', borderRadius: 8, background: 'rgba(56,191,255,0.06)', border: '1px solid rgba(56,191,255,0.15)' }}>
                        <div style={{ width: 22, height: 22, borderRadius: '50%', background: 'linear-gradient(135deg, #38BFFF, #A78BFA)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0, fontSize: 11, fontWeight: 700, color: '#030810' }}>
                            {activeUser[0].toUpperCase()}
                        </div>
                        <span style={{ fontSize: 11, fontWeight: 600, color: '#e2e8f0', maxWidth: 80, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{activeUser}</span>
                        <button onClick={handleSwitchUser} title="Switch User" style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#64748b', padding: 0, display: 'flex', alignItems: 'center' }}>
                            <ArrowUpRight size={11} style={{ transform: 'rotate(180deg)' }} />
                        </button>
                    </div>
                    <button onClick={() => setDarkMode(v => !v)} className="topnav-action" title={darkMode ? 'Switch to light mode' : 'Switch to dark mode'}>
                        {darkMode ? <Sun size={13} /> : <Moon size={13} />}
                    </button>
                    <button onClick={() => setShowProfilesModal(true)} className="topnav-action" title="Sessions">
                        <User size={12} />
                    </button>
                    {transactions.length > 0 && (
                        <button onClick={clearAllData} className="topnav-action danger" title="Clear all data">
                            <X size={12} />
                        </button>
                    )}
                </div>
            </header>

            {/* Page content */}
            <main className="page-content" key={activeTab}>
                <ErrorBoundary resetKey={activeTab}>
                {activeTab === 'dashboard' && <Dashboard
                    summary={summary}
                    netWorth={netWorth}
                    healthScore={healthScore}
                    categoryData={categoryData}
                    budgetProgress={budgetProgress}
                    monthlyData={monthlyData}
                    insights={insights}
                    recurringPayments={recurringPayments}
                    topMerchants={topMerchants}
                    categoryTrends={categoryTrends}
                    totalDebtBalance={totalDebtBalance}
                    totalDebtPayments={totalDebtPayments}
                    dataRange={dataRange}
                    dashboardRange={dashboardRange}
                    availableMonths={availableMonths}
                    priorityStack={priorityStack}
                    savingsData={savingsData}
                    debtStrategies={debtStrategies}
                    subscriptionAudit={subscriptionAudit}
                    actionPlan={actionPlan}
                    wins={wins}
                    runway={runway}
                    autoBudgets={autoBudgets}
                    transactions={transactions}
                    accounts={accounts}
                    debts={debts}
                    savingsGoals={savingsGoals}
                    isDemoMode={isDemoMode}
                    dashboardPeriod={dashboardPeriod}
                    tileOrder={tileOrder}
                    piePeriod={piePeriod}
                    drillCategory={drillCategory}
                    selectedCategory={selectedCategory}
                    expandedStep={expandedStep}
                    categoryBudgets={categoryBudgets}
                    showBudgetEditor={showBudgetEditor}
                    weeklyFocusDone={weeklyFocusDone}
                    calendarMonth={calendarMonth}
                    calendarDayPopover={calendarDayPopover}
                    merchantOverrides={merchantOverrides}
                    transferTxIds={transferTxIds}
                    dashboardTx={dashboardTx}
                    startingBalance={startingBalance}
                    setActiveTab={setActiveTab}
                    setDashboardPeriod={setDashboardPeriod}
                    setTileOrder={setTileOrder}
                    setPiePeriod={setPiePeriod}
                    setDrillCategory={setDrillCategory}
                    setSelectedCategory={setSelectedCategory}
                    setExpandedStep={setExpandedStep}
                    setCategoryBudgets={setCategoryBudgets}
                    setShowBudgetEditor={setShowBudgetEditor}
                    setWeeklyFocusDone={setWeeklyFocusDone}
                    setCalendarMonth={setCalendarMonth}
                    setCalendarDayPopover={setCalendarDayPopover}
                    loadDemoData={loadDemoData}
                    customTooltip={customTooltip}
                />}
                {activeTab === 'myrecovery' && <MyRecovery
                    summary={summary}
                    netWorth={netWorth}
                    totalDebtBalance={totalDebtBalance}
                    totalDebtPayments={totalDebtPayments}
                    savingsData={savingsData}
                    priorityStack={priorityStack}
                    categoryData={categoryData}
                    healthScore={healthScore}
                    recurringPayments={recurringPayments}
                    suspiciousFlags={suspiciousFlags}
                    budgetProgress={budgetProgress}
                    spendingCuts={spendingCuts}
                    debtStrategies={debtStrategies}
                    transferTxIds={transferTxIds}
                    wins={wins}
                    runway={runway}
                    subscriptionAudit={subscriptionAudit}
                    transactions={transactions}
                    accounts={accounts}
                    debts={debts}
                    autoBudgets={autoBudgets}
                    dashboardTx={dashboardTx}
                    accountBalances={accountBalances}
                    nwAssets={nwAssets}
                    savingsGoals={savingsGoals}
                    recoverySubTab={recoverySubTab}
                    showWeeklyCheckin={showWeeklyCheckin}
                    weeklyCheckinForm={weeklyCheckinForm}
                    weeklyCheckin={weeklyCheckin}
                    expandedStep={expandedStep}
                    pdfExporting={pdfExporting}
                    recoveryNotes={recoveryNotes}
                    calendarMonth={calendarMonth}
                    calendarDayPopover={calendarDayPopover}
                    categoryBudgets={categoryBudgets}
                    showGoalForm={showGoalForm}
                    editingGoalId={editingGoalId}
                    goalForm={goalForm}
                    merchantOverrides={merchantOverrides}
                    setRecoverySubTab={setRecoverySubTab}
                    setShowWeeklyCheckin={setShowWeeklyCheckin}
                    setWeeklyCheckinForm={setWeeklyCheckinForm}
                    setWeeklyCheckin={setWeeklyCheckin}
                    setExpandedStep={setExpandedStep}
                    setPdfExporting={setPdfExporting}
                    setRecoveryNotes={setRecoveryNotes}
                    setCalendarMonth={setCalendarMonth}
                    setCalendarDayPopover={setCalendarDayPopover}
                    setActiveTab={setActiveTab}
                    setCategoryBudgets={setCategoryBudgets}
                    setShowGoalForm={setShowGoalForm}
                    setEditingGoalId={setEditingGoalId}
                    setGoalForm={setGoalForm}
                    setSavingsGoals={setSavingsGoals}
                    customTooltip={customTooltip}
                    addGoal={addGoal}
                    removeGoal={removeGoal}
                    editGoal={editGoal}
                    updateGoalProgress={updateGoalProgress}
                />}
                {(activeTab === 'finances' || activeTab === 'transactions' || activeTab === 'debts') && <MyFinances
                    transferTxIds={transferTxIds}
                    suspiciousFlags={suspiciousFlags}
                    recurringPayments={recurringPayments}
                    dataRange={dataRange}
                    savingsData={savingsData}
                    debtStrategies={debtStrategies}
                    totalDebtBalance={totalDebtBalance}
                    totalDebtPayments={totalDebtPayments}
                    transactions={transactions}
                    accounts={accounts}
                    accountBalances={accountBalances}
                    debts={debts}
                    isDemoMode={isDemoMode}
                    txSearch={txSearch}
                    txCatFilter={txCatFilter}
                    txPage={txPage}
                    txSort={txSort}
                    txDateFrom={txDateFrom}
                    txDateTo={txDateTo}
                    txAccountFilter={txAccountFilter}
                    txNotes={txNotes}
                    expandedNoteTxId={expandedNoteTxId}
                    showManualTxForm={showManualTxForm}
                    manualTxForm={manualTxForm}
                    importSummary={importSummary}
                    csvError={csvError}
                    unsupportedFileMsg={unsupportedFileMsg}
                    showCsvGuide={showCsvGuide}
                    expandedAccountId={expandedAccountId}
                    dismissedAdvisorItems={dismissedAdvisorItems}
                    ghostManualModal={ghostManualModal}
                    ghostManualForm={ghostManualForm}
                    ghostUploadType={ghostUploadType}
                    dupWarning={dupWarning}
                    dragActive={dragActive}
                    csvLoading={csvLoading}
                    pendingUpload={pendingUpload}
                    sameCardPrompt={sameCardPrompt}
                    financesSubTab={financesSubTab}
                    editingDebtId={editingDebtId}
                    dismissedDebtPrompts={dismissedDebtPrompts}
                    debtCelebration={debtCelebration}
                    extraPaymentInput={extraPaymentInput}
                    merchantOverrides={merchantOverrides}
                    debtForm={debtForm}
                    setTxSearch={setTxSearch}
                    setTxCatFilter={setTxCatFilter}
                    setTxPage={setTxPage}
                    setTxDateFrom={setTxDateFrom}
                    setTxDateTo={setTxDateTo}
                    setTxAccountFilter={setTxAccountFilter}
                    setTxSort={setTxSort}
                    setExpandedNoteTxId={setExpandedNoteTxId}
                    setShowManualTxForm={setShowManualTxForm}
                    setManualTxForm={setManualTxForm}
                    setImportSummary={setImportSummary}
                    setCsvError={setCsvError}
                    setUnsupportedFileMsg={setUnsupportedFileMsg}
                    setShowCsvGuide={setShowCsvGuide}
                    setDismissedAdvisorItems={setDismissedAdvisorItems}
                    setGhostManualModal={setGhostManualModal}
                    setGhostManualForm={setGhostManualForm}
                    setGhostUploadType={setGhostUploadType}
                    setDragActive={setDragActive}
                    setPendingUpload={setPendingUpload}
                    setFinancesSubTab={setFinancesSubTab}
                    setEditingDebtId={setEditingDebtId}
                    setDismissedDebtPrompts={setDismissedDebtPrompts}
                    setDebtCelebration={setDebtCelebration}
                    setExtraPaymentInput={setExtraPaymentInput}
                    setSameCardPrompt={setSameCardPrompt}
                    setDupWarning={setDupWarning}
                    setMerchantOverrides={setMerchantOverrides}
                    setActiveTab={setActiveTab}
                    setAccountBalances={setAccountBalances}
                    setDebtForm={setDebtForm}
                    updateAccount={updateAccount}
                    removeAccount={removeAccount}
                    reassignCategory={reassignCategory}
                    removeTransaction={removeTransaction}
                    addManualTransaction={addManualTransaction}
                    submitGhostManual={submitGhostManual}
                    handleFiles={handleFiles}
                    addDebt={addDebt}
                    editDebt={editDebt}
                    removeDebt={removeDebt}
                    saveNote={saveNote}
                    clearAllData={clearAllData}
                    loadDemoData={loadDemoData}
                    openAccountDetailProp={openAccountDetail}
                    closeAccountDetailProp={closeAccountDetail}
                    fileInputRef={fileInputRef}
                    ghostFileInputRef={ghostFileInputRef}
                    onDrop={onDrop}
                    onDragOver={onDragOver}
                    onDragLeave={onDragLeave}
                    recurringTxKeys={recurringTxKeys}
                />}
                {activeTab === 'ledger' && <Ledger
                    transactions={transactions}
                    accounts={accounts}
                    accountBalances={accountBalances}
                    txSearch={txSearch}
                    txCatFilter={txCatFilter}
                    txDateFrom={txDateFrom}
                    txDateTo={txDateTo}
                    txPage={txPage}
                    setTxSearch={setTxSearch}
                    setTxCatFilter={setTxCatFilter}
                    setTxDateFrom={setTxDateFrom}
                    setTxDateTo={setTxDateTo}
                    setTxPage={setTxPage}
                    setActiveTab={setActiveTab}
                    dataRange={dataRange}
                    transferTxIds={transferTxIds}
                />}
                {activeTab === 'networth' && <NetWorth
                    netWorth={netWorth}
                    nwTrend={nwTrend}
                    nwAssets={nwAssets}
                    nwAssetForm={nwAssetForm}
                    accounts={accounts}
                    accountBalances={accountBalances}
                    debts={debts}
                    expandedNwGroups={expandedNwGroups}
                    setNwAssetForm={setNwAssetForm}
                    setExpandedNwGroups={setExpandedNwGroups}
                    setNwAssets={setNwAssets}
                    customTooltip={customTooltip}
                />}
                {activeTab === 'advisor' && <AIAdvisor
                    chatMessages={chatMessages}
                    chatInput={chatInput}
                    chatLoading={chatLoading}
                    advisorReportGenerated={advisorReportGenerated}
                    transactions={transactions}
                    ollamaOnline={ollamaOnline}
                    ollamaModels={ollamaModels}
                    ollamaModel={ollamaModel}
                    setOllamaModel={setOllamaModel}
                    showOllamaGuide={showOllamaGuide}
                    setChatInput={setChatInput}
                    setAdvisorReportGenerated={setAdvisorReportGenerated}
                    setActiveTab={setActiveTab}
                    setShowOllamaGuide={setShowOllamaGuide}
                    sendChat={sendChat}
                    chatEndRef={chatEndRef}
                />}
                {activeTab === 'tax' && <TaxIncome
                    summary={summary}
                    incomeProfile={incomeProfile}
                    incomeHoursPerWeek={incomeHoursPerWeek}
                    paystubs={paystubs}
                    paystubProcessing={paystubProcessing}
                    showManualPaystub={showManualPaystub}
                    manualPaystub={manualPaystub}
                    rrspContribution={rrspContribution}
                    taxChecklist={taxChecklist}
                    transactions={transactions}
                    savingsGoals={savingsGoals}
                    showIncomeModal={showIncomeModal}
                    setIncomeProfile={setIncomeProfile}
                    setIncomeHoursPerWeek={setIncomeHoursPerWeek}
                    setPaystubs={setPaystubs}
                    setPaystubProcessing={setPaystubProcessing}
                    setShowManualPaystub={setShowManualPaystub}
                    setManualPaystub={setManualPaystub}
                    setRrspContribution={setRrspContribution}
                    setTaxChecklist={setTaxChecklist}
                    setShowIncomeModal={setShowIncomeModal}
                />}
                {/* legacy routes for bookmarked tabs — redirect to myrecovery component */}
                {(activeTab === 'recovery' || activeTab === 'savings' || activeTab === 'doctor') && <MyRecovery
                    summary={summary}
                    netWorth={netWorth}
                    totalDebtBalance={totalDebtBalance}
                    totalDebtPayments={totalDebtPayments}
                    savingsData={savingsData}
                    priorityStack={priorityStack}
                    categoryData={categoryData}
                    healthScore={healthScore}
                    recurringPayments={recurringPayments}
                    suspiciousFlags={suspiciousFlags}
                    budgetProgress={budgetProgress}
                    spendingCuts={spendingCuts}
                    debtStrategies={debtStrategies}
                    transferTxIds={transferTxIds}
                    wins={wins}
                    runway={runway}
                    subscriptionAudit={subscriptionAudit}
                    transactions={transactions}
                    accounts={accounts}
                    debts={debts}
                    autoBudgets={autoBudgets}
                    dashboardTx={dashboardTx}
                    accountBalances={accountBalances}
                    nwAssets={nwAssets}
                    savingsGoals={savingsGoals}
                    recoverySubTab={recoverySubTab}
                    showWeeklyCheckin={showWeeklyCheckin}
                    weeklyCheckinForm={weeklyCheckinForm}
                    weeklyCheckin={weeklyCheckin}
                    expandedStep={expandedStep}
                    pdfExporting={pdfExporting}
                    recoveryNotes={recoveryNotes}
                    calendarMonth={calendarMonth}
                    calendarDayPopover={calendarDayPopover}
                    categoryBudgets={categoryBudgets}
                    showGoalForm={showGoalForm}
                    editingGoalId={editingGoalId}
                    goalForm={goalForm}
                    merchantOverrides={merchantOverrides}
                    setRecoverySubTab={setRecoverySubTab}
                    setShowWeeklyCheckin={setShowWeeklyCheckin}
                    setWeeklyCheckinForm={setWeeklyCheckinForm}
                    setWeeklyCheckin={setWeeklyCheckin}
                    setExpandedStep={setExpandedStep}
                    setPdfExporting={setPdfExporting}
                    setRecoveryNotes={setRecoveryNotes}
                    setCalendarMonth={setCalendarMonth}
                    setCalendarDayPopover={setCalendarDayPopover}
                    setActiveTab={setActiveTab}
                    setCategoryBudgets={setCategoryBudgets}
                    setShowGoalForm={setShowGoalForm}
                    setEditingGoalId={setEditingGoalId}
                    setGoalForm={setGoalForm}
                    setSavingsGoals={setSavingsGoals}
                    customTooltip={customTooltip}
                    addGoal={addGoal}
                    removeGoal={removeGoal}
                    editGoal={editGoal}
                    updateGoalProgress={updateGoalProgress}
                />}
                </ErrorBoundary>
            </main>

            {/* Onboarding */}
            {!onboardingDone && transactions.length === 0 && (
                <div className="fixed inset-0 z-[200] flex items-center justify-center bg-black/80 backdrop-blur-lg animate-fade-in">
                    <div className="glass-card glass-card-premium max-w-lg w-full mx-4 p-8 space-y-6 animate-scale-spring">
                        <div className="text-center">
                            <div className="w-14 h-14 rounded-xl flex items-center justify-center mx-auto mb-5" style={{ background: '#0ecb81' }}>
                                <DollarSign size={26} className="text-black" strokeWidth={2.8} />
                            </div>
                            <h2 className="text-2xl font-bold text-white mb-2">Welcome to Financial Recovery</h2>
                            <p className="text-slate-400 text-sm">Your private, local-first financial dashboard. No accounts. No cloud. Your data stays on your device.</p>
                        </div>

                        <div className="space-y-3">
                            {[
                                { icon: '📂', title: 'Upload your bank CSV', desc: 'Export from your bank website and drag-drop into the Transactions tab. Supports TD Bank and standard CSV formats.' },
                                { icon: '🧪', title: 'Or try demo data first', desc: '12 months of realistic synthetic transactions load instantly so you can explore every feature without real data.' },
                                { icon: '💳', title: 'Add your debts', desc: 'Enter balances and interest rates on the Debts tab to get Avalanche vs Snowball payoff strategies.' },
                                { icon: '🎯', title: 'Set savings goals', desc: 'Track Emergency Fund, vacation savings, and more on the Savings Plan tab with progress bars.' },
                            ].map((step, i) => (
                                <div key={i} className="flex items-start gap-3 p-3 bg-white/[0.03] rounded-xl border border-white/5">
                                    <span className="text-2xl shrink-0">{step.icon}</span>
                                    <div>
                                        <p className="text-sm font-medium text-white">{step.title}</p>
                                        <p className="text-xs text-slate-500 mt-0.5">{step.desc}</p>
                                    </div>
                                </div>
                            ))}
                        </div>

                        <div className="flex gap-3">
                            <button onClick={() => { setOnboardingDone(true); loadDemoData(); }}
                                className="flex-1 py-3 bg-violet-500/20 hover:bg-violet-500/30 border border-violet-500/30 rounded-xl text-violet-300 text-sm font-medium transition-all">
                                🧪 Try Demo Data
                            </button>
                            <button onClick={() => { setOnboardingDone(true); setActiveTab('transactions'); }}
                                className="flex-1 py-3 bg-emerald-500 hover:bg-emerald-400 rounded-xl text-white text-sm font-medium transition-all">
                                Upload My CSV →
                            </button>
                        </div>
                        <button onClick={() => setOnboardingDone(true)} className="w-full text-xs text-slate-600 hover:text-slate-400 transition-colors">Skip — I'll figure it out</button>
                    </div>
                </div>
            )}

            {/* v3: Confirmation Dialog */}
            {showConfirm && (
                <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/70 backdrop-blur-md animate-fade-in">
                    <div className="glass-card glass-card-premium p-6 max-w-sm w-full mx-4 space-y-4 animate-scale-spring">
                        <p className="text-white text-sm">{showConfirm.message}</p>
                        <div className="flex gap-3 justify-end">
                            <button onClick={() => setShowConfirm(null)} className="px-4 py-2 text-sm text-slate-400 hover:text-white transition-colors">Cancel</button>
                            <button onClick={showConfirm.onConfirm} className="px-4 py-2 text-sm bg-rose-500 hover:bg-rose-600 text-white rounded-lg transition-colors">Confirm</button>
                        </div>
                    </div>
                </div>
            )}

            {/* ── Ghost Manual Entry Modal ── */}
            {ghostManualModal && (() => {
                const { item } = ghostManualModal;
                const isDebtType = ['credit', 'loc', 'mortgage', 'vehicle'].includes(item.accountType);
                const isIncomeType = item.accountType === 'rental';
                return (
                    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/70 backdrop-blur-sm animate-fade-in">
                        <div className="glass-card p-6 max-w-sm w-full mx-4 space-y-4">
                            <div className="flex items-start justify-between">
                                <div className="flex items-center gap-2">
                                    <span className="text-xl">{item.icon}</span>
                                    <div>
                                        <h2 className="text-sm font-semibold text-white">{item.label}</h2>
                                        <p className="text-[10px] text-slate-500">{item.description}</p>
                                    </div>
                                </div>
                                <button onClick={() => setGhostManualModal(null)} className="text-slate-500 hover:text-white"><X size={15} /></button>
                            </div>

                            <div className="space-y-3">
                                <div>
                                    <label className="text-[10px] text-slate-400 uppercase tracking-wider mb-1 block">Account Name</label>
                                    <input value={ghostManualForm.name} onChange={e => setGhostManualForm(f => ({ ...f, name: e.target.value }))}
                                        placeholder={item.label}
                                        className="w-full bg-white/5 border border-white/10 rounded-lg px-3 py-2 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-emerald-500/50" />
                                </div>
                                <div>
                                    <label className="text-[10px] text-slate-400 uppercase tracking-wider mb-1 block">
                                        {isDebtType ? 'Outstanding Balance ($)' : isIncomeType ? 'Monthly Income ($)' : 'Current Balance ($)'}
                                    </label>
                                    <input type="number" value={ghostManualForm.balance} onChange={e => setGhostManualForm(f => ({ ...f, balance: e.target.value }))}
                                        placeholder="0.00"
                                        className="w-full bg-white/5 border border-white/10 rounded-lg px-3 py-2 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-emerald-500/50 font-mono" />
                                </div>
                                {isDebtType && (
                                    <div className="grid grid-cols-2 gap-3">
                                        <div>
                                            <label className="text-[10px] text-slate-400 uppercase tracking-wider mb-1 block">Interest Rate (%)</label>
                                            <input type="number" value={ghostManualForm.interestRate} onChange={e => setGhostManualForm(f => ({ ...f, interestRate: e.target.value }))}
                                                placeholder="e.g. 19.99"
                                                className="w-full bg-white/5 border border-white/10 rounded-lg px-3 py-2 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-emerald-500/50 font-mono" />
                                        </div>
                                        <div>
                                            <label className="text-[10px] text-slate-400 uppercase tracking-wider mb-1 block">Monthly Payment ($)</label>
                                            <input type="number" value={ghostManualForm.monthlyPayment} onChange={e => setGhostManualForm(f => ({ ...f, monthlyPayment: e.target.value }))}
                                                placeholder="0.00"
                                                className="w-full bg-white/5 border border-white/10 rounded-lg px-3 py-2 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-emerald-500/50 font-mono" />
                                        </div>
                                    </div>
                                )}
                                <div>
                                    <label className="text-[10px] text-slate-400 uppercase tracking-wider mb-1 block">Notes <span className="normal-case text-slate-600">(optional)</span></label>
                                    <input value={ghostManualForm.notes} onChange={e => setGhostManualForm(f => ({ ...f, notes: e.target.value }))}
                                        placeholder="e.g. TD Bank, account ending in 1234"
                                        className="w-full bg-white/5 border border-white/10 rounded-lg px-3 py-2 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-emerald-500/50" />
                                </div>
                            </div>

                            {isDebtType && ghostManualForm.balance && (
                                <p className="text-[10px] text-sky-400">This will also be added to your Debts tab automatically.</p>
                            )}

                            <div className="flex gap-2">
                                <button onClick={submitGhostManual}
                                    className="flex-1 py-2 bg-emerald-500 hover:bg-emerald-400 rounded-xl text-white text-sm font-medium transition-all">
                                    Save Account
                                </button>
                                <button onClick={() => setGhostManualModal(null)}
                                    className="px-4 py-2 bg-white/5 hover:bg-white/10 rounded-xl text-slate-400 text-sm transition-all">
                                    Cancel
                                </button>
                            </div>
                        </div>
                    </div>
                );
            })()}

            {/* ── CSV Trust Modal ── */}
            {/* ── DEBT PAID OFF CELEBRATION ── */}
            {debtCelebration && (
                <div className="fixed inset-0 z-[200] flex items-center justify-center pointer-events-none">
                    <div className="glass-card p-10 text-center animate-scale-spring border border-emerald-500/40" style={{ boxShadow: '0 0 60px rgba(16,240,160,0.25)' }}>
                        <div className="text-6xl mb-4">🎉</div>
                        <h2 className="text-2xl font-bold text-white mb-1">Debt Eliminated!</h2>
                        <p className="text-emerald-400 font-semibold text-lg">{debtCelebration.name}</p>
                        <p className="text-slate-400 text-sm mt-1">{fmt(debtCelebration.amount)} paid off — that's real progress.</p>
                    </div>
                </div>
            )}

            {pendingUpload && (
                <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/70 backdrop-blur-sm animate-fade-in">
                    <div className="glass-card p-7 max-w-md w-full mx-4 space-y-5">
                        {/* Header */}
                        <div className="flex items-start justify-between">
                            <div>
                                <h2 className="text-base font-semibold text-white">Where is this file from?</h2>
                                <p className="text-xs text-slate-400 mt-1">
                                    {pendingUpload.files.length === 1
                                        ? `1 file: ${pendingUpload.files[0].name}`
                                        : `${pendingUpload.files.length} files selected`}
                                    {pendingUpload.forcedType && (
                                        <span className="ml-2 text-violet-400">→ will be tagged as <strong>{ACCOUNT_TYPES[pendingUpload.forcedType]?.label}</strong></span>
                                    )}
                                </p>
                            </div>
                            <button onClick={() => setPendingUpload(null)} className="text-slate-500 hover:text-white mt-0.5"><X size={16} /></button>
                        </div>

                        {/* Options */}
                        <div className="space-y-3">
                            {/* Trusted bank option */}
                            <button
                                className="w-full text-left p-4 rounded-xl border border-emerald-500/30 bg-emerald-500/5 hover:bg-emerald-500/10 transition-all group"
                                onClick={() => { handleFiles(pendingUpload.files, true, pendingUpload.forcedType); setPendingUpload(null); }}>
                                <div className="flex items-start gap-3">
                                    <span className="text-2xl mt-0.5">🏦</span>
                                    <div>
                                        <p className="text-sm font-semibold text-white group-hover:text-emerald-300 transition-colors">Exported directly from my bank</p>
                                        <p className="text-xs text-slate-400 mt-0.5 leading-relaxed">TD, RBC, Scotiabank, BMO, CIBC, or any official bank export. Columns are read exactly as your bank wrote them.</p>
                                        <div className="flex flex-wrap gap-1.5 mt-2">
                                            {['TD', 'RBC', 'Scotiabank', 'BMO', 'CIBC', 'Tangerine', 'EQ Bank', 'Other bank'].map(b => (
                                                <span key={b} className="text-[10px] px-1.5 py-0.5 rounded-full bg-emerald-500/15 text-emerald-400 border border-emerald-500/20">{b}</span>
                                            ))}
                                        </div>
                                    </div>
                                </div>
                            </button>

                            {/* Untrusted option */}
                            <button
                                className="w-full text-left p-4 rounded-xl border border-white/10 bg-white/[0.03] hover:bg-white/[0.06] transition-all group"
                                onClick={() => { handleFiles(pendingUpload.files, false, pendingUpload.forcedType); setPendingUpload(null); }}>
                                <div className="flex items-start gap-3">
                                    <span className="text-2xl mt-0.5">📄</span>
                                    <div>
                                        <p className="text-sm font-semibold text-white group-hover:text-slate-200 transition-colors">Not sure / exported from another tool</p>
                                        <p className="text-xs text-slate-400 mt-0.5 leading-relaxed">Mint, spreadsheet, third-party app, or manual export. Column layout is detected rather than assumed.</p>
                                    </div>
                                </div>
                            </button>
                        </div>

                        <p className="text-[10px] text-slate-600 text-center">Either way, anything already imported is skipped, and genuine same-day repeats are kept.</p>
                    </div>
                </div>
            )}

            {/* ── SESSION PROFILES MODAL ── */}
            {showProfilesModal && (
                <div className="fixed inset-0 z-[200] flex items-center justify-center bg-black/70 backdrop-blur-md" onClick={() => setShowProfilesModal(false)}>
                    <div className="glass-card glass-card-premium w-full max-w-md mx-4 p-6 space-y-5 animate-scale-spring" onClick={e => e.stopPropagation()}>
                        <div className="flex items-center justify-between">
                            <div>
                                <h3 className="text-base font-semibold text-white">Saved Sessions</h3>
                                <p className="text-xs text-slate-500 mt-0.5">Save your data locally by name — switch between profiles anytime</p>
                            </div>
                            <button onClick={() => setShowProfilesModal(false)} className="text-slate-500 hover:text-white"><X size={16} /></button>
                        </div>

                        {/* Save current */}
                        <div>
                            <p className="text-xs text-slate-400 mb-2 font-medium">Save current session</p>
                            <div className="flex gap-2">
                                <input value={profileName} onChange={e => setProfileName(e.target.value)}
                                    placeholder="e.g. My Finances 2026"
                                    className="flex-1 bg-white/5 border border-white/10 rounded-xl px-3 py-2 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-emerald-500/50" />
                                <button onClick={() => {
                                    if (!profileName.trim()) return;
                                    const data = { transactions, accounts, debts, startingBalance, accountBalances, categoryBudgets, merchantOverrides, savingsGoals, nwAssets, txNotes };
                                    saveProfile(profileName.trim(), data);
                                    setProfiles(loadProfiles());
                                    setProfileName('');
                                }} className="btn-primary text-white px-4 text-sm">Save</button>
                            </div>
                        </div>

                        {/* Saved profiles list */}
                        <div className="space-y-2 max-h-64 overflow-y-auto">
                            {Object.keys(profiles).length === 0 ? (
                                <p className="text-center text-slate-600 text-sm py-6">No saved sessions yet</p>
                            ) : Object.entries(profiles).map(([name, prof]) => (
                                <div key={name} className="flex items-center gap-3 p-3 bg-white/[0.03] border border-white/[0.06] rounded-xl">
                                    <div className="flex-1 min-w-0">
                                        <p className="text-sm font-medium text-white truncate">{name}</p>
                                        <p className="text-[10px] text-slate-500">{new Date(prof.savedAt).toLocaleDateString('en-CA', { year: 'numeric', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })} · {(prof.transactions || []).length} transactions</p>
                                    </div>
                                    <button onClick={() => {
                                        if (prof.transactions) setTransactions(prof.transactions);
                                        if (prof.accounts) setAccounts(prof.accounts);
                                        if (prof.debts) setDebts(prof.debts);
                                        if (prof.startingBalance !== undefined) setStartingBalance(prof.startingBalance);
                                        if (prof.accountBalances) setAccountBalances(prof.accountBalances);
                                        if (prof.categoryBudgets) setCategoryBudgets(prof.categoryBudgets);
                                        if (prof.merchantOverrides) setMerchantOverrides(prof.merchantOverrides);
                                        if (prof.savingsGoals) setSavingsGoals(prof.savingsGoals);
                                        if (prof.nwAssets) setNwAssets(prof.nwAssets);
                                        if (prof.txNotes) setTxNotes(prof.txNotes);
                                        setShowProfilesModal(false);
                                    }} className="text-xs text-emerald-400 hover:text-emerald-300 border border-emerald-500/30 px-3 py-1.5 rounded-lg transition-all">Load</button>
                                    <button onClick={() => { deleteProfile(name); setProfiles(loadProfiles()); }}
                                        className="text-slate-600 hover:text-rose-400 transition-colors"><Trash2 size={14} /></button>
                                </div>
                            ))}
                        </div>

                        {/* Export / Import */}
                        <div className="pt-3 border-t border-white/5 grid grid-cols-2 gap-2">
                            <button onClick={() => {
                                const data = { transactions, accounts, debts, startingBalance, accountBalances, categoryBudgets, merchantOverrides, savingsGoals, nwAssets, txNotes, exportedAt: new Date().toISOString() };
                                const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
                                const url = URL.createObjectURL(blob);
                                const a = document.createElement('a'); a.href = url; a.download = `financial-recovery-${new Date().toISOString().slice(0,10)}.json`; a.click(); URL.revokeObjectURL(url);
                            }} className="text-xs py-2 px-3 bg-white/[0.03] border border-white/10 text-slate-300 hover:text-white hover:border-emerald-500/30 rounded-xl transition-all flex items-center justify-center gap-1.5">
                                <FileText size={12} /> Export JSON backup
                            </button>
                            <label className="text-xs py-2 px-3 bg-white/[0.03] border border-white/10 text-slate-300 hover:text-white hover:border-emerald-500/30 rounded-xl transition-all flex items-center justify-center gap-1.5 cursor-pointer">
                                <Upload size={12} /> Import JSON backup
                                <input type="file" accept=".json" className="hidden" onChange={(e) => {
                                    const file = e.target.files?.[0]; if (!file) return;
                                    const reader = new FileReader();
                                    reader.onload = (ev) => {
                                        try {
                                            const data = JSON.parse(ev.target.result);
                                            if (data.transactions) setTransactions(data.transactions);
                                            if (data.accounts) setAccounts(data.accounts);
                                            if (data.debts) setDebts(data.debts);
                                            if (data.startingBalance !== undefined) setStartingBalance(data.startingBalance);
                                            if (data.accountBalances) setAccountBalances(data.accountBalances);
                                            if (data.categoryBudgets) setCategoryBudgets(data.categoryBudgets);
                                            if (data.merchantOverrides) setMerchantOverrides(data.merchantOverrides);
                                            if (data.savingsGoals) setSavingsGoals(data.savingsGoals);
                                            if (data.nwAssets) setNwAssets(data.nwAssets);
                                            if (data.txNotes) setTxNotes(data.txNotes);
                                            setShowProfilesModal(false);
                                        } catch(err) { alert('Invalid JSON file'); }
                                    };
                                    reader.readAsText(file);
                                    e.target.value = '';
                                }} />
                            </label>
                        </div>
                    </div>
                </div>
            )}

            {/* ── File Type Modal ── */}
            {fileTypeModal && (
                <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/70 backdrop-blur-sm">
                    <div className="glass-card p-7 max-w-sm w-full mx-4 space-y-4">
                        <h3 className="text-base font-semibold text-white">What type of document is this?</h3>
                        <p className="text-xs text-slate-400">We couldn't auto-detect the type of <span className="text-white font-medium">{fileTypeModal.filename}</span>. Select what it is:</p>
                        <div className="space-y-2">
                            {[
                                { type: 'bank_statement', label: 'Bank Statement (Chequing / Savings)', icon: '🏦' },
                                { type: 'credit_card', label: 'Credit Card Statement', icon: '💳' },
                                { type: 'loan', label: 'Loan / Mortgage Statement', icon: '🏠' },
                                { type: 'paystub', label: 'Pay Stub / Pay Slip', icon: '💼' },
                            ].map(opt => (
                                <button key={opt.type} onClick={() => { fileTypeModal.resolve(opt.type); setFileTypeModal(null); }}
                                    className="w-full flex items-center gap-3 p-3 rounded-xl bg-white/[0.03] border border-white/[0.07] hover:border-emerald-500/30 hover:bg-emerald-500/5 transition-all text-left">
                                    <span className="text-lg">{opt.icon}</span>
                                    <span className="text-sm text-slate-200">{opt.label}</span>
                                </button>
                            ))}
                        </div>
                        <button onClick={() => { fileTypeModal.resolve(null); setFileTypeModal(null); }} className="w-full text-xs text-slate-500 hover:text-slate-400 py-2">Cancel</button>
                    </div>
                </div>
            )}

            {/* ── Income Profile Modal ── */}
            {showIncomeModal && (() => {
                // Compute live preview inline
                let previewGross = 0;
                if (incomeProfile.type === 'salary') {
                    previewGross = parseFloat(incomeProfile.grossAmount) || 0;
                } else if (incomeProfile.type === 'hourly') {
                    const r = parseFloat(incomeProfile.grossAmount) || 0;
                    const h = parseFloat(incomeHoursPerWeek) || 40;
                    previewGross = r * h * 52;
                } else if (incomeProfile.type === 'freelance') {
                    const b = parseFloat(incomeProfile.grossAmount) || 0;
                    const freq = incomeProfile.payFrequency;
                    const mult = freq === 'weekly' ? 52 : freq === 'biweekly' ? 26 : freq === 'semimonthly' ? 24 : 12;
                    previewGross = b * mult;
                }
                const previewTax = previewGross > 0 ? calculateCanadianTax(previewGross, incomeProfile.province) : null;
                const previewDeductionsMo = (parseFloat(incomeProfile.rrspMonthly)||0)+(parseFloat(incomeProfile.pensionMonthly)||0)+(parseFloat(incomeProfile.benefitsMonthly)||0)+(parseFloat(incomeProfile.otherMonthly)||0);
                const previewNetAnnual = previewTax ? previewTax.netAnnual - previewDeductionsMo * 12 : 0;
                const previewNetMo = previewNetAnnual / 12;
                const previewFreqDiv = incomeProfile.payFrequency === 'weekly' ? 52 : incomeProfile.payFrequency === 'biweekly' ? 26 : incomeProfile.payFrequency === 'semimonthly' ? 24 : 12;
                const previewPerPaycheque = previewNetAnnual / previewFreqDiv;
                return (
                    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/70 backdrop-blur-sm overflow-y-auto py-8" onClick={() => setShowIncomeModal(false)}>
                        <div className="glass-card p-7 max-w-lg w-full mx-4 space-y-5" onClick={e => e.stopPropagation()}>
                            <div className="flex items-center justify-between">
                                <h3 className="text-base font-semibold text-white">Income Profile</h3>
                                <button onClick={() => setShowIncomeModal(false)} className="text-slate-500 hover:text-white"><X size={16} /></button>
                            </div>

                            {/* Pay type */}
                            <div>
                                <label className="text-[10px] text-slate-400 uppercase tracking-wider mb-2 block">Pay Type</label>
                                <div className="flex gap-2">
                                    {[{v:'salary',l:'Salary'},{v:'hourly',l:'Hourly'},{v:'freelance',l:'Freelance'}].map(opt => (
                                        <button key={opt.v} onClick={() => setIncomeProfile(p => ({...p, type: opt.v}))}
                                            className={`flex-1 py-2 rounded-xl text-sm font-medium transition-all border ${incomeProfile.type === opt.v ? 'bg-emerald-500/20 border-emerald-500/40 text-emerald-300' : 'bg-white/[0.03] border-white/10 text-slate-400 hover:text-white'}`}>
                                            {opt.l}
                                        </button>
                                    ))}
                                </div>
                            </div>

                            {/* Amount */}
                            <div className="grid grid-cols-2 gap-3">
                                <div>
                                    <label className="text-[10px] text-slate-400 uppercase tracking-wider mb-1 block">
                                        {incomeProfile.type === 'salary' ? 'Annual Salary ($)' : incomeProfile.type === 'hourly' ? 'Hourly Rate ($)' : 'Amount per Period ($)'}
                                    </label>
                                    <input type="number" value={incomeProfile.grossAmount} onChange={e => setIncomeProfile(p => ({...p, grossAmount: e.target.value}))}
                                        placeholder={incomeProfile.type === 'salary' ? '75000' : '25.00'}
                                        className="w-full bg-white/5 border border-white/10 rounded-lg px-3 py-2 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-emerald-500/50 font-mono" />
                                </div>
                                {incomeProfile.type === 'hourly' && (
                                    <div>
                                        <label className="text-[10px] text-slate-400 uppercase tracking-wider mb-1 block">Hours / Week</label>
                                        <input type="number" min="1" max="80" value={incomeHoursPerWeek} onChange={e => setIncomeHoursPerWeek(e.target.value)}
                                            placeholder="40"
                                            className="w-full bg-white/5 border border-white/10 rounded-lg px-3 py-2 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-emerald-500/50 font-mono" />
                                        <p className="text-[10px] text-slate-500 mt-1">1–80 hrs/week</p>
                                    </div>
                                )}
                                {incomeProfile.type !== 'hourly' && (
                                    <div>
                                        <label className="text-[10px] text-slate-400 uppercase tracking-wider mb-1 block">Pay Frequency</label>
                                        <select value={incomeProfile.payFrequency} onChange={e => setIncomeProfile(p => ({...p, payFrequency: e.target.value}))}
                                            className="w-full bg-white/5 border border-white/10 rounded-lg px-3 py-2 text-sm text-slate-300 focus:outline-none">
                                            <option value="weekly" className="bg-[#0c0e18]">Weekly</option>
                                            <option value="biweekly" className="bg-[#0c0e18]">Bi-weekly</option>
                                            <option value="semimonthly" className="bg-[#0c0e18]">Semi-monthly</option>
                                            <option value="monthly" className="bg-[#0c0e18]">Monthly</option>
                                        </select>
                                    </div>
                                )}
                            </div>

                            {/* Province */}
                            <div>
                                <label className="text-[10px] text-slate-400 uppercase tracking-wider mb-1 block">Province</label>
                                <select value={incomeProfile.province} onChange={e => setIncomeProfile(p => ({...p, province: e.target.value}))}
                                    className="w-full bg-white/5 border border-white/10 rounded-lg px-3 py-2 text-sm text-slate-300 focus:outline-none">
                                    {['ON','BC','AB','QC','MB','SK'].map(pv => <option key={pv} value={pv} className="bg-[#0c0e18]">{pv}</option>)}
                                    <option value="Other" className="bg-[#0c0e18]">Other (uses ON rates)</option>
                                </select>
                            </div>

                            {/* Deductions */}
                            <div>
                                <label className="text-[10px] text-slate-400 uppercase tracking-wider mb-2 block">Monthly Deductions (after-tax)</label>
                                <div className="grid grid-cols-2 gap-2">
                                    {[
                                        {key:'rrspMonthly', label:'RRSP /mo'},
                                        {key:'pensionMonthly', label:'Pension /mo'},
                                        {key:'benefitsMonthly', label:'Benefits /mo'},
                                        {key:'otherMonthly', label:'Other /mo'},
                                    ].map(d => (
                                        <div key={d.key}>
                                            <label className="text-[10px] text-slate-500 mb-1 block">{d.label}</label>
                                            <input type="number" value={incomeProfile[d.key]} onChange={e => setIncomeProfile(p => ({...p, [d.key]: e.target.value}))}
                                                placeholder="0"
                                                className="w-full bg-white/5 border border-white/10 rounded-lg px-3 py-1.5 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-emerald-500/50 font-mono" />
                                        </div>
                                    ))}
                                </div>
                            </div>

                            {/* Live preview */}
                            {previewTax && (
                                <div className="bg-emerald-500/5 border border-emerald-500/20 rounded-xl p-4 space-y-2 text-xs">
                                    <p className="text-emerald-400 font-semibold mb-2">Live Preview</p>
                                    <div className="flex justify-between"><span className="text-slate-400">Gross / year</span><span className="font-mono text-white">{fmt(previewTax.grossAnnual)}</span></div>
                                    <div className="flex justify-between"><span className="text-slate-400">Federal tax</span><span className="font-mono text-rose-400">-{fmt(previewTax.federal)}</span></div>
                                    <div className="flex justify-between"><span className="text-slate-400">Provincial tax ({incomeProfile.province})</span><span className="font-mono text-rose-400">-{fmt(previewTax.provincial)}</span></div>
                                    <div className="flex justify-between"><span className="text-slate-400">CPP</span><span className="font-mono text-rose-400">-{fmt(previewTax.cpp)}</span></div>
                                    <div className="flex justify-between"><span className="text-slate-400">EI</span><span className="font-mono text-rose-400">-{fmt(previewTax.ei)}</span></div>
                                    {previewDeductionsMo > 0 && <div className="flex justify-between"><span className="text-slate-400">Your deductions / year</span><span className="font-mono text-rose-400">-{fmt(previewDeductionsMo * 12)}</span></div>}
                                    <div className="border-t border-white/10 pt-2 flex justify-between font-semibold"><span className="text-white">Net take-home / year</span><span className="font-mono text-emerald-400">{fmt(previewNetAnnual)}</span></div>
                                    <div className="flex justify-between"><span className="text-slate-400">/ month</span><span className="font-mono text-emerald-300">{fmt(previewNetMo)}</span></div>
                                    <div className="flex justify-between"><span className="text-slate-400">/ paycheque</span><span className="font-mono text-emerald-300">{fmt(previewPerPaycheque)}</span></div>
                                </div>
                            )}

                            <div className="flex gap-3">
                                <button onClick={() => setShowIncomeModal(false)}
                                    className="flex-1 py-2.5 bg-emerald-500 hover:bg-emerald-400 rounded-xl text-white text-sm font-medium transition-all">
                                    Save &amp; Close
                                </button>
                                <button onClick={() => setShowIncomeModal(false)}
                                    className="px-4 py-2.5 bg-white/5 hover:bg-white/10 rounded-xl text-slate-400 text-sm transition-all">
                                    Cancel
                                </button>
                            </div>
                        </div>
                    </div>
                );
            })()}

            {/* ── Image Account Import Modal ── */}
            {imageAccountModal && (() => {
                const debtTypes = ['mortgage','student_loan','vehicle','loc','debt'];
                const isDebt = debtTypes.includes(imageAccountForm.type);
                const typeLabels = { mortgage:'Mortgage', student_loan:'Student Loan', vehicle:'Vehicle Loan', loc:'Line of Credit', debt:'Other Debt', savings:'Savings Account', chequing:'Chequing Account', unknown:'Select type…' };
                const confirm = () => {
                    const bal = parseFloat(imageAccountForm.balance) || 0;
                    const rate = parseFloat(imageAccountForm.interestRate) || 0;
                    const pmt = parseFloat(imageAccountForm.monthlyPayment) || 0;
                    if (isDebt) {
                        const catMap = { mortgage:'mortgage', student_loan:'student_loan', vehicle:'car_loan', loc:'line_of_credit', debt:'other' };
                        setDebts(prev => [...prev, {
                            id: `debt-img-${Date.now()}`,
                            name: imageAccountForm.name || 'Imported Debt',
                            amount: String(bal),
                            interestRate: String(rate),
                            monthlyPayment: String(pmt),
                            minimumPayment: String(pmt),
                            type: 'debt',
                            debtCategory: catMap[imageAccountForm.type] || 'other',
                            priority: 'medium',
                            lender: '',
                            notes: `Imported from image: ${imageAccountModal.filename}`,
                            monthsRemaining: '',
                        }]);
                    } else {
                        const accId = `acc-img-${Date.now()}`;
                        setAccounts(prev => [...prev, { id: accId, fileName: imageAccountModal.filename, accountName: imageAccountForm.name || 'Imported Account', accountType: imageAccountForm.type === 'savings' ? 'savings' : 'chequing' }]);
                        if (bal) setAccountBalances(prev => ({ ...prev, [accId]: bal }));
                    }
                    imageAccountModal.resolve();
                    setImageAccountModal(null);
                };
                return (
                    <div className="fixed inset-0 z-[300] flex items-center justify-center bg-black/70 backdrop-blur-md">
                        <div className="glass-card glass-card-premium max-w-md w-full mx-4 p-6 space-y-4 animate-scale-spring max-h-[90vh] overflow-y-auto">
                            <div className="flex items-start justify-between">
                                <div>
                                    <h2 className="text-lg font-bold text-white">Review Extracted Data</h2>
                                    <p className="text-xs text-slate-400 mt-0.5 truncate max-w-[280px]">{imageAccountModal.filename}</p>
                                </div>
                                <button onClick={() => { imageAccountModal.resolve(); setImageAccountModal(null); }} className="text-slate-500 hover:text-white p-1"><X size={18} /></button>
                            </div>
                            {/* OCR preview */}
                            {imageAccountModal.lines?.length > 0 && (
                                <div className="bg-black/30 rounded-lg p-3 text-[10px] font-mono text-slate-400 max-h-28 overflow-y-auto">
                                    {imageAccountModal.lines.map((l, i) => <div key={i}>{l}</div>)}
                                </div>
                            )}
                            <p className="text-xs text-slate-300">We extracted the data below. Review, correct, then confirm to add it to your app.</p>
                            <div className="space-y-3">
                                <div>
                                    <label className="text-[10px] text-slate-400 uppercase tracking-wider mb-1 block">Account / Debt Name</label>
                                    <input value={imageAccountForm.name} onChange={e => setImageAccountForm(f => ({...f, name: e.target.value}))}
                                        className="w-full bg-white/5 border border-white/10 rounded-lg px-3 py-2 text-sm text-white focus:outline-none focus:border-emerald-500/50" />
                                </div>
                                <div>
                                    <label className="text-[10px] text-slate-400 uppercase tracking-wider mb-1 block">Type</label>
                                    <select value={imageAccountForm.type} onChange={e => setImageAccountForm(f => ({...f, type: e.target.value}))}
                                        className="w-full bg-white/5 border border-white/10 rounded-lg px-3 py-2 text-sm text-slate-300 focus:outline-none">
                                        {Object.entries(typeLabels).map(([v, l]) => <option key={v} value={v} className="bg-[#0c0e18]">{l}</option>)}
                                    </select>
                                </div>
                                <div className="grid grid-cols-2 gap-3">
                                    <div>
                                        <label className="text-[10px] text-slate-400 uppercase tracking-wider mb-1 block">{isDebt ? 'Balance Owed ($)' : 'Current Balance ($)'}</label>
                                        <input type="number" value={imageAccountForm.balance} onChange={e => setImageAccountForm(f => ({...f, balance: e.target.value}))}
                                            className="w-full bg-white/5 border border-white/10 rounded-lg px-3 py-2 text-sm text-white font-mono focus:outline-none focus:border-emerald-500/50" />
                                    </div>
                                    {isDebt && (
                                        <div>
                                            <label className="text-[10px] text-slate-400 uppercase tracking-wider mb-1 block">Interest Rate (%)</label>
                                            <input type="number" step="0.01" value={imageAccountForm.interestRate} onChange={e => setImageAccountForm(f => ({...f, interestRate: e.target.value}))}
                                                className="w-full bg-white/5 border border-white/10 rounded-lg px-3 py-2 text-sm text-white font-mono focus:outline-none focus:border-emerald-500/50" />
                                        </div>
                                    )}
                                    {isDebt && (
                                        <div>
                                            <label className="text-[10px] text-slate-400 uppercase tracking-wider mb-1 block">Monthly Payment ($)</label>
                                            <input type="number" value={imageAccountForm.monthlyPayment} onChange={e => setImageAccountForm(f => ({...f, monthlyPayment: e.target.value}))}
                                                className="w-full bg-white/5 border border-white/10 rounded-lg px-3 py-2 text-sm text-white font-mono focus:outline-none focus:border-emerald-500/50" />
                                        </div>
                                    )}
                                </div>
                            </div>
                            <div className="flex gap-3 pt-1">
                                <button onClick={confirm} className="flex-1 py-2.5 bg-emerald-500 hover:bg-emerald-400 rounded-xl text-white text-sm font-semibold transition-all">
                                    {isDebt ? 'Add to Debts' : 'Add Account'}
                                </button>
                                <button onClick={() => { imageAccountModal.resolve(); setImageAccountModal(null); }} className="px-4 py-2.5 bg-white/5 hover:bg-white/10 rounded-xl text-slate-400 text-sm transition-all">Skip</button>
                            </div>
                        </div>
                    </div>
                );
            })()}

            {/* ── Same Card Merge Prompt ── */}
            {sameCardPrompt && (
                <div className="fixed inset-0 z-[300] flex items-center justify-center bg-black/70 backdrop-blur-md">
                    <div className="glass-card glass-card-premium max-w-sm w-full mx-4 p-6 space-y-4 animate-scale-spring">
                        <div className="flex items-center gap-3">
                            <div className="w-10 h-10 rounded-xl bg-amber-500/20 flex items-center justify-center shrink-0">
                                <CreditCard size={18} className="text-amber-400" />
                            </div>
                            <div>
                                <h2 className="text-base font-bold text-white">Same Credit Card?</h2>
                                <p className="text-xs text-slate-400 mt-0.5">We found multiple files that look like the same card</p>
                            </div>
                        </div>
                        {sameCardPrompt.groups.map((group, gi) => (
                            <div key={gi} className="bg-white/5 rounded-lg p-3 space-y-1">
                                {group.map(acc => <p key={acc.id} className="text-xs text-slate-300 truncate">· {acc.accountName}</p>)}
                            </div>
                        ))}
                        <p className="text-xs text-slate-400">Merging will combine all transactions under one account and use the most recent balance. Keeping separate creates individual account cards.</p>
                        <div className="flex gap-3">
                            <button onClick={() => sameCardPrompt.resolve(true)} className="flex-1 py-2.5 bg-emerald-500 hover:bg-emerald-400 rounded-xl text-white text-sm font-semibold transition-all">Yes, Merge</button>
                            <button onClick={() => sameCardPrompt.resolve(false)} className="flex-1 py-2.5 bg-white/5 hover:bg-white/10 rounded-xl text-slate-300 text-sm transition-all">Keep Separate</button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
