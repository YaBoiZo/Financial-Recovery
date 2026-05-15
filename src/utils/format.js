export const fmt = (n) => {
    const num = Number(n) || 0;
    return num.toLocaleString('en-CA', { style: 'currency', currency: 'CAD' });
};

export const fmtShort = (n) => {
    const num = Math.abs(Number(n) || 0);
    if (num >= 1000) return 'C$' + (num / 1000).toFixed(1) + 'k';
    return 'C$' + num.toFixed(0);
};

export const pct = (n) => (Number(n) || 0).toFixed(1) + '%';
