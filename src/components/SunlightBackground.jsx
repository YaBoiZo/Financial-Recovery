import React, { useRef, useEffect } from 'react';

function SunlightBackground() {
    const canvasRef = useRef(null);
    useEffect(() => {
        const canvas = canvasRef.current;
        const ctx = canvas.getContext('2d');
        let w = canvas.width = window.innerWidth;
        let h = canvas.height = window.innerHeight;
        let raf, t = 0;

        // ── Sun position ──────────────────────────────────────
        const SUN_CX = 0.72;
        const SUN_CY = 0.18;

        // ── Dust motes / light particles ──────────────────────
        const motes = Array.from({ length: 180 }, () => ({
            x: Math.random() * w,
            y: Math.random() * h,
            r: 0.6 + Math.random() * 2.2,
            base: 0.04 + Math.random() * 0.22,
            speed: 0.008 + Math.random() * 0.028,
            drift: (Math.random() - 0.5) * 0.012,
            tp: Math.random() * Math.PI * 2,
            tr: 0.3 + Math.random() * 1.2,
        }));

        // ── Clouds (pre-computed puff geometry) ───────────────
        const buildCloud = (cx, cy, baseR) => {
            const puffs = [];
            const n = 5 + Math.floor(Math.random() * 5);
            for (let i = 0; i < n; i++) {
                puffs.push({
                    ox: (Math.random() - 0.5) * baseR * 1.6,
                    oy: (Math.random() - 0.5) * baseR * 0.55,
                    r: baseR * (0.55 + Math.random() * 0.65),
                });
            }
            return { cx, cy, puffs, speed: 0.003 + Math.random() * 0.009, alpha: 0.55 + Math.random() * 0.35 };
        };

        const clouds = [
            buildCloud(0.12, 0.22, 110),
            buildCloud(0.38, 0.12, 90),
            buildCloud(0.62, 0.28, 75),
            buildCloud(0.85, 0.18, 100),
            buildCloud(0.25, 0.42, 65),
            buildCloud(0.55, 0.48, 55),
        ];
        const cloudX = clouds.map(c => c.cx * w);

        // ── God rays (pre-computed angles) ────────────────────
        const RAY_COUNT = 14;
        const rays = Array.from({ length: RAY_COUNT }, (_, i) => ({
            angle: (i / RAY_COUNT) * Math.PI * 2,
            width: 0.015 + Math.random() * 0.03,
            len: 0.55 + Math.random() * 0.35,
            phase: Math.random() * Math.PI * 2,
            speed: 0.0004 + Math.random() * 0.0006,
        }));

        // ── Draw sky gradient ──────────────────────────────────
        function drawSky() {
            const sky = ctx.createLinearGradient(0, 0, 0, h);
            sky.addColorStop(0,    '#b8d8f8');   // deep sky blue top
            sky.addColorStop(0.35, '#d4eaf8');   // mid sky
            sky.addColorStop(0.65, '#f0e8d0');   // warm horizon haze
            sky.addColorStop(1,    '#f8eed0');   // golden ground glow
            ctx.fillStyle = sky;
            ctx.fillRect(0, 0, w, h);
        }

        // ── Atmospheric haze band near horizon ────────────────
        function drawHaze() {
            const hy = h * 0.62;
            const haze = ctx.createLinearGradient(0, hy - h * 0.15, 0, hy + h * 0.18);
            haze.addColorStop(0, 'transparent');
            haze.addColorStop(0.5, 'rgba(255,230,160,0.13)');
            haze.addColorStop(1, 'transparent');
            ctx.fillStyle = haze;
            ctx.fillRect(0, hy - h * 0.15, w, h * 0.33);
        }

        // ── Draw god rays from sun ─────────────────────────────
        function drawGodRays() {
            const sx = SUN_CX * w;
            const sy = SUN_CY * h;
            ctx.save();
            ctx.globalCompositeOperation = 'screen';
            rays.forEach(ray => {
                const a = ray.angle + Math.sin(t * ray.speed * Math.PI * 2 + ray.phase) * 0.08;
                const ex = sx + Math.cos(a) * ray.len * Math.max(w, h);
                const ey = sy + Math.sin(a) * ray.len * Math.max(w, h);
                const half = ray.width * Math.max(w, h) * 0.5;
                const perp = { x: -Math.sin(a) * half, y: Math.cos(a) * half };
                const pulse = 0.7 + 0.3 * Math.sin(t * ray.speed * 3.1 + ray.phase);
                const grd = ctx.createLinearGradient(sx, sy, ex, ey);
                grd.addColorStop(0,    `rgba(255,220,100,${0.18 * pulse})`);
                grd.addColorStop(0.25, `rgba(255,210,80,${0.08 * pulse})`);
                grd.addColorStop(0.7,  `rgba(255,200,60,${0.025 * pulse})`);
                grd.addColorStop(1,    'transparent');
                ctx.beginPath();
                ctx.moveTo(sx + perp.x, sy + perp.y);
                ctx.lineTo(ex + perp.x * 2.5, ey + perp.y * 2.5);
                ctx.lineTo(ex - perp.x * 2.5, ey - perp.y * 2.5);
                ctx.lineTo(sx - perp.x, sy - perp.y);
                ctx.closePath();
                ctx.fillStyle = grd;
                ctx.fill();
            });
            ctx.globalCompositeOperation = 'source-over';
            ctx.restore();
        }

        // ── Draw sun ──────────────────────────────────────────
        function drawSun() {
            const sx = SUN_CX * w;
            const sy = SUN_CY * h;

            // Outer atmosphere glow
            const atm = ctx.createRadialGradient(sx, sy, 0, sx, sy, 320);
            atm.addColorStop(0,    'rgba(255,230,120,0.28)');
            atm.addColorStop(0.35, 'rgba(255,200,80,0.10)');
            atm.addColorStop(0.7,  'rgba(255,180,60,0.04)');
            atm.addColorStop(1,    'transparent');
            ctx.fillStyle = atm;
            ctx.beginPath(); ctx.arc(sx, sy, 320, 0, Math.PI * 2); ctx.fill();

            // Corona
            const corona = ctx.createRadialGradient(sx, sy, 24, sx, sy, 90);
            corona.addColorStop(0,   'rgba(255,245,180,0.95)');
            corona.addColorStop(0.5, 'rgba(255,220,100,0.45)');
            corona.addColorStop(1,   'transparent');
            ctx.fillStyle = corona;
            ctx.beginPath(); ctx.arc(sx, sy, 90, 0, Math.PI * 2); ctx.fill();

            // Solar disc
            const disc = ctx.createRadialGradient(sx - 6, sy - 6, 0, sx, sy, 26);
            disc.addColorStop(0,   'rgba(255,255,230,1)');
            disc.addColorStop(0.6, 'rgba(255,240,160,1)');
            disc.addColorStop(1,   'rgba(255,210,80,0.9)');
            ctx.fillStyle = disc;
            ctx.beginPath(); ctx.arc(sx, sy, 26, 0, Math.PI * 2); ctx.fill();
        }

        // ── Draw cloud ────────────────────────────────────────
        function drawCloud(c, idx) {
            const cx = cloudX[idx];
            const cy = c.cy * h;
            ctx.save();
            // Soft shadow below cloud
            c.puffs.forEach(p => {
                const sg = ctx.createRadialGradient(cx + p.ox, cy + p.oy + p.r * 0.55, 0, cx + p.ox, cy + p.oy + p.r * 0.55, p.r * 0.7);
                sg.addColorStop(0, 'rgba(180,160,100,0.08)');
                sg.addColorStop(1, 'transparent');
                ctx.fillStyle = sg;
                ctx.beginPath(); ctx.arc(cx + p.ox, cy + p.oy + p.r * 0.55, p.r * 0.7, 0, Math.PI * 2); ctx.fill();
            });
            // Cloud body puffs
            c.puffs.forEach(p => {
                const cg = ctx.createRadialGradient(cx + p.ox, cy + p.oy - p.r * 0.15, p.r * 0.2, cx + p.ox, cy + p.oy, p.r);
                cg.addColorStop(0,   `rgba(255,252,245,${c.alpha})`);
                cg.addColorStop(0.6, `rgba(245,242,235,${c.alpha * 0.7})`);
                cg.addColorStop(1,   `rgba(230,228,222,${c.alpha * 0.15})`);
                ctx.fillStyle = cg;
                ctx.beginPath(); ctx.arc(cx + p.ox, cy + p.oy, p.r, 0, Math.PI * 2); ctx.fill();
            });
            ctx.restore();
            // Slow rightward drift
            cloudX[idx] += c.speed;
            if (cloudX[idx] > w + 220) cloudX[idx] = -220;
        }

        // ── Draw mote ─────────────────────────────────────────
        function drawMote(m) {
            const tw = Math.sin(t * m.tr + m.tp);
            const alpha = Math.max(0.01, m.base * (0.6 + 0.4 * tw));
            m.y -= m.speed;
            m.x += m.drift;
            if (m.y < -5) { m.y = h + 5; m.x = Math.random() * w; }
            if (m.x < -5) m.x = w + 5;
            if (m.x > w + 5) m.x = -5;
            const mg = ctx.createRadialGradient(m.x, m.y, 0, m.x, m.y, m.r * 2.5);
            mg.addColorStop(0,   `rgba(255,220,100,${alpha * 1.4})`);
            mg.addColorStop(0.5, `rgba(255,200,80,${alpha * 0.5})`);
            mg.addColorStop(1,   'transparent');
            ctx.fillStyle = mg;
            ctx.beginPath(); ctx.arc(m.x, m.y, m.r * 2.5, 0, Math.PI * 2); ctx.fill();
        }

        // ── Vignette (gentle warm inner shadow) ───────────────
        function drawVignette() {
            const g = ctx.createRadialGradient(w / 2, h / 2, h * 0.28, w / 2, h / 2, h * 0.95);
            g.addColorStop(0, 'transparent');
            g.addColorStop(1, 'rgba(180,130,40,0.18)');
            ctx.fillStyle = g;
            ctx.fillRect(0, 0, w, h);
        }

        // ── Main loop ─────────────────────────────────────────
        function frame() {
            t++;
            drawSky();
            drawHaze();
            drawGodRays();
            drawSun();
            clouds.forEach((c, i) => drawCloud(c, i));
            motes.forEach(drawMote);
            drawVignette();
            raf = requestAnimationFrame(frame);
        }

        frame();
        const onResize = () => {
            w = canvas.width = window.innerWidth;
            h = canvas.height = window.innerHeight;
        };
        window.addEventListener('resize', onResize);
        return () => { cancelAnimationFrame(raf); window.removeEventListener('resize', onResize); };
    }, []);
    return <canvas ref={canvasRef} style={{ position: 'fixed', inset: 0, zIndex: 0, pointerEvents: 'none' }} />;
}

export default SunlightBackground;
