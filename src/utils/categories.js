import {
    DollarSign, TrendingUp, CreditCard,
    Car, Zap, ShoppingBag, Utensils, Heart, Tv, Bus, Repeat,
    HelpCircle, GripVertical, Calendar, Loader2, Bot, User, Info,
    Shield, GraduationCap, Plane, HandHeart, Receipt, Search,
    Filter, Hash, Stethoscope, Building2, Wrench, Banknote,
    Home, ArrowUpRight
} from 'lucide-react';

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
    { name: 'Debt Payments', icon: CreditCard, color: '#e11d48' },
    { name: 'Other', icon: HelpCircle, color: '#94a3b8' },
];

// ORDER MATTERS: more-specific categories first to avoid false matches
export const CATEGORY_KEYWORDS = {
    'Transfers': ['tfr-to', 'tfr-fr', 'send e-tfr', 'pts to:', 'pts frm:', 'ssv to:', 'ssv frm:', 'cash app', 'wire', 'atm dep', 'moved funds', 'to:td c/c', 'payment - thank you', 'payment thank you', 'online payment', 'payment received', 'credit card payment', 'credit card pmt', 'td credit card', 'td visa', 'td mastercard', 'visa payment', 'mastercard payment', 'cc payment', 'cc pmt'],
    'Cash & ATM': ['atm w/d', 'fx atm w/d', 'cash withdra', 'cash withdrawal'],
    'Income': ['redpath sugar', 'gc 3384-deposit', 'e-transfer', 'mobile deposit', 'cancel e-tfr', 'deposit', 'payroll', 'salary', 'income', 'direct dep', 'employer', 'refund', 'reimbursement', 'cashback', 'dividend', 'interest earned'],
    'Mortgage': ['td mortgage', 'mortgage', 'mtg pmt', 'home loan', 'first national', 'mcap', 'rbc mortgage', 'bmo mortgage', 'cibc mortgage', 'scotiabank mtg'],
    'Maintenance': ['tscc', 'hoa', 'condo fee', 'condo corp', 'strata fee', 'maintenance fee', 'property management', 'building fee', 'common element'],
    'Housing': ['rent', 'lease', 'property', 'landlord', 'apartment', 'realty', 'century21'],
    'Insurance': ['pafco ins', 'insurance', 'insur'],
    'Education': ['centennial coll', 'osap', 'nslsc', 'ocas applicatio', 'tuition', 'college', 'university', 'school', 'mcmaster childr'],
    'Travel': ['air can', 'united air', 'flair indirect', 'expedia', 'hotel', 'airbnb', 'booking.com', 'flight', 'airline', 'smf*porter', 'ag travel', 'porter', 'pinehurst lake', 'ca wonderland', 'clifton hill'],
    'Donations': ['muslim associat', 'jamia masji', 'launchgood', 'sq *jamia', 'charity', 'donation', 'mosque', 'church fund', 'brantcommunityh', 'thecorporationo', 'sq *gifty'],
    'Taxes & Fees': ['gov*tor-tax', 'toronto tax', 'anytim  fee', 'monthly account fee', 'fx atm w/d fee', 'cancel e-tfr fee', 'abc*4189', 'afterpay'],
    'Food & Dining': ['starbucks', 'mcdonald', 'burger', 'pizza', 'restaurant', 'cafe', 'coffee', 'grubhub', 'doordash', 'uber eats', 'chipotle', 'subway', 'taco', 'wendy', 'dunkin', 'panera', 'chick-fil', 'domino', 'bakery', 'sushi', 'tim horton', 'mary brown', 'kfc', 'popeyes', 'church\'s chicke', 'halibut house', 'shawarma', 'karahi', 'karachi', 'dal moro', 'osmow', 'waffle', 'gladiator burge', 'stacked paris', 'laari adda', 'nawab', 'dspot', 'freshly squeeze', 'mutabak karak', '3 food street', 'farah food', 'emaan grocer', 'sobeys', 'zehrs', 'kitchen market', 'buffalo and for', 'ct shawarma', 'blackstone stea', 'bob   amigoz', 'twistee dairy', 'zalabya', 'pizza karachi', 'chicago pub', 'snackamarack', 'skipthedishes', 'dave', 'hot chick', 'jay\'s nf', 'popeye', '3 drinks', 'erin mills', 'pizza hut', 'acs breaktime', 'sh vending', 'sp snackamarack', 'gateway newstan', 'booster juice', 'umi teriyaki', 'nora\'s fresh', 'food basics', 'sq *la patisser', 'sq *hui jing', 'tst-hakkaliciou', 'tst*', 'charleys', 'nuts facto', 'sq *clover', 'silver spoon', 'la pita', 'lakeshore ice', 'potato bar', 'huntsville pizz', 'mumbai xpress', 'paan casa', 'am 2 pm', 'krispykreme', 'hakka hut', '7 eleven', 'shelbys white', 'dana-redpath', 'yaari adda', 'usat_wt'],
    'Transport': ['uber canada', 'uber* pending', 'uber can rev', 'uberdirectca', 'lyft', 'shell', 'chevron', 'bp', 'fuel', 'parking', 'toll', 'transit', 'metro', 'train', 'automotive', 'car wash', 'tesla', 'flo service', 'pioneer stn', 'husky', 'esso', '407-etr', 'presto', 'uber holdings', 'air-serv', 'coke_'],
    'Subscriptions': ['netflix', 'spotify', 'hulu', 'disney', 'apple.com/bill', 'youtube', 'hbo', 'amazon prime', 'subscription', 'membership', 'patreon', 'adobe', 'rogers'],
    'Entertainment': ['cinema', 'cineplex', 'movie', 'theater', 'concert', 'ticket', 'gaming', 'steam', 'playstation', 'xbox', 'nintendo', 'amc', 'regal', 'gamestop', 'gametime social', 'gametime eatery', 'claire\'s', 'sport chek', 'forever 21', 'dark crystal'],
    'Healthcare': ['pharmacy', 'cvs', 'walgreens', 'doctor', 'hospital', 'medical', 'dental', 'health', 'clinic', 'optom', 'vision', 'rexall', 'shoppers drug', 'trillium health', 'vogue optic', 'juravinski'],
    'Shopping': ['amazon', 'amzn', 'walmart', 'wal-mart', 'target', 'costco', 'best buy', 'home depot', 'ikea', 'macys', 'nordstrom', 'ebay', 'etsy', 'dollarama', 'dollar tree', 'winners', 'coach', 'michael kors', 'zara', 'urban behavior', 'hm square', 'hm ca', 'sephora', 'daisy mart', 'staples', 'petsmart', 'pet valu', 'canadian tire', 'cell zone', 'future tech', 'ls khairi', 'cobblestone', 'maruti', 'puma canada', 'skechers', 'automania', 'vip vape', 'select vape', 'cpc / scp', 'goodness me', 'claire\'s #', '#391 sport', 'kate spade', 'columbia 5', 'sp knix', 'ls ag perfume', 'the village', 'store '],
    'Utilities': ['electric', 'water', 'gas bill', 'internet', 'comcast', 'att', 'verizon', 't-mobile', 'utility', 'power', 'sewage', 'trash', 'waste', 'xfinity', 'spectrum', 'phone bill', 'metergy', 'ez-pay'],
    'Debt Payments': ['loan payment', 'loan pmt', 'minimum payment', 'student loan', 'car payment', 'auto payment', 'michael hill', 'jordan barber'],
};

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

export function categorize(description) {
    const d = (description || '').toLowerCase();
    for (const [cat, keys] of Object.entries(CATEGORY_KEYWORDS)) {
        if (keys.some(k => d.includes(k))) return cat;
    }
    return 'Other';
}

// Stable key for merchant override lookup — consistent between save and future imports
export const normalizeForOverride = (desc) =>
    (desc || '').toLowerCase().replace(/[^a-z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim().substring(0, 28);
