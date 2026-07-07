(function () {
    'use strict';

    const header = document.getElementById('header');
    const navToggle = document.getElementById('nav-toggle');
    const navLinks = document.getElementById('nav-links');

    if (header) {
        function onScroll() {
            header.classList.toggle('scrolled', window.scrollY > 50);
        }
        window.addEventListener('scroll', onScroll, { passive: true });
        onScroll();
    }

    if (navToggle && navLinks) {
        navToggle.addEventListener('click', () => {
            const open = navLinks.classList.toggle('open');
            navToggle.classList.toggle('active', open);
            navToggle.setAttribute('aria-expanded', open);
            document.body.style.overflow = open ? 'hidden' : '';
        });

        navLinks.querySelectorAll('a').forEach(link => {
            link.addEventListener('click', () => {
                navLinks.classList.remove('open');
                navToggle.classList.remove('active');
                navToggle.setAttribute('aria-expanded', 'false');
                document.body.style.overflow = '';
            });
        });
    }

    // Scroll reveal
    const revealEls = document.querySelectorAll('.reveal');
    const revealObserver = new IntersectionObserver(
        entries => {
            entries.forEach(entry => {
                if (entry.isIntersecting) {
                    entry.target.classList.add('visible');
                    revealObserver.unobserve(entry.target);
                }
            });
        },
        { threshold: 0.12, rootMargin: '0px 0px -40px 0px' }
    );
    revealEls.forEach(el => revealObserver.observe(el));

    document.querySelectorAll('.industries-grid, .credentials-grid, .approach-steps, .blog-grid').forEach(grid => {
        grid.querySelectorAll('.reveal').forEach((child, i) => {
            child.style.transitionDelay = `${i * 0.08}s`;
        });
    });

    // Stat counters
    document.querySelectorAll('.stat-number[data-target]').forEach(el => {
        const observer = new IntersectionObserver(entries => {
            entries.forEach(entry => {
                if (!entry.isIntersecting) return;
                const target = parseInt(el.dataset.target, 10);
                const start = performance.now();
                function tick(now) {
                    const p = Math.min((now - start) / 1200, 1);
                    el.textContent = Math.round(target * (1 - Math.pow(1 - p, 3)));
                    if (p < 1) requestAnimationFrame(tick);
                }
                requestAnimationFrame(tick);
                observer.unobserve(el);
            });
        }, { threshold: 0.5 });
        observer.observe(el);
    });

    // Smooth anchor scroll
    document.querySelectorAll('a[href^="#"]').forEach(anchor => {
        anchor.addEventListener('click', e => {
            const id = anchor.getAttribute('href');
            if (id === '#') return;
            const target = document.querySelector(id);
            if (!target) return;
            e.preventDefault();
            const offset = parseInt(getComputedStyle(document.documentElement).getPropertyValue('--header-h'), 10) || 56;
            window.scrollTo({ top: target.getBoundingClientRect().top + window.scrollY - offset, behavior: 'smooth' });
        });
    });

    // Hero parallax + cursor glow
    const hero = document.querySelector('[data-parallax-hero]');
    const cursorGlow = document.getElementById('hero-cursor-glow');

    if (hero) {
        hero.addEventListener('mousemove', e => {
            const rect = hero.getBoundingClientRect();
            const x = (e.clientX - rect.left) / rect.width - 0.5;
            const y = (e.clientY - rect.top) / rect.height - 0.5;

            hero.querySelectorAll('[data-parallax-layer]').forEach(layer => {
                const speed = parseFloat(layer.dataset.parallaxLayer) || 0.03;
                layer.style.transform = `translate(${x * speed * 200}px, ${y * speed * 200}px)`;
            });

            if (cursorGlow) {
                cursorGlow.style.opacity = '1';
                cursorGlow.style.left = `${e.clientX - rect.left}px`;
                cursorGlow.style.top = `${e.clientY - rect.top}px`;
            }
        });

        hero.addEventListener('mouseleave', () => {
            if (cursorGlow) cursorGlow.style.opacity = '0';
            hero.querySelectorAll('[data-parallax-layer]').forEach(layer => {
                layer.style.transform = '';
            });
        });
    }

    // Service tab explorer
    const serviceTabs = document.querySelectorAll('.service-tab');
    const servicePanels = document.querySelectorAll('.service-panel');

    serviceTabs.forEach(tab => {
        tab.addEventListener('click', () => {
            const target = tab.dataset.service;
            serviceTabs.forEach(t => {
                t.classList.toggle('active', t === tab);
                t.setAttribute('aria-selected', t === tab);
            });
            servicePanels.forEach(panel => {
                panel.classList.toggle('active', panel.dataset.panel === target);
            });
        });
    });

    // Services page — tabbed service overview
    const svcTabs = document.querySelectorAll('.svc-tab');
    const svcPanels = document.querySelectorAll('.svc-panel');

    function setActiveService(id) {
        svcTabs.forEach(tab => {
            const on = tab.dataset.svc === id;
            tab.classList.toggle('active', on);
            tab.setAttribute('aria-selected', on ? 'true' : 'false');
        });
        svcPanels.forEach(panel => {
            const on = panel.dataset.step === id;
            panel.classList.toggle('active', on);
            panel.hidden = !on;
        });
    }

    svcTabs.forEach(tab => {
        tab.addEventListener('click', () => setActiveService(tab.dataset.svc));
        tab.addEventListener('keydown', e => {
            if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
            e.preventDefault();
            const tabs = Array.from(svcTabs);
            const i = tabs.indexOf(tab);
            const next = e.key === 'ArrowRight'
                ? tabs[(i + 1) % tabs.length]
                : tabs[(i - 1 + tabs.length) % tabs.length];
            next.focus();
            setActiveService(next.dataset.svc);
        });
    });

    // Approach step accordion
    const approachSteps = document.getElementById('approach-steps');
    if (approachSteps) {
        const steps = approachSteps.querySelectorAll('.step');
        function activateStep(step) {
            steps.forEach(s => s.classList.toggle('active', s === step));
        }
        steps.forEach(step => {
            step.addEventListener('click', () => activateStep(step));
            step.addEventListener('keydown', e => {
                if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    activateStep(step);
                }
            });
        });
    }

    // 3D tilt on industry cards
    document.querySelectorAll('.tilt-card').forEach(card => {
        card.addEventListener('mousemove', e => {
            const rect = card.getBoundingClientRect();
            const x = (e.clientX - rect.left) / rect.width - 0.5;
            const y = (e.clientY - rect.top) / rect.height - 0.5;
            card.style.transform = `perspective(800px) rotateX(${-y * 8}deg) rotateY(${x * 8}deg) translateY(-4px)`;
        });
        card.addEventListener('mouseleave', () => {
            card.style.transform = '';
        });
    });

    // Blog category filter
    const blogFilters = document.querySelectorAll('.blog-filter');
    const blogCards = document.querySelectorAll('#blog-grid .blog-card, .blog-grid-full .blog-card');

    blogFilters.forEach(filter => {
        filter.addEventListener('click', () => {
            const cat = filter.dataset.filter;
            blogFilters.forEach(f => f.classList.toggle('active', f === filter));
            blogCards.forEach(card => {
                const show = cat === 'all' || card.dataset.category === cat;
                card.classList.toggle('hidden', !show);
                card.style.animation = show ? 'fadeIn 0.4s ease forwards' : '';
            });
        });
    });

    // RF Coverage Simulator (services lab)
    const canvas = document.getElementById('rf-canvas');
    if (canvas) {
        const ctx = canvas.getContext('2d');
        const apCountEl = document.getElementById('rf-ap-count');
        const cov24El = document.getElementById('rf-cov24');
        const cov5El = document.getElementById('rf-cov5');
        const addBtn = document.getElementById('rf-add-ap');
        const clearBtn = document.getElementById('rf-clear');
        const hintEl = document.getElementById('rf-lab-hint');
        const readoutEl = document.getElementById('rf-lab-readout');
        const readout24 = document.getElementById('rf-readout-24');
        const readout5 = document.getElementById('rf-readout-5');
        const readoutWalls = document.getElementById('rf-readout-walls');
        const tx24Input = document.getElementById('rf-tx24');
        const tx5Input = document.getElementById('rf-tx5');
        const wallMaterialSelect = document.getElementById('rf-wall-material');
        const clientsTargetInput = document.getElementById('rf-clients-target');
        const suggestBtn = document.getElementById('rf-suggest-aps');
        const autoChBtn = document.getElementById('rf-auto-channels');
        const gradeEl = document.getElementById('rf-grade');
        const scoreGradeEl = document.getElementById('rf-score-grade');
        const scorePassEl = document.getElementById('rf-score-pass');
        const scoreCciEl = document.getElementById('rf-score-cci');
        const scoreOverlapEl = document.getElementById('rf-score-overlap');

        const GOOD_DBM = -67;
        const HEAT_FLOOR = -92;
        const NOISE_FLOOR = { '2.4': -92, '5': -95 };
        const CHANNELS_24 = [1, 6, 11];
        const CHANNELS_5 = [36, 40, 44, 48, 149, 153, 157, 161];
        const FREQ = { '2.4': 2437, '5': 5200 };
        const GAIN = { '2.4': 2, '5': 2.5 };
        const ROOM_LAYOUT = [
            { x: 0.08, y: 0.1, w: 0.35, h: 0.35 },
            { x: 0.55, y: 0.1, w: 0.37, h: 0.35 },
            { x: 0.08, y: 0.55, w: 0.84, h: 0.32 }
        ];
        const WALL_MATERIALS = {
            drywall: { label: 'Drywall', loss24: 5, loss5: 7, heavy: false },
            glass: { label: 'Glass', loss24: 3, loss5: 4.5, heavy: false },
            wood: { label: 'Wood', loss24: 4, loss5: 6, heavy: false },
            brick: { label: 'Brick', loss24: 10, loss5: 13, heavy: true },
            concrete: { label: 'Concrete', loss24: 16, loss5: 20, heavy: true },
            metal: { label: 'Metal', loss24: 22, loss5: 26, heavy: true }
        };
        const WALL_COLORS = {
            glass: 'rgba(100, 200, 255, 0.8)',
            drywall: 'rgba(255, 255, 255, 0.38)',
            wood: 'rgba(180, 130, 70, 0.85)',
            brick: 'rgba(210, 110, 65, 0.9)',
            concrete: 'rgba(165, 170, 180, 0.92)',
            metal: 'rgba(210, 220, 235, 0.95)'
        };
        const RF = {
            nlosPerWall: 3.5,
            nlosHeavyBonus: 8,
            nlosMax: 28,
            nlos5GHzExtra: 2.5
        };

        const lab = {
            band: '2.4',
            heatmapMode: 'rssi',
            tool: 'ap',
            wallMaterial: wallMaterialSelect?.value || 'drywall',
            roomWallMaterial: wallMaterialSelect?.value || 'drywall',
            aps: [],
            userWalls: [],
            wallStart: null,
            placingMode: false,
            dragging: null,
            apLoads24: [],
            apLoads5: []
        };

        function clientsPerApTarget() {
            const v = parseInt(clientsTargetInput?.value, 10);
            return Number.isFinite(v) && v > 0 ? v : 25;
        }

        function apChannelKey(band) {
            return band === '5' ? 'ch5' : 'ch24';
        }

        function pickBestChannel(ap, index, band, channels) {
            const key = apChannelKey(band);
            let best = channels[0];
            let bestScore = Infinity;
            channels.forEach(ch => {
                let conflicts = 0;
                lab.aps.forEach((other, j) => {
                    if (j >= index) return;
                    if (other[key] !== ch) return;
                    const d = Math.hypot(ap.x - other.x, ap.y - other.y) / pxPerMeter();
                    if (d < 25) conflicts++;
                });
                if (conflicts < bestScore) {
                    bestScore = conflicts;
                    best = ch;
                }
            });
            return best;
        }

        function autoAssignChannels() {
            lab.aps.forEach((ap, i) => {
                ap.ch24 = pickBestChannel(ap, i, '2.4', CHANNELS_24);
                ap.ch5 = pickBestChannel(ap, i, '5', CHANNELS_5);
            });
        }

        function ensureApChannels() {
            lab.aps.forEach((ap, i) => {
                if (ap.ch24 == null) ap.ch24 = CHANNELS_24[i % CHANNELS_24.length];
                if (ap.ch5 == null) ap.ch5 = CHANNELS_5[i % CHANNELS_5.length];
            });
        }

        function createAp(x, y) {
            const ap = { x, y, ch24: null, ch5: null };
            const idx = lab.aps.length;
            ap.ch24 = pickBestChannel(ap, idx, '2.4', CHANNELS_24);
            ap.ch5 = pickBestChannel(ap, idx, '5', CHANNELS_5);
            return ap;
        }

        function findServingAp(x, y, band) {
            let bestIdx = -1;
            let bestRssi = HEAT_FLOOR;
            lab.aps.forEach((ap, i) => {
                const r = rssiDbm(x, y, ap, band);
                if (r > bestRssi) {
                    bestRssi = r;
                    bestIdx = i;
                }
            });
            return bestIdx >= 0 ? { index: bestIdx, ap: lab.aps[bestIdx], rssi: bestRssi } : null;
        }

        function coChannelInterference(x, y, band) {
            const serving = findServingAp(x, y, band);
            if (!serving) return NOISE_FLOOR[band];
            const chKey = apChannelKey(band);
            const servingCh = serving.ap[chKey];
            let iLinear = 0;
            lab.aps.forEach((ap, i) => {
                if (i === serving.index) return;
                if (ap[chKey] !== servingCh) return;
                const r = rssiDbm(x, y, ap, band);
                if (r > HEAT_FLOOR + 8) iLinear += Math.pow(10, r / 10);
            });
            if (iLinear <= 0) return NOISE_FLOOR[band];
            return 10 * Math.log10(iLinear);
        }

        function sinrAt(x, y, band) {
            const serving = findServingAp(x, y, band);
            if (!serving) return 0;
            const signal = Math.pow(10, serving.rssi / 10);
            const interf = Math.pow(10, coChannelInterference(x, y, band) / 10);
            const noise = Math.pow(10, NOISE_FLOOR[band] / 10);
            return 10 * Math.log10(signal / (interf + noise));
        }

        function computeApLoads(band) {
            const loads = lab.aps.map(() => 0);
            if (!lab.aps.length) return loads;
            const step = 12;
            let total = 0;
            for (let x = step / 2; x < canvas.width; x += step) {
                for (let y = step / 2; y < canvas.height; y += step) {
                    total++;
                    const s = findServingAp(x, y, band);
                    if (s) loads[s.index]++;
                }
            }
            const target = clientsPerApTarget();
            return loads.map(count => Math.round((count / Math.max(1, total)) * lab.aps.length * target));
        }

        function capacityHeadroom(x, y, band) {
            const loads = band === '5' ? lab.apLoads5 : lab.apLoads24;
            const serving = findServingAp(x, y, band);
            if (!serving) return 0;
            const load = loads[serving.index] || 0;
            const target = clientsPerApTarget();
            return Math.max(0, Math.min(100, ((target - load) / target) * 100));
        }

        function heatValueAt(x, y, band) {
            switch (lab.heatmapMode) {
                case 'snr': return sinrAt(x, y, band);
                case 'cci': return coChannelInterference(x, y, band);
                case 'capacity': return capacityHeadroom(x, y, band);
                default: return strengthAt(x, y, band);
            }
        }

        function metricFloor(mode) {
            if (mode === 'snr') return 0;
            if (mode === 'capacity') return 0;
            if (mode === 'cci') return NOISE_FLOOR['2.4'];
            return HEAT_FLOOR;
        }

        function metricToColor(val, mode, band, alpha) {
            if (mode === 'snr') {
                const t = Math.min(1, Math.max(0, (val - 5) / 35));
                const r = Math.round(220 - 180 * t);
                const g = Math.round(40 + 180 * t);
                const b = Math.round(60 + 40 * t);
                return `rgba(${r},${g},${b},${alpha})`;
            }
            if (mode === 'cci') {
                const t = Math.min(1, Math.max(0, (val + 85) / 35));
                const r = Math.round(40 + 200 * t);
                const g = Math.round(180 - 120 * t);
                const b = Math.round(220 - 180 * t);
                return `rgba(${r},${g},${b},${alpha})`;
            }
            if (mode === 'capacity') {
                const t = Math.min(1, Math.max(0, val / 100));
                const r = Math.round(220 - 180 * t);
                const g = Math.round(80 + 120 * t);
                return `rgba(${r},${g},60,${alpha})`;
            }
            return dbmToColor(val, band, alpha);
        }

        function countCoChannelConflicts() {
            let conflicts = 0;
            for (let i = 0; i < lab.aps.length; i++) {
                for (let j = i + 1; j < lab.aps.length; j++) {
                    const d = Math.hypot(lab.aps[i].x - lab.aps[j].x, lab.aps[i].y - lab.aps[j].y) / pxPerMeter();
                    if (d > 25) continue;
                    if (lab.aps[i].ch24 === lab.aps[j].ch24) conflicts++;
                    if (lab.aps[i].ch5 === lab.aps[j].ch5) conflicts++;
                }
            }
            return conflicts;
        }

        function overlapPercent() {
            if (lab.aps.length < 2) return 0;
            const step = 12;
            let overlap = 0;
            let total = 0;
            for (let x = step / 2; x < canvas.width; x += step) {
                for (let y = step / 2; y < canvas.height; y += step) {
                    total++;
                    let strong = 0;
                    lab.aps.forEach(ap => {
                        if (rssiDbm(x, y, ap, '2.4') >= GOOD_DBM) strong++;
                    });
                    if (strong > 1) overlap++;
                }
            }
            return Math.round((overlap / Math.max(1, total)) * 100);
        }

        function designGrade(score) {
            if (score >= 90) return 'A';
            if (score >= 80) return 'B';
            if (score >= 70) return 'C';
            if (score >= 60) return 'D';
            return 'F';
        }

        function updateDesignScore() {
            if (!lab.aps.length) {
                if (gradeEl) gradeEl.textContent = '—';
                if (scoreGradeEl) scoreGradeEl.textContent = '—';
                if (scorePassEl) scorePassEl.textContent = '—';
                if (scoreCciEl) scoreCciEl.textContent = '—';
                if (scoreOverlapEl) scoreOverlapEl.textContent = '—';
                return;
            }
            ensureApChannels();
            const cov24 = bandCoverage('2.4');
            const cov5 = bandCoverage('5');
            const cci = countCoChannelConflicts();
            const overlap = overlapPercent();
            let score = (cov24 + cov5) / 2;
            score -= cci * 4;
            score -= Math.max(0, overlap - 25) * 0.4;
            score = Math.max(0, Math.min(100, Math.round(score)));
            const grade = designGrade(score);
            const pass24 = cov24 >= 90;
            const pass5 = cov5 >= 85;
            const passText = (pass24 && pass5) ? 'Pass' : (pass24 || pass5 ? 'Partial' : 'Fail');
            const passClass = (pass24 && pass5) ? 'pass' : (pass24 || pass5 ? 'warn' : 'fail');

            if (gradeEl) gradeEl.textContent = grade;
            if (scoreGradeEl) scoreGradeEl.textContent = grade + ' · ' + score;
            if (scorePassEl) {
                scorePassEl.textContent = passText + ' (' + cov24 + '% / ' + cov5 + '%)';
                scorePassEl.className = passClass;
            }
            if (scoreCciEl) {
                scoreCciEl.textContent = String(cci);
                scoreCciEl.className = cci === 0 ? 'pass' : (cci <= 2 ? 'warn' : 'fail');
            }
            if (scoreOverlapEl) {
                scoreOverlapEl.textContent = overlap + '%';
                scoreOverlapEl.className = overlap <= 25 ? 'pass' : (overlap <= 40 ? 'warn' : 'fail');
            }
        }

        function suggestAps() {
            lab.aps.length = 0;
            ROOM_LAYOUT.forEach(r => {
                lab.aps.push(createAp((r.x + r.w / 2) * canvas.width, (r.y + r.h / 2) * canvas.height));
            });
            autoAssignChannels();
            setTool('ap');
            draw();
        }

        function pxPerMeter() {
            return canvas.width / 14;
        }

        function fsplDb(dM, freq) {
            const d = Math.max(0.05, dM);
            return 20 * Math.log10(d) + 20 * Math.log10(freq) - 27.55;
        }

        function pathLoss(dM, band) {
            const pl0 = fsplDb(1, FREQ[band]);
            return pl0 + 10 * 3.4 * Math.log10(Math.max(dM, 1));
        }

        function lineIntersect(x1, y1, x2, y2, x3, y3, x4, y4) {
            const den = (x1 - x2) * (y3 - y4) - (y1 - y2) * (x3 - x4);
            if (Math.abs(den) < 1e-9) return false;
            const t = ((x1 - x3) * (y3 - y4) - (y1 - y3) * (x3 - x4)) / den;
            const u = -((x1 - x2) * (y1 - y3) - (y1 - y2) * (x1 - x3)) / den;
            return t >= 0 && t <= 1 && u >= 0 && u <= 1;
        }

        function segmentKey(w) {
            const a = `${Math.round(w.x1 * 10)},${Math.round(w.y1 * 10)}`;
            const b = `${Math.round(w.x2 * 10)},${Math.round(w.y2 * 10)}`;
            return a < b ? `${a}|${b}` : `${b}|${a}`;
        }

        function allWalls() {
            const w = canvas.width;
            const h = canvas.height;
            const walls = [];
            const roomMat = lab.roomWallMaterial;
            ROOM_LAYOUT.forEach(r => {
                const x = r.x * w;
                const y = r.y * h;
                const x2 = x + r.w * w;
                const y2 = y + r.h * h;
                walls.push(
                    { x1: x, y1: y, x2: x2, y2: y, material: roomMat },
                    { x1: x2, y1: y, x2: x2, y2: y2, material: roomMat },
                    { x1: x2, y1: y2, x2: x, y2: y2, material: roomMat },
                    { x1: x, y1: y2, x2: x, y2: y, material: roomMat }
                );
            });
            lab.userWalls.forEach(uw => {
                walls.push({
                    x1: uw.nx1 * w,
                    y1: uw.ny1 * h,
                    x2: uw.nx2 * w,
                    y2: uw.ny2 * h,
                    material: uw.material || lab.wallMaterial
                });
            });
            return walls;
        }

        function wallsAlongPath(x1, y1, x2, y2) {
            const seen = new Set();
            const crossed = [];
            allWalls().forEach(w => {
                if (!lineIntersect(x1, y1, x2, y2, w.x1, w.y1, w.x2, w.y2)) return;
                const key = segmentKey(w);
                if (seen.has(key)) return;
                seen.add(key);
                crossed.push(w);
            });
            return crossed;
        }

        function wallAttenuation(x1, y1, x2, y2, band) {
            const crossed = wallsAlongPath(x1, y1, x2, y2);
            if (!crossed.length) {
                return { total: 0, count: 0, material: 0, nlos: 0, crossed: [] };
            }

            let materialLossTotal = 0;
            let heavyCount = 0;
            crossed.forEach(w => {
                const mat = WALL_MATERIALS[w.material] || WALL_MATERIALS.drywall;
                materialLossTotal += band === '5' ? mat.loss5 : mat.loss24;
                if (mat.heavy) heavyCount++;
            });

            let nlos = crossed.length * RF.nlosPerWall + heavyCount * RF.nlosHeavyBonus;
            nlos = Math.min(nlos, RF.nlosMax);
            if (band === '5' && crossed.length) nlos += RF.nlos5GHzExtra;

            return {
                total: materialLossTotal + nlos,
                count: crossed.length,
                material: materialLossTotal,
                nlos,
                crossed
            };
        }

        function formatWallBreakdown(x1, y1, x2, y2, band) {
            const att = wallAttenuation(x1, y1, x2, y2, band);
            if (!att.count) return 'No walls in path';
            const counts = {};
            att.crossed.forEach(w => {
                const id = w.material || 'drywall';
                counts[id] = (counts[id] || 0) + 1;
            });
            const parts = Object.entries(counts).map(([id, n]) => {
                const mat = WALL_MATERIALS[id] || WALL_MATERIALS.drywall;
                const db = band === '5' ? mat.loss5 : mat.loss24;
                return `${n}× ${mat.label} (−${db} dB ea)`;
            });
            return `${att.count} wall${att.count > 1 ? 's' : ''}: ${parts.join(', ')} · total −${Math.round(att.total)} dB`;
        }

        function txPower(band) {
            const el = band === '5' ? tx5Input : tx24Input;
            const v = parseFloat(el?.value);
            return Number.isFinite(v) ? v : (band === '5' ? 11 : 14);
        }

        function rssiDbm(x, y, ap, band) {
            const ppm = pxPerMeter();
            const distM = Math.max(0.1, Math.hypot(x - ap.x, y - ap.y) / ppm);
            const eirp = txPower(band) + GAIN[band];
            const walls = wallAttenuation(ap.x, ap.y, x, y, band);
            return eirp - pathLoss(distM, band) - walls.total - 5;
        }

        function strengthAt(x, y, band) {
            if (!lab.aps.length) return HEAT_FLOOR;
            let best = HEAT_FLOOR;
            lab.aps.forEach(ap => { best = Math.max(best, rssiDbm(x, y, ap, band)); });
            return best;
        }

        function dbmToColor(dbm, band, alpha) {
            const t = Math.min(1, Math.max(0, (dbm + 90) / 55));
            if (lab.band === 'both' && band === '5') {
                const r = Math.round(60 + 80 * t);
                const g = Math.round(80 + 100 * t);
                return `rgba(${r},${g},255,${alpha * 0.85})`;
            }
            const stops = [
                [20, 40, 120], [0, 180, 220], [200, 230, 40],
                [255, 210, 30], [255, 80, 30], [220, 30, 60]
            ];
            const i = Math.min(stops.length - 1, Math.floor(t * (stops.length - 1)));
            const j = Math.min(stops.length - 1, i + 1);
            const p = (t * (stops.length - 1)) - i;
            const r = Math.round(stops[i][0] + (stops[j][0] - stops[i][0]) * p);
            const g = Math.round(stops[i][1] + (stops[j][1] - stops[i][1]) * p);
            const b = Math.round(stops[i][2] + (stops[j][2] - stops[i][2]) * p);
            return `rgba(${r},${g},${b},${alpha})`;
        }

        function bandCoverage(band) {
            if (!lab.aps.length) return 0;
            const step = 8;
            let good = 0;
            let total = 0;
            for (let x = step / 2; x < canvas.width; x += step) {
                for (let y = step / 2; y < canvas.height; y += step) {
                    if (strengthAt(x, y, band) >= GOOD_DBM) good++;
                    total++;
                }
            }
            return Math.round((good / total) * 100);
        }

        function setTool(tool) {
            lab.tool = tool;
            lab.wallStart = null;
            lab.placingMode = tool === 'ap';
            if (addBtn) addBtn.classList.toggle('active', lab.placingMode);
            document.querySelectorAll('[data-rf-tool]').forEach(btn => {
                btn.classList.toggle('active', btn.dataset.rfTool === tool);
            });
            const hints = {
                ap: 'Click to place APs. Drag to move. Change wall material to see glass vs brick vs concrete loss.',
                wall: 'Click start, then end point. Custom walls keep the material selected when drawn.',
                erase: 'Click a custom wall to remove it.'
            };
            if (hintEl) hintEl.textContent = hints[tool] || '';
            canvas.style.cursor = tool === 'erase' ? 'not-allowed' : 'crosshair';
        }

        function draw() {
            const w = canvas.width;
            const h = canvas.height;

            ctx.fillStyle = '#0a0a0a';
            ctx.fillRect(0, 0, w, h);

            ctx.strokeStyle = 'rgba(255,255,255,0.04)';
            ctx.lineWidth = 1;
            for (let x = 0; x < w; x += 40) {
                ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, h); ctx.stroke();
            }
            for (let y = 0; y < h; y += 40) {
                ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke();
            }

            if (lab.aps.length) {
                ensureApChannels();
                lab.apLoads24 = computeApLoads('2.4');
                lab.apLoads5 = computeApLoads('5');
                const step = 5;
                const mode = lab.heatmapMode;
                const floor = metricFloor(mode);
                for (let x = 0; x < w; x += step) {
                    for (let y = 0; y < h; y += step) {
                        if (lab.band === 'both' && mode === 'rssi') {
                            const d24 = strengthAt(x, y, '2.4');
                            const d5 = strengthAt(x, y, '5');
                            if (d24 > HEAT_FLOOR + 2) {
                                ctx.fillStyle = dbmToColor(d24, '2.4', 0.38);
                                ctx.fillRect(x, y, step, step);
                            }
                            if (d5 > HEAT_FLOOR + 2) {
                                ctx.fillStyle = dbmToColor(d5, '5', 0.32);
                                ctx.fillRect(x, y, step, step);
                            }
                        } else {
                            const band = lab.band === '5' ? '5' : '2.4';
                            const val = heatValueAt(x, y, band);
                            const threshold = mode === 'rssi' ? HEAT_FLOOR + 2 : floor + (mode === 'snr' ? 2 : 0);
                            if (val > threshold || (mode === 'capacity' && val > 0)) {
                                ctx.fillStyle = metricToColor(val, mode, band, mode === 'rssi' ? 0.48 : 0.5);
                                ctx.fillRect(x, y, step, step);
                            }
                        }
                    }
                }
            }

            ROOM_LAYOUT.forEach(r => {
                ctx.fillStyle = 'rgba(255,255,255,0.02)';
                ctx.fillRect(r.x * w, r.y * h, r.w * w, r.h * h);
            });

            allWalls().forEach(wl => {
                const isUser = lab.userWalls.some(uw => {
                    const tol = 2;
                    return Math.abs(uw.nx1 * canvas.width - wl.x1) < tol;
                });
                const matId = wl.material || 'drywall';
                ctx.strokeStyle = isUser ? 'rgba(0,212,170,0.85)' : (WALL_COLORS[matId] || WALL_COLORS.drywall);
                ctx.lineWidth = (WALL_MATERIALS[matId]?.heavy ? 4 : 2) + (isUser ? 1 : 0);
                ctx.lineCap = 'round';
                ctx.beginPath();
                ctx.moveTo(wl.x1, wl.y1);
                ctx.lineTo(wl.x2, wl.y2);
                ctx.stroke();
            });

            if (lab.wallStart && lab.tool === 'wall') {
                ctx.strokeStyle = 'rgba(0,212,170,0.6)';
                ctx.setLineDash([6, 4]);
                ctx.lineWidth = 2;
                ctx.beginPath();
                ctx.moveTo(lab.wallStart.x, lab.wallStart.y);
                ctx.lineTo(lab.wallStart.px ?? lab.wallStart.x, lab.wallStart.py ?? lab.wallStart.y);
                ctx.stroke();
                ctx.setLineDash([]);
            }

            lab.aps.forEach((ap, i) => {
                ctx.beginPath();
                ctx.arc(ap.x, ap.y, 10, 0, Math.PI * 2);
                ctx.fillStyle = lab.dragging === i ? '#fff' : '#e8763a';
                ctx.fill();
                ctx.strokeStyle = 'rgba(255,255,255,0.5)';
                ctx.lineWidth = 2;
                ctx.stroke();
                ctx.fillStyle = '#000';
                ctx.font = 'bold 9px Inter, sans-serif';
                ctx.textAlign = 'center';
                ctx.textBaseline = 'middle';
                ctx.fillText(String(i + 1), ap.x, ap.y);
                if (ap.ch24 != null && ap.ch5 != null) {
                    ctx.fillStyle = 'rgba(255,255,255,0.7)';
                    ctx.font = '7px Inter, sans-serif';
                    ctx.fillText(ap.ch24 + '/' + ap.ch5, ap.x, ap.y + 16);
                }
            });

            if (apCountEl) apCountEl.textContent = lab.aps.length;
            if (cov24El) cov24El.textContent = lab.aps.length ? bandCoverage('2.4') + '%' : '—';
            if (cov5El) cov5El.textContent = lab.aps.length ? bandCoverage('5') + '%' : '—';
            updateDesignScore();
        }

        function canvasPos(e) {
            const rect = canvas.getBoundingClientRect();
            const scaleX = canvas.width / rect.width;
            const scaleY = canvas.height / rect.height;
            return {
                x: (e.clientX - rect.left) * scaleX,
                y: (e.clientY - rect.top) * scaleY,
                clientX: e.clientX,
                clientY: e.clientY
            };
        }

        function hitUserWall(pos) {
            const tol = 10;
            return lab.userWalls.findIndex(uw => {
                const w = canvas.width;
                const h = canvas.height;
                const x1 = uw.nx1 * w;
                const y1 = uw.ny1 * h;
                const x2 = uw.nx2 * w;
                const y2 = uw.ny2 * h;
                const mx = (x1 + x2) / 2;
                const my = (y1 + y2) / 2;
                return Math.hypot(mx - pos.x, my - pos.y) < tol + 20;
            });
        }

        function resizeCanvas() {
            const wrap = canvas.parentElement;
            const cw = Math.min(wrap.clientWidth, 640);
            const ratio = 400 / 640;
            const oldW = canvas.width || cw;
            const scale = cw / oldW;
            if (canvas.width && scale !== 1) {
                lab.aps.forEach(ap => { ap.x *= scale; ap.y *= scale; });
            }
            canvas.width = cw;
            canvas.height = cw * ratio;
            canvas.style.width = cw + 'px';
            canvas.style.height = cw * ratio + 'px';
            draw();
        }

        canvas.addEventListener('mousemove', e => {
            const pos = canvasPos(e);

            if (lab.aps.length && readoutEl) {
                const d24 = Math.round(strengthAt(pos.x, pos.y, '2.4'));
                const d5 = Math.round(strengthAt(pos.x, pos.y, '5'));
                readout24.textContent = '2.4 GHz: ' + d24 + ' dBm';
                readout5.textContent = '5 GHz: ' + d5 + ' dBm';
                const showBand = lab.band === '5' ? '5' : '2.4';
                let refAp = lab.aps[0];
                let bestRssi = HEAT_FLOOR;
                lab.aps.forEach(ap => {
                    const r = rssiDbm(pos.x, pos.y, ap, showBand);
                    if (r > bestRssi) {
                        bestRssi = r;
                        refAp = ap;
                    }
                });
                if (readoutWalls && refAp) {
                    readoutWalls.textContent = formatWallBreakdown(refAp.x, refAp.y, pos.x, pos.y, showBand);
                }
                if (lab.heatmapMode === 'snr' && readout24) {
                    readout24.textContent = 'SNR 2.4: ' + Math.round(sinrAt(pos.x, pos.y, '2.4')) + ' dB';
                    readout5.textContent = 'SNR 5: ' + Math.round(sinrAt(pos.x, pos.y, '5')) + ' dB';
                } else if (lab.heatmapMode === 'capacity' && readoutWalls) {
                    readoutWalls.textContent = 'Capacity headroom ' + Math.round(capacityHeadroom(pos.x, pos.y, showBand)) + '%';
                }
                readoutEl.hidden = false;
                const wrap = canvas.parentElement;
                const wr = wrap.getBoundingClientRect();
                readoutEl.style.left = (pos.clientX - wr.left + 12) + 'px';
                readoutEl.style.top = (pos.clientY - wr.top + 12) + 'px';
            } else if (readoutEl) {
                readoutEl.hidden = true;
            }

            if (lab.dragging !== null && lab.dragging >= 0) {
                lab.aps[lab.dragging].x = Math.max(10, Math.min(canvas.width - 10, pos.x));
                lab.aps[lab.dragging].y = Math.max(10, Math.min(canvas.height - 10, pos.y));
                draw();
            }

            if (lab.wallStart && lab.tool === 'wall') {
                lab.wallStart.px = pos.x;
                lab.wallStart.py = pos.y;
                draw();
            }
        });

        canvas.addEventListener('mouseleave', () => {
            if (readoutEl) readoutEl.hidden = true;
            lab.dragging = null;
        });

        canvas.addEventListener('mousedown', e => {
            const pos = canvasPos(e);

            if (lab.tool === 'ap') {
                const hit = lab.aps.findIndex(ap => Math.hypot(ap.x - pos.x, ap.y - pos.y) < 16);
                if (hit >= 0) {
                    lab.dragging = hit;
                } else if (lab.placingMode || lab.aps.length === 0) {
                    lab.aps.push(createAp(pos.x, pos.y));
                    lab.placingMode = false;
                    if (addBtn) addBtn.classList.remove('active');
                    draw();
                }
            } else if (lab.tool === 'wall') {
                if (!lab.wallStart) {
                    lab.wallStart = { x: pos.x, y: pos.y };
                } else {
                    const w = canvas.width;
                    const h = canvas.height;
                    lab.userWalls.push({
                        nx1: lab.wallStart.x / w,
                        ny1: lab.wallStart.y / h,
                        nx2: pos.x / w,
                        ny2: pos.y / h,
                        material: lab.wallMaterial
                    });
                    lab.wallStart = null;
                    draw();
                }
            } else if (lab.tool === 'erase') {
                const hit = hitUserWall(pos);
                if (hit >= 0) {
                    lab.userWalls.splice(hit, 1);
                    draw();
                }
            }
        });

        window.addEventListener('mouseup', () => { lab.dragging = null; });

        document.querySelectorAll('[data-rf-band]').forEach(btn => {
            btn.addEventListener('click', () => {
                lab.band = btn.dataset.rfBand;
                document.querySelectorAll('[data-rf-band]').forEach(b => b.classList.toggle('active', b === btn));
                draw();
            });
        });

        document.querySelectorAll('[data-rf-heat]').forEach(btn => {
            btn.addEventListener('click', () => {
                lab.heatmapMode = btn.dataset.rfHeat;
                document.querySelectorAll('[data-rf-heat]').forEach(b => b.classList.toggle('active', b === btn));
                if (lab.heatmapMode !== 'rssi' && lab.band === 'both') {
                    lab.band = '2.4';
                    document.querySelectorAll('[data-rf-band]').forEach(b => {
                        b.classList.toggle('active', b.dataset.rfBand === '2.4');
                    });
                }
                draw();
            });
        });

        document.querySelectorAll('[data-rf-tool]').forEach(btn => {
            btn.addEventListener('click', () => setTool(btn.dataset.rfTool));
        });

        wallMaterialSelect?.addEventListener('change', () => {
            lab.wallMaterial = wallMaterialSelect.value;
            lab.roomWallMaterial = wallMaterialSelect.value;
            draw();
        });

        tx24Input?.addEventListener('input', draw);
        tx5Input?.addEventListener('input', draw);
        clientsTargetInput?.addEventListener('input', draw);

        suggestBtn?.addEventListener('click', suggestAps);
        autoChBtn?.addEventListener('click', () => {
            autoAssignChannels();
            draw();
        });

        if (addBtn) {
            addBtn.addEventListener('click', () => {
                setTool('ap');
                lab.placingMode = true;
                addBtn.classList.add('active');
            });
        }

        if (clearBtn) {
            clearBtn.addEventListener('click', () => {
                lab.aps.length = 0;
                lab.userWalls.length = 0;
                lab.wallStart = null;
                setTool('ap');
                draw();
            });
        }

        window.addEventListener('resize', resizeCanvas);
        resizeCanvas();
        setTool('ap');

        setTimeout(() => {
            lab.aps.push(createAp(canvas.width * 0.5, canvas.height * 0.45));
            draw();
        }, 300);
    }

    // Consultation form wizard
    const consultationForm = document.getElementById('consultation-form');
    if (consultationForm) {
        const params = new URLSearchParams(window.location.search);
        const formShell = document.getElementById('consultation-form-shell');
        const successEl = document.getElementById('consultation-success');
        const heading = document.getElementById('consultation-heading');
        const inquiryType = document.getElementById('inquiry-type');

        if (params.get('sent') === '1') {
            formShell.hidden = true;
            successEl.hidden = false;
        }

        const intent = params.get('intent');
        if (intent === 'project' && heading) {
            heading.textContent = "Let's scope your project.";
            if (inquiryType) inquiryType.value = 'project';
        } else if (intent === 'consultation' && heading) {
            heading.textContent = 'Schedule a consultation.';
            if (inquiryType) inquiryType.value = 'consultation';
        }

        let currentStep = 1;
        const totalSteps = 3;
        const steps = consultationForm.querySelectorAll('.consultation-step');
        const indicators = document.querySelectorAll('[data-step-indicator]');

        function showError(msg) {
            let banner = consultationForm.querySelector('.form-error-banner');
            if (!banner) {
                banner = document.createElement('p');
                banner.className = 'form-error-banner';
                banner.setAttribute('role', 'alert');
                consultationForm.insertBefore(banner, consultationForm.firstElementChild.nextSibling);
            }
            banner.textContent = msg;
            banner.hidden = false;
        }

        function clearError() {
            const banner = consultationForm.querySelector('.form-error-banner');
            if (banner) banner.hidden = true;
            consultationForm.querySelectorAll('.invalid').forEach(el => el.classList.remove('invalid'));
        }

        function validateStep(step) {
            clearError();
            const fieldset = consultationForm.querySelector(`.consultation-step[data-step="${step}"]`);
            if (!fieldset) return true;

            const radioGroups = new Set();
            fieldset.querySelectorAll('input[type="radio"][required]').forEach(r => radioGroups.add(r.name));
            for (const name of radioGroups) {
                const group = fieldset.querySelectorAll(`input[name="${CSS.escape(name)}"]`);
                if (!Array.from(group).some(r => r.checked)) {
                    showError('Please complete all required fields before continuing.');
                    return false;
                }
            }

            for (const field of fieldset.querySelectorAll('[required]:not([type="radio"])')) {
                if (!field.value.trim()) {
                    field.classList.add('invalid');
                    field.focus();
                    showError('Please fill in all required fields.');
                    return false;
                }
            }
            return true;
        }

        function goToStep(step) {
            currentStep = step;
            steps.forEach(s => s.classList.toggle('active', parseInt(s.dataset.step, 10) === step));
            indicators.forEach(ind => {
                const n = parseInt(ind.dataset.stepIndicator, 10);
                ind.classList.toggle('active', n === step);
                ind.classList.toggle('done', n < step);
            });
            clearError();
            window.scrollTo({ top: 0, behavior: 'smooth' });
        }

        consultationForm.querySelectorAll('.consultation-next').forEach(btn => {
            btn.addEventListener('click', () => {
                if (!validateStep(currentStep)) return;
                if (currentStep < totalSteps) goToStep(currentStep + 1);
            });
        });

        consultationForm.querySelectorAll('.consultation-back').forEach(btn => {
            btn.addEventListener('click', () => {
                if (currentStep > 1) goToStep(currentStep - 1);
            });
        });

        consultationForm.addEventListener('submit', e => {
            for (let s = 1; s <= totalSteps; s++) {
                if (!validateStep(s)) {
                    e.preventDefault();
                    goToStep(s);
                    return;
                }
            }

            const painPoints = consultationForm.querySelectorAll('input[name="pain_points"]:checked');
            if (painPoints.length === 0) {
                e.preventDefault();
                goToStep(3);
                showError('Select at least one issue that describes your situation.');
                return;
            }

            let nextInput = consultationForm.querySelector('input[name="_next"]');
            if (!nextInput) {
                nextInput = document.createElement('input');
                nextInput.type = 'hidden';
                nextInput.name = '_next';
                consultationForm.appendChild(nextInput);
            }
            nextInput.value = new URL('consultation.html?sent=1', window.location.href).href;
        });
    }
})();
