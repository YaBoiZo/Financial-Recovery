import React, { useState } from 'react';

function Tip({ term, children }) {
    const [open, setOpen] = useState(false);
    return (
        <span className="relative inline-flex items-center gap-0.5">
            <span className="border-b border-dashed border-slate-500 cursor-help" onMouseEnter={() => setOpen(true)} onMouseLeave={() => setOpen(false)}>
                {term}
            </span>
            {open && (
                <span className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 z-50 w-56 px-3 py-2 rounded-xl text-xs text-slate-200 bg-[#0c0e18] border border-white/10 shadow-xl pointer-events-none leading-relaxed text-center">
                    {children}
                    <span className="absolute top-full left-1/2 -translate-x-1/2 border-4 border-transparent border-t-[#1a1f2e]" />
                </span>
            )}
        </span>
    );
}

export default Tip;
