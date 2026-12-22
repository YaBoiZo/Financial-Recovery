import React, { useState, useRef, useEffect } from 'react';

function AnimatedNumber({ value, prefix = '$', decimals = 2, className = '' }) {
    const [display, setDisplay] = useState(0);
    const ref = useRef(null);
    useEffect(() => {
        const target = Number(value) || 0;
        const start = display;
        const duration = 800;
        const startTime = performance.now();
        const animate = (now) => {
            const elapsed = now - startTime;
            const progress = Math.min(elapsed / duration, 1);
            const eased = 1 - Math.pow(1 - progress, 3);
            setDisplay(start + (target - start) * eased);
            if (progress < 1) ref.current = requestAnimationFrame(animate);
        };
        ref.current = requestAnimationFrame(animate);
        return () => cancelAnimationFrame(ref.current);
    }, [value]);
    const num = display.toLocaleString('en-US', { minimumFractionDigits: decimals, maximumFractionDigits: decimals });
    return <span className={`font-mono ${className}`}>{prefix}{num}</span>;
}

export default AnimatedNumber;
