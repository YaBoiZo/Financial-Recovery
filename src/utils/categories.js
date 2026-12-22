import {
    DollarSign, TrendingUp, CreditCard,
    Car, Zap, ShoppingBag, Utensils, Heart, Tv, Bus, Repeat,
    HelpCircle, GripVertical, Calendar, Loader2, Bot, User, Info,
    Shield, GraduationCap, Plane, HandHeart, Receipt, Search,
    Filter, Hash, Stethoscope, Building2, Wrench, Banknote,
    Home, ArrowUpRight
} from 'lucide-react';
import { PERSONAL } from './personal';

export const CATEGORIES = [
    { name: 'Food & Dining', icon: Utensils, color: '#f59e0b' },
    { name: 'Transport', icon: Car, color: '#3b82f6' },
    { name: 'Mortgage', icon: Building2, color: '#14b8a6' },
    { name: 'Maintenance', icon: Wrench, color: '#0ea5e9' },
    { name: 'Housing', icon: Home, color: '#2dd4bf' },
    { name: 'Shopping', icon: ShoppingBag, color: '#06b6d4' },
    { name: 'Insurance', icon: Shield, color: '#a855f7' },
    { name: 'Subscriptions', icon: Repeat, color: '#8b5cf6' },
    { name: 'Healthcare', icon: Heart, color: '#ef4444' },
    { name: 'Utilities', icon: Zap, color: '#f97316' },
    { name: 'Entertainment', icon: Tv, color: '#ec4899' },
    { name: 'Education', icon: GraduationCap, color: '#0ea5e9' },
    { name: 'Travel', icon: Plane, color: '#6366f1' },
    { name: 'Donations', icon: HandHeart, color: '#d946ef' },
    { name: 'Taxes & Fees', icon: Receipt, color: '#f43f5e' },
    { name: 'Income', icon: DollarSign, color: '#0ecb81' },
    { name: 'Cash & ATM', icon: Banknote, color: '#84cc16' },
    { name: 'Transfers', icon: ArrowUpRight, color: '#64748b' },
    { name: 'Loan Proceeds', icon: Banknote, color: '#94a3b8' },
    { name: 'Debt Payments', icon: CreditCard, color: '#e11d48' },
    { name: 'Other', icon: HelpCircle, color: '#94a3b8' },
];

// ORDER MATTERS: more-specific categories first to avoid false matches
export const CATEGORY_KEYWORDS = {
    'Transfers': ['tfr-to', 'tfr-fr', 'send e-tfr', 'pts to:', 'pts frm:', 'ssv to:', 'ssv frm:', 'cash app', 'wire', 'atm dep', 'moved funds', 'to:td c/c', 'payment - thank you', 'payment thank you', 'online payment', 'payment received', 'credit card payment', 'credit card pmt', 'td credit card', 'td visa', 'td mastercard', 'visa payment', 'mastercard payment', 'cc payment', 'cc pmt', 'amex bill pymt', 'pyt+ins', 'visa bill pymt', 'mastercard bill pymt'],
    // Money advanced by a lender is borrowed, not earned. Kept ahead of
    // 'Income', 'Education' and 'Debt Payments', any of which would otherwise
    // claim these rows and let a loan disbursement inflate income.
    'Loan Proceeds': ['student loan gsl', 'osap/olsg', 'olsg funds', 'osap funds', 'loan advance', 'loan proceeds', 'loan disburse'],
    'Cash & ATM': ['atm w/d', 'fx atm w/d', 'cash withdra', 'cash withdrawal'],
    'Income': ['e-transfer', 'mobile deposit', 'cancel e-tfr', 'deposit', 'payroll', 'salary', 'income', 'direct dep', 'employer', 'refund', 'reimbursement', 'cashback', 'dividend', 'interest earned'],
    'Mortgage': ['td mortgage', 'mortgage', 'mtg pmt', 'home loan', 'first national', 'mcap', 'rbc mortgage', 'bmo mortgage', 'cibc mortgage', 'scotiabank mtg'],
    'Maintenance': ['hoa', 'condo fee', 'condo corp', 'strata fee', 'maintenance fee', 'property management', 'building fee', 'common element'],
    'Housing': ['rent', 'lease', 'property', 'landlord', 'apartment', 'realty', 'century21'],
    'Insurance': ['insurance', 'insur'],
    'Education': ['osap', 'nslsc', 'tuition', 'college', 'university', 'school'],
    'Travel': ['air can', 'united air', 'expedia', 'hotel', 'airbnb', 'booking.com', 'flight', 'airline', 'porter'],
    'Donations': ['charity', 'donation', 'mosque', 'church fund'],
    'Taxes & Fees': ['anytim  fee', 'monthly account fee', 'fx atm w/d fee', 'cancel e-tfr fee', 'afterpay'],
    'Food & Dining': ['starbucks', 'mcdonald', 'burger', 'pizza', 'restaurant', 'cafe', 'coffee', 'grubhub', 'doordash', 'uber eats', 'chipotle', 'subway', 'taco', 'wendy', 'dunkin', 'panera', 'chick-fil', 'domino', 'bakery', 'sushi', 'tim horton', 'mary brown', 'kfc', 'popeyes', 'church\'s chicke', 'shawarma', 'osmow', 'waffle', 'grocery', 'supermarket', 'sobeys', 'zehrs', 'skipthedishes', 'dave', 'popeye', 'pizza hut', 'booster juice', 'food basics', 'tst*', 'charleys', 'krispykreme', '7 eleven'],
    'Transport': ['uber canada', 'uber* pending', 'uber can rev', 'uberdirectca', 'lyft', 'shell', 'chevron', 'bp', 'fuel', 'parking', 'toll', 'transit', 'metro', 'train', 'automotive', 'car wash', 'tesla', 'husky', 'esso', '407-etr', 'presto', 'uber holdings'],
    'Subscriptions': ['netflix', 'spotify', 'hulu', 'disney', 'apple.com/bill', 'youtube', 'hbo', 'amazon prime', 'subscription', 'membership', 'patreon', 'adobe', 'rogers'],
    'Entertainment': ['cinema', 'cineplex', 'movie', 'theater', 'concert', 'ticket', 'gaming', 'steam', 'playstation', 'xbox', 'nintendo', 'amc', 'regal', 'gamestop', 'claire\'s', 'sport chek', 'forever 21'],
    'Healthcare': ['pharmacy', 'cvs', 'walgreens', 'doctor', 'hospital', 'medical', 'dental', 'health', 'clinic', 'optom', 'vision', 'rexall', 'shoppers drug'],
    'Shopping': ['amazon', 'amzn', 'walmart', 'wal-mart', 'target', 'costco', 'best buy', 'home depot', 'ikea', 'macys', 'nordstrom', 'ebay', 'etsy', 'dollarama', 'dollar tree', 'winners', 'coach', 'michael kors', 'zara', 'sephora', 'staples', 'petsmart', 'pet valu', 'canadian tire', 'puma canada', 'skechers', 'kate spade', 'store '],
    'Utilities': ['electric', 'water', 'gas bill', 'internet', 'comcast', 'att', 'verizon', 't-mobile', 'utility', 'power', 'sewage', 'trash', 'waste', 'xfinity', 'spectrum', 'phone bill', 'ez-pay'],
    'Debt Payments': ['loan payment', 'loan pmt', 'minimum payment', 'student loan', 'car payment', 'auto payment'],
};

// Your own local merchants live in src/personal.local.js, which git ignores.
for (const [cat, keys] of Object.entries(PERSONAL.keywords || {})) {
    CATEGORY_KEYWORDS[cat] = [...(CATEGORY_KEYWORDS[cat] || []), ...keys];
}

export const CHART_COLORS = ['#0ecb81', '#3b82f6', '#f59e0b', '#8b5cf6', '#ec4899', '#ef4444', '#06b6d4', '#f97316', '#14b8a6', '#e11d48', '#64748b', '#94a3b8'];

export const SUBSCRIPTION_CATALOG = [
    { match: 'netflix',         name: 'Netflix',            cat: 'Streaming',       tip: 'Switch to Standard with Ads to save ~$8/mo, or share with 1 other household.' },
    { match: 'spotify',         name: 'Spotify',            cat: 'Music',           tip: 'Family plan splits cost across 6 users. Duo plan saves ~$4/mo for two people.' },
    { match: 'apple.com/bill',  name: 'Apple Services',     cat: 'Apple',           tip: 'Apple One bundle is cheaper than individual subs. Audit what you actually use.' },
    { match: 'apple',           name: 'Apple Services',     cat: 'Apple',           tip: 'Apple One bundle is cheaper than individual subs. Audit what you actually use.' },
    { match: 'disney',          name: 'Disney+',            cat: 'Streaming',       tip: 'Disney/Hulu/ESPN bundle may be better value. Rotate months off when not watching.' },
    { match: 'youtube',         name: 'YouTube Premium',    cat: 'Streaming',       tip: 'Ad-supported is free. Only worth it if you watch 5+ hours a week without ads.' },
    { match: 'hbo',             name: 'HBO Max',            cat: 'Streaming',       tip: 'Rotate with other services — subscribe for 1–2 months, cancel, rotate back.' },
    { match: 'amazon prime',    name: 'Amazon Prime',       cat: 'Shopping/Stream', tip: 'Pause Prime during months you order less than 3 times. Shipping cost vs fee.' },
    { match: 'adobe',           name: 'Adobe CC',           cat: 'Creative',        tip: 'Single-app plan is ~$35/mo vs full suite. Switch if you only use one Adobe app.' },
    { match: 'rogers',          name: 'Rogers',             cat: 'Telecom',         tip: 'Bundle internet + mobile for a discount. Compare Freedom or Public Mobile rates.' },
    { match: 'patreon',         name: 'Patreon',            cat: 'Creator Support', tip: 'Review each creator — are you watching their content? Cancel inactive pledges.' },
    { match: 'microsoft',       name: 'Microsoft 365',      cat: 'Productivity',    tip: 'Family plan ($100/yr) covers 6 users. Split with family to pay ~$17/yr each.' },
    { match: 'dropbox',         name: 'Dropbox',            cat: 'Cloud Storage',   tip: 'iCloud 200GB ($3.99/mo) or Google One may be cheaper for most use cases.' },
    { match: 'hulu',            name: 'Hulu',               cat: 'Streaming',       tip: 'Ad-supported tier saves $7/mo. Bundle with Disney+ for combined savings.' },
    { match: 'linkedin',        name: 'LinkedIn Premium',   cat: 'Professional',    tip: 'Free tier works for most users. Premium is mainly useful during active job search.' },
    { match: 'duolingo',        name: 'Duolingo Plus',      cat: 'Education',       tip: 'Free tier covers all lessons. Super only removes ads — worth it if you\'re consistent.' },
    { match: 'paramount',       name: 'Paramount+',         cat: 'Streaming',       tip: 'One of the cheaper streaming options. Rotate off after watching key shows.' },
    { match: 'crave',           name: 'Crave',              cat: 'Streaming',       tip: 'Starz add-on is optional. Base plan covers most content at lower cost.' },
    { match: 'gym',             name: 'Gym Membership',     cat: 'Fitness',         tip: 'Are you going at least 3x per week? If not, cost per visit is high. Consider pause.' },
    { match: 'peloton',         name: 'Peloton App',        cat: 'Fitness',         tip: 'App subscription adds cost if you already own a bike. Compare vs YouTube workouts.' },
];

export const ACCOUNT_TYPES = {
    chequing:   { label: 'Chequing',        badge: 'bg-blue-500/20 text-blue-400 border-blue-500/30',       color: '#3b82f6' },
    savings:    { label: 'Savings',         badge: 'bg-emerald-500/20 text-emerald-400 border-emerald-500/30', color: '#0ecb81' },
    credit:     { label: 'Credit Card',     badge: 'bg-rose-500/20 text-rose-400 border-rose-500/30',       color: '#e11d48' },
    investment: { label: 'Investment',      badge: 'bg-amber-500/20 text-amber-400 border-amber-500/30',     color: '#f59e0b' },
    loc:        { label: 'Line of Credit',  badge: 'bg-orange-500/20 text-orange-400 border-orange-500/30',  color: '#f97316' },
    mortgage:   { label: 'Mortgage',        badge: 'bg-teal-500/20 text-teal-400 border-teal-500/30',        color: '#14b8a6' },
    vehicle:    { label: 'Vehicle Loan',    badge: 'bg-sky-500/20 text-sky-400 border-sky-500/30',           color: '#0ea5e9' },
    rental:     { label: 'Rental Income',   badge: 'bg-violet-500/20 text-violet-400 border-violet-500/30',  color: '#8b5cf6' },
};

export const ADVISOR_CHECKLIST = [
    { id: 'chequing',   label: 'Chequing Account',      icon: '🏦', description: 'Day-to-day banking & direct deposits',     accountType: 'chequing',   required: true },
    { id: 'savings',    label: 'Savings / TFSA',         icon: '💰', description: 'Emergency fund, TFSA, FHSA, HISA',          accountType: 'savings',    required: false },
    { id: 'credit',     label: 'Credit Card(s)',         icon: '💳', description: 'All active credit card statements',          accountType: 'credit',     required: true },
    { id: 'loc',        label: 'Line of Credit',         icon: '📋', description: 'Personal LOC or home equity (HELOC)',        accountType: 'loc',        required: false },
    { id: 'mortgage',   label: 'Mortgage',               icon: '🏠', description: 'Mortgage statement or amortization schedule',accountType: 'mortgage',   required: false },
    { id: 'vehicle',    label: 'Vehicle Loan / Lease',   icon: '🚗', description: 'Car loan, truck payment, or lease',          accountType: 'vehicle',    required: false },
    { id: 'investment', label: 'Investments / RRSP',     icon: '📈', description: 'RRSP, brokerage, pension statements',        accountType: 'investment', required: false },
    { id: 'rental',     label: 'Rental Income',          icon: '🏘️', description: 'Income & expenses from rental properties',   accountType: 'rental',     required: false },
];

// Categories that are neither earning nor spending: shuffling money between
// your own accounts, and money handed to you by a lender. Both must stay out
// of income, spending, savings rate and budget totals.
export const NON_CASHFLOW_CATEGORIES = new Set(['Transfers', 'Loan Proceeds']);
export const isCashflow = (category) => !NON_CASHFLOW_CATEGORIES.has(category);

export function categorize(description) {
    // Bank exports pad columns with runs of spaces ("STUDENT LOAN     GSL"), so
    // match against a whitespace-collapsed copy — otherwise every multi-word
    // keyword silently fails on exactly the rows that need it most.
    const d = (description || '').toLowerCase().replace(/\s+/g, ' ').trim();
    for (const [cat, keys] of Object.entries(CATEGORY_KEYWORDS)) {
        if (keys.some(k => d.includes(k))) return cat;
    }
    return 'Other';
}

// Stable key for merchant override lookup — consistent between save and future imports
export const normalizeForOverride = (desc) =>
    (desc || '').toLowerCase().replace(/[^a-z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim().substring(0, 28);
