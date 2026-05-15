import React from 'react';
import { ArrowUpRight, ArrowDownRight } from 'lucide-react';
import AnimatedNumber from './AnimatedNumber';

function StatCard({ label, value, icon: Icon, trend, color = 'emerald' }) {
    const palette = {
        emerald: { fg: '#23d48b', bg: 'rgba(14,203,129,0.08)' },
        rose:    { fg: '#fb7185', bg: 'rgba(244,63,94,0.08)' },
        blue:    { fg: '#60a5fa', bg: 'rgba(59,130,246,0.08)' },
        amber:   { fg: '#fbbf24', bg: 'rgba(245,158,11,0.08)' },
    };
    const p = palette[color] || palette.emerald;
    const positive = Number(value) >= 0;
    return (
        <div className="glass-card stat-card p-5 animate-fade-in">
            <div className="flex items-start justify-between mb-5">
                <span style={{ fontSize: 10, fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.09em', color: 'var(--text-3)' }}>{label}</span>
                <div style={{ width: 28, height: 28, borderRadius: 7, background: p.bg, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                    <Icon size={13} style={{ color: p.fg }} strokeWidth={2} />
                </div>
            </div>
            <AnimatedNumber
                value={value}
                className={`stat-value text-[1.9rem] font-semibold ${positive ? 'num-income' : 'num-expense'}`}
            />
            {trend !== undefined && (
                <div style={{ display: 'flex', alignItems: 'center', gap: 4, marginTop: 8, fontSize: 11, fontWeight: 500, color: trend >= 0 ? '#23d48b' : '#fb7185' }}>
                    {trend >= 0 ? <ArrowUpRight size={12} /> : <ArrowDownRight size={12} />}
                    <span>{Math.abs(trend).toFixed(1)}% vs last month</span>
                </div>
            )}
        </div>
    );
}

export default StatCard;
