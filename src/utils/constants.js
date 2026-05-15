import { BarChart3, Target, Wallet, FileText, TrendingUp, Sparkles, Receipt } from 'lucide-react';

export const TABS = [
    { id: 'dashboard', label: 'Dashboard', icon: BarChart3 },
    { id: 'myrecovery', label: 'My Recovery', icon: Target },
    { id: 'finances', label: 'My Finances', icon: Wallet },
    { id: 'ledger', label: 'Ledger', icon: FileText },
    { id: 'networth', label: 'Net Worth', icon: TrendingUp },
    { id: 'advisor', label: 'AI Advisor', icon: Sparkles },
    { id: 'tax', label: 'Tax & Income', icon: Receipt },
];
