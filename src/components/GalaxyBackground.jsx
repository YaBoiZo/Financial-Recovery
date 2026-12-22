import React, { useRef, useEffect } from 'react';

function GalaxyBackground() {
    const canvasRef = useRef(null);
    useEffect(() => {
        const canvas = canvasRef.current;
        const ctx = canvas.getContext('2d');
        let w = canvas.width = window.innerWidth;
        let h = canvas.height = window.innerHeight;
        let raf, t = 0;

        // ── Star factory ──────────────────────────────────────
        const mkStars = (n, rMin, rMax, sMin, sMax) =>
            Array.from({ length: n }, () => {
                const roll = Math.random();
                // Realistic color temperatures: blue-white dominant, some warm, some pure white
                const hue = roll < 0.5 ? 210 + Math.random() * 25
                          : roll < 0.72 ? 195 + Math.random() * 15
                          : roll < 0.86 ? 38  + Math.random() * 18
                          : 0;
                const sat = hue > 100 ? 35 + Math.random() * 35 : 8;
                return {
                    x: Math.random() * w, y: Math.random() * h,
                    r: rMin + Math.random() * (rMax - rMin),
                    base: 0.12 + Math.random() * 0.78,
                    speed: sMin + Math.random() * (sMax - sMin),
                    tp: Math.random() * Math.PI * 2,        // twinkle phase
                    tr: 0.25 + Math.random() * 1.8,         // twinkle rate
                    hue, sat,
                };
            });

        const stars = [
            ...mkStars(480, 0.18, 0.65, 0.018, 0.055),   // distant field
            ...mkStars(120, 0.65, 1.35, 0.009, 0.032),   // mid-field
            ...mkStars(35,  1.5,  3.4,  0.004, 0.014),   // foreground gems
        ];

        // Milky-way density band — diagonal smear of faint stars
        const mwStars = Array.from({ length: 260 }, () => {
            const t0 = Math.random();
            return {
                x: t0 * w * 1.4 - w * 0.2,
                y: t0 * h * 0.6 + (Math.random() - 0.5) * h * 0.55 + h * 0.15,
                r: 0.15 + Math.random() * 0.45,
                base: 0.04 + Math.random() * 0.14,
                speed: 0.006 + Math.random() * 0.015,
                tp: Math.random() * Math.PI * 2, tr: 0.15 + Math.random() * 0.5,
                hue: 200 + Math.random() * 30, sat: 20,
            };
        });

        // ── GALAXIES ────────────────────────────────────────
        // buildGalaxy pre-generates all stable geometry so there's zero flicker
        const buildGalaxy = (cfg) => {
            const { arms, size, coreRGB, innerRGB, outerRGB } = cfg;
            const armStars = [];

            // ── Spiral arm stars ──────────────────────────────
            const sPerArm = 280;
            for (let arm = 0; arm < arms; arm++) {
                const armOff = (arm / arms) * Math.PI * 2;
                for (let i = 0; i < sPerArm; i++) {
                    const frac    = i / sPerArm;
                    const angle   = armOff + frac * Math.PI * 4.5;          // 2.25 full rotations
                    const radius  = Math.pow(frac, 0.6) * size;             // logarithmic
                    const scatter = radius * 0.22 * (0.5 + frac);           // flares outward
                    const px      = Math.cos(angle) * radius + (Math.random() - 0.5) * scatter * 2;
                    const py      = Math.sin(angle) * radius + (Math.random() - 0.5) * scatter * 2;
                    // Colour: warm core → vivid arm colour → blue-white tips
                    const blend   = Math.min(frac * 1.4, 1);
                    const [ir,ig,ib] = innerRGB, [or,og,ob] = outerRGB;
                    const sr = Math.round(ir + (or-ir) * blend);
                    const sg = Math.round(ig + (og-ig) * blend);
                    const sb = Math.round(ib + (ob-ib) * blend);
                    const alpha   = (1 - frac * 0.55) * (0.55 + Math.random() * 0.45);
                    // Star-forming region (bright pink/teal knots on outer arms)
                    const isSFR   = frac > 0.45 && Math.random() < 0.055;
                    armStars.push({
                        px, py,
                        r:     isSFR ? 1.8 + Math.random() * 2.0 : 0.4 + Math.random() * 1.2,
                        color: isSFR
                            ? `rgba(255,160,220,${0.75 + Math.random() * 0.25})`
                            : `rgba(${sr},${sg},${sb},${alpha})`,
                        glow:  isSFR,
                    });
                }
            }

            // ── Bulge / bar ───────────────────────────────────
            for (let i = 0; i < 120; i++) {
                const a   = Math.random() * Math.PI * 2;
                const r   = Math.pow(Math.random(), 0.45) * size * 0.22;
                const [cr,cg,cb] = coreRGB;
                armStars.push({
                    px: Math.cos(a)*r, py: Math.sin(a)*r,
                    r:  0.4 + Math.random() * 1.0,
                    color: `rgba(${cr},${cg},${cb},${0.55 + Math.random() * 0.45})`,
                    glow: false,
                });
            }

            // ── Arm nebula gas blobs (pre-computed positions) ─
            const gasBlobs = [];
            for (let arm = 0; arm < arms; arm++) {
                const armOff = (arm / arms) * Math.PI * 2;
                for (let i = 8; i < 70; i += 3) {
                    const frac   = i / 70;
                    const angle  = armOff + frac * Math.PI * 4.5;
                    const radius = Math.pow(frac, 0.6) * size;
                    gasBlobs.push({
                        px: Math.cos(angle) * radius,
                        py: Math.sin(angle) * radius,
                        size: size * 0.14 * (1 - frac * 0.4),
                        frac,
                    });
                }
            }

            return { ...cfg, armStars, gasBlobs };
        };

        const galaxyDefs = [
            // Giant blue-purple spiral — left side
            buildGalaxy({
                cx: 0.18, cy: 0.52, size: 320, tilt: 0.42, angle: 0.7, arms: 2,
                coreRGB:  [255, 240, 200],
                innerRGB: [200, 160, 255],
                outerRGB: [80,  140, 255],
                gasRGB:   [120, 80,  255],
                rotRate:  4.2e-4, drift: 0.006,
            }),
            // Vivid teal-gold barred spiral — right-center
            buildGalaxy({
                cx: 0.82, cy: 0.38, size: 260, tilt: 0.32, angle: -0.9, arms: 3,
                coreRGB:  [255, 230, 160],
                innerRGB: [255, 180, 80 ],
                outerRGB: [0,   220, 200],
                gasRGB:   [0,   200, 180],
                rotRate:  5.0e-4, drift: 0.005,
            }),
            // Small magenta-rose — bottom area
            buildGalaxy({
                cx: 0.55, cy: 0.80, size: 180, tilt: 0.50, angle: 2.2, arms: 2,
                coreRGB:  [255, 220, 240],
                innerRGB: [255, 100, 180],
                outerRGB: [180, 60,  255],
                gasRGB:   [200, 60,  220],
                rotRate:  6.0e-4, drift: 0.004,
            }),
        ];
        const galaxyY = galaxyDefs.map(g => g.cy * h);

        function drawGalaxy(g, idx) {
            const gx  = g.cx * w;
            const gy  = galaxyY[idx];
            const rot = g.angle + t * g.rotRate;
            const [gr, gg, gb] = g.gasRGB;
            const [cr, cg, cb] = g.coreRGB;

            ctx.save();
            ctx.translate(gx, gy);
            ctx.rotate(rot);
            ctx.scale(1, g.tilt);

            // ── Pass 1: Outer stellar halo (screen blend — additive luminosity)
            ctx.globalCompositeOperation = 'screen';
            const halo = ctx.createRadialGradient(0, 0, 0, 0, 0, g.size * 1.35);
            halo.addColorStop(0,    `rgba(${cr},${cg},${cb},0.18)`);
            halo.addColorStop(0.35, `rgba(${gr},${gg},${gb},0.09)`);
            halo.addColorStop(0.75, `rgba(${gr},${gg},${gb},0.03)`);
            halo.addColorStop(1,    'transparent');
            ctx.fillStyle = halo;
            ctx.beginPath(); ctx.arc(0, 0, g.size * 1.35, 0, Math.PI * 2); ctx.fill();

            // ── Pass 2: Arm nebula gas (screen — coloured ionised gas clouds)
            g.gasBlobs.forEach(blob => {
                const alpha = blob.frac < 0.25
                    ? blob.frac / 0.25 * 0.38
                    : (1 - blob.frac) * 0.38;
                const grd = ctx.createRadialGradient(blob.px, blob.py, 0, blob.px, blob.py, blob.size);
                grd.addColorStop(0, `rgba(${gr},${gg},${gb},${alpha})`);
                grd.addColorStop(1, 'transparent');
                ctx.fillStyle = grd;
                ctx.beginPath(); ctx.arc(blob.px, blob.py, blob.size, 0, Math.PI * 2); ctx.fill();
            });

            // ── Pass 3: Arm + bulge stars (normal blend)
            ctx.globalCompositeOperation = 'source-over';
            g.armStars.forEach(s => {
                if (s.glow) {
                    // star-forming knot — small bright aura
                    const sg = ctx.createRadialGradient(s.px, s.py, 0, s.px, s.py, s.r * 3);
                    sg.addColorStop(0, 'rgba(255,160,220,0.5)');
                    sg.addColorStop(1, 'transparent');
                    ctx.fillStyle = sg;
                    ctx.beginPath(); ctx.arc(s.px, s.py, s.r * 3, 0, Math.PI * 2); ctx.fill();
                }
                ctx.beginPath();
                ctx.arc(s.px, s.py, s.r, 0, Math.PI * 2);
                ctx.fillStyle = s.color;
                ctx.fill();
            });

            // ── Pass 4: Core bulge glow (screen)
            ctx.globalCompositeOperation = 'screen';
            const core = ctx.createRadialGradient(0, 0, 0, 0, 0, g.size * 0.28);
            core.addColorStop(0,    `rgba(${cr},${cg},${cb},0.95)`);
            core.addColorStop(0.3,  `rgba(${cr},${cg},${cb},0.55)`);
            core.addColorStop(0.65, `rgba(${Math.round(cr*0.6)},${Math.round(cg*0.5)},${Math.round(cb*0.4)},0.18)`);
            core.addColorStop(1,    'transparent');
            ctx.fillStyle = core;
            ctx.beginPath(); ctx.arc(0, 0, g.size * 0.28, 0, Math.PI * 2); ctx.fill();

            // ── Pass 5: White-hot nucleus point
            const nuc = ctx.createRadialGradient(0, 0, 0, 0, 0, g.size * 0.045);
            nuc.addColorStop(0,   'rgba(255,255,255,1)');
            nuc.addColorStop(0.4, `rgba(${cr},${cg},${cb},0.8)`);
            nuc.addColorStop(1,   'transparent');
            ctx.fillStyle = nuc;
            ctx.beginPath(); ctx.arc(0, 0, g.size * 0.045, 0, Math.PI * 2); ctx.fill();

            ctx.globalCompositeOperation = 'source-over';
            ctx.restore();

            // Imperceptibly slow upward drift
            galaxyY[idx] -= g.drift;
            if (galaxyY[idx] < -g.size * 2.5) galaxyY[idx] = h + g.size * 2.5;
        }

        // ── Nebulae ─────────────────────────────────────────
        // Each nebula: center (cx,cy), ellipse radii (erx,ery), RGBA core,
        // RGBA mid, oscillation (dxA/dxF for x, dyA/dyF for y)
        const nebulae = [
            // Deep violet — top-left quadrant
            { cx:0.12, cy:0.18, erx:0.62, ery:0.50,
              c0:'rgba(110,30,220,0.22)', c1:'rgba(80,15,170,0.10)', c2:'rgba(50,5,120,0.04)',
              dxA:0.055,dxF:8.8e-5, dyA:0.04,dyF:1.3e-4 },
            // Electric teal — top-right
            { cx:0.85, cy:0.10, erx:0.50, ery:0.44,
              c0:'rgba(0,140,230,0.20)', c1:'rgba(0,100,190,0.09)', c2:'rgba(0,60,140,0.03)',
              dxA:0.04, dxF:7.2e-5, dyA:0.055,dyF:1.0e-4 },
            // Hot magenta — bottom-center
            { cx:0.52, cy:0.82, erx:0.48, ery:0.42,
              c0:'rgba(190,20,140,0.18)', c1:'rgba(150,10,100,0.08)', c2:'rgba(100,5,70,0.03)',
              dxA:0.06, dxF:1.1e-4, dyA:0.035,dyF:9.0e-5 },
            // Soft cyan — center
            { cx:0.40, cy:0.48, erx:0.35, ery:0.32,
              c0:'rgba(0,190,220,0.10)', c1:'rgba(0,150,180,0.05)', c2:'transparent',
              dxA:0.03, dxF:6.5e-5, dyA:0.03,dyF:1.2e-4 },
            // Amber nebula — right-center (rare warm tone)
            { cx:0.88, cy:0.62, erx:0.34, ery:0.38,
              c0:'rgba(200,80,20,0.12)', c1:'rgba(160,50,10,0.05)', c2:'transparent',
              dxA:0.045,dxF:9.5e-5, dyA:0.04,dyF:7.5e-5 },
        ];

        function drawNebula(n) {
            const x = (n.cx + Math.sin(t * n.dxF * Math.PI * 2) * n.dxA) * w;
            const y = (n.cy + Math.cos(t * n.dyF * Math.PI * 2) * n.dyA) * h;
            const rx = n.erx * Math.min(w, h);
            const ry = n.ery * Math.min(w, h);
            ctx.save();
            ctx.translate(x, y);
            ctx.scale(1, ry / rx);
            const g = ctx.createRadialGradient(0, 0, 0, 0, 0, rx);
            g.addColorStop(0,    n.c0);
            g.addColorStop(0.42, n.c1);
            g.addColorStop(0.78, n.c2 === 'transparent' ? 'rgba(0,0,0,0)' : n.c2);
            g.addColorStop(1,    'rgba(0,0,0,0)');
            ctx.fillStyle = g;
            ctx.beginPath();
            ctx.arc(0, 0, rx, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
        }

        // ── Shooting stars ───────────────────────────────────
        const shooters = [];
        let nextShoot = 300 + Math.random() * 400;

        function spawnShooter() {
            const angle = (Math.PI / 6) + Math.random() * (Math.PI / 5);
            const speed = 9 + Math.random() * 14;
            const len   = 120 + Math.random() * 200;
            shooters.push({
                x: Math.random() * w * 0.75,
                y: Math.random() * h * 0.45,
                vx: Math.cos(angle) * speed,
                vy: Math.sin(angle) * speed,
                len, life: 0,
                maxLife: Math.round(len / speed) + 18,
                hue: Math.random() < 0.65 ? 200 : 45,
            });
        }

        function drawShooters() {
            for (let i = shooters.length - 1; i >= 0; i--) {
                const s = shooters[i];
                const progress = s.life / s.maxLife;
                const alpha = progress < 0.15 ? progress / 0.15
                            : progress > 0.75 ? (1 - progress) / 0.25 : 1;
                const tail = { x: s.x - s.vx * (s.len / 14), y: s.y - s.vy * (s.len / 14) };
                const g = ctx.createLinearGradient(tail.x, tail.y, s.x, s.y);
                g.addColorStop(0, 'transparent');
                g.addColorStop(0.6, `hsla(${s.hue},70%,90%,${alpha * 0.35})`);
                g.addColorStop(1,   `hsla(${s.hue},60%,98%,${alpha})`);
                ctx.beginPath();
                ctx.moveTo(tail.x, tail.y);
                ctx.lineTo(s.x, s.y);
                ctx.strokeStyle = g;
                ctx.lineWidth = 1.2;
                ctx.stroke();
                // Bright head glow
                const hg = ctx.createRadialGradient(s.x, s.y, 0, s.x, s.y, 6);
                hg.addColorStop(0, `hsla(${s.hue},60%,98%,${alpha * 0.9})`);
                hg.addColorStop(1, 'transparent');
                ctx.fillStyle = hg;
                ctx.beginPath(); ctx.arc(s.x, s.y, 6, 0, Math.PI * 2); ctx.fill();

                s.x += s.vx; s.y += s.vy; s.life++;
                if (s.life >= s.maxLife) shooters.splice(i, 1);
            }
        }

        // ── Draw one star ─────────────────────────────────────
        function drawStar(s, glow) {
            const tw    = Math.sin(t * s.tr + s.tp);
            const alpha = Math.max(0.04, s.base * (0.72 + 0.28 * tw));
            s.y -= s.speed;
            if (s.y < -5) { s.y = h + 5; s.x = Math.random() * w; }

            if (glow && s.r > 1.3) {
                // Soft outer aura
                const ar = s.r * (s.r > 2.4 ? 8 : 5.5);
                const ag = ctx.createRadialGradient(s.x, s.y, 0, s.x, s.y, ar);
                ag.addColorStop(0,   `hsla(${s.hue},${s.sat + 10}%,96%,${alpha * 0.55})`);
                ag.addColorStop(0.4, `hsla(${s.hue},${s.sat}%,92%,${alpha * 0.18})`);
                ag.addColorStop(1,   'transparent');
                ctx.fillStyle = ag;
                ctx.beginPath(); ctx.arc(s.x, s.y, ar, 0, Math.PI * 2); ctx.fill();

                // 4-point diffraction cross on largest stars
                if (s.r > 2.5) {
                    const crossLen = s.r * 9;
                    const crossAlpha = alpha * 0.22;
                    [[1,0],[0,1],[ 0.7, 0.7],[-0.7, 0.7]].forEach(([dx, dy]) => {
                        const cg = ctx.createLinearGradient(
                            s.x - dx * crossLen, s.y - dy * crossLen,
                            s.x + dx * crossLen, s.y + dy * crossLen);
                        cg.addColorStop(0, 'transparent');
                        cg.addColorStop(0.5, `hsla(${s.hue},50%,98%,${crossAlpha})`);
                        cg.addColorStop(1, 'transparent');
                        ctx.strokeStyle = cg;
                        ctx.lineWidth = 0.8;
                        ctx.beginPath();
                        ctx.moveTo(s.x - dx * crossLen, s.y - dy * crossLen);
                        ctx.lineTo(s.x + dx * crossLen, s.y + dy * crossLen);
                        ctx.stroke();
                    });
                }
            }

            // Star core
            ctx.beginPath();
            ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
            ctx.fillStyle = `hsla(${s.hue},${s.sat}%,97%,${alpha})`;
            ctx.fill();
        }

        // ── Vignette ─────────────────────────────────────────
        function drawVignette() {
            const g = ctx.createRadialGradient(w/2, h/2, h*0.25, w/2, h/2, h*0.9);
            g.addColorStop(0, 'transparent');
            g.addColorStop(1, 'rgba(1,4,12,0.72)');
            ctx.fillStyle = g;
            ctx.fillRect(0, 0, w, h);
        }

        // ── Main loop ─────────────────────────────────────────
        function frame() {
            t++;

            // Void base
            ctx.fillStyle = '#020710';
            ctx.fillRect(0, 0, w, h);

            // Nebulae (screen blend for authentic luminosity)
            ctx.globalCompositeOperation = 'screen';
            nebulae.forEach(drawNebula);
            ctx.globalCompositeOperation = 'source-over';

            // Distant galaxies — drawn before stars so stars appear in front
            galaxyDefs.forEach((g, i) => drawGalaxy(g, i));

            // Milky-way haze
            mwStars.forEach(s => drawStar(s, false));

            // Star layers — back to front
            stars.slice(0, 480).forEach(s => drawStar(s, false));
            stars.slice(480, 600).forEach(s => drawStar(s, false));
            stars.slice(600).forEach(s => drawStar(s, true));

            // Shooting stars
            if (--nextShoot <= 0) {
                spawnShooter();
                nextShoot = 280 + Math.random() * 480;
            }
            drawShooters();

            // Vignette to focus attention on center content
            drawVignette();

            raf = requestAnimationFrame(frame);
        }

        frame();
        const onResize = () => {
            w = canvas.width  = window.innerWidth;
            h = canvas.height = window.innerHeight;
        };
        window.addEventListener('resize', onResize);
        return () => { cancelAnimationFrame(raf); window.removeEventListener('resize', onResize); };
    }, []);
    return <canvas ref={canvasRef} style={{ position: 'fixed', inset: 0, zIndex: 0, pointerEvents: 'none' }} />;
}

export default GalaxyBackground;
