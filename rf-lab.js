(function () {
    'use strict';

    const canvas = document.getElementById('rf-canvas');
    if (!canvas) return;

    const ctx = canvas.getContext('2d');
    const apCountEl = document.getElementById('rf-ap-count');
    const cov24El = document.getElementById('rf-cov24');
    const cov5El = document.getElementById('rf-cov5');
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
    const scorePassEl = document.getElementById('rf-score-pass');
    const scoreCciEl = document.getElementById('rf-score-cci');
    const scoreOverlapEl = document.getElementById('rf-score-overlap');

    const EMPTY = '—';
    const MAX_WIDTH = 760;
    const MAX_APS = 12;
    // Width of the sample home in metres. Large enough that one AP leaves weak
    // rooms, so there is something to fix by moving it or adding a second.
    const HOME_WIDTH_M = 22;
    const ASPECT = 400 / 640;
    const GOOD_DBM = -67;
    const HEAT_FLOOR = -92;
    const NOISE_FLOOR = { '2.4': -92, '5': -95 };
    const CHANNELS_24 = [1, 6, 11];
    const CHANNELS_5 = [36, 40, 44, 48, 149, 153, 157, 161];
    const FREQ = { '2.4': 2437, '5': 5200 };
    const GAIN = { '2.4': 2, '5': 2.5 };
    // Sample home, in fractions of the canvas. The canvas is 14 m wide, so the
    // shell is roughly 12.3 m x 7.4 m (about 90 square metres).
    const PLAN = {
        shell: { x: 0.06, y: 0.08, w: 0.88, h: 0.84 },
        // Interior walls as [x1, y1, x2, y2]; gaps between segments are doorways.
        walls: [
            [0.44, 0.08, 0.44, 0.30], [0.44, 0.40, 0.44, 0.44],
            [0.70, 0.08, 0.70, 0.44],
            [0.44, 0.44, 0.54, 0.44], [0.61, 0.44, 0.76, 0.44], [0.83, 0.44, 0.94, 0.44],
            [0.06, 0.56, 0.30, 0.56], [0.37, 0.56, 0.47, 0.56],
            [0.54, 0.56, 0.68, 0.56], [0.75, 0.56, 0.94, 0.56],
            [0.40, 0.56, 0.40, 0.92],
            [0.60, 0.56, 0.60, 0.92]
        ],
        // Door leaves: hinge point, the far side of the doorway, and swing side.
        doors: [
            { x: 0.44, y: 0.30, to: 0.40, axis: 'v', swing: 1 },
            { x: 0.54, y: 0.44, to: 0.61, axis: 'h', swing: -1 },
            { x: 0.76, y: 0.44, to: 0.83, axis: 'h', swing: -1 },
            { x: 0.30, y: 0.56, to: 0.37, axis: 'h', swing: 1 },
            { x: 0.47, y: 0.56, to: 0.54, axis: 'h', swing: 1 },
            { x: 0.68, y: 0.56, to: 0.75, axis: 'h', swing: 1 }
        ],
        rooms: [
            { name: 'Living room', x: 0.27, y: 0.30 },
            { name: 'Kitchen', x: 0.57, y: 0.28 },
            { name: 'Office', x: 0.82, y: 0.28 },
            { name: 'Hall', x: 0.69, y: 0.50 },
            { name: 'Bedroom', x: 0.29, y: 0.80 },
            { name: 'Bath', x: 0.50, y: 0.70 },
            { name: 'Bedroom 2', x: 0.72, y: 0.80 }
        ],
        // Furniture outlines as [x, y, w, h]. Drawn for orientation only.
        furniture: [
            [0.08, 0.14, 0.05, 0.24],
            [0.46, 0.10, 0.22, 0.05],
            [0.78, 0.10, 0.14, 0.05],
            [0.08, 0.62, 0.14, 0.22],
            [0.42, 0.81, 0.16, 0.09],
            [0.80, 0.62, 0.12, 0.22]
        ],
        suggested: [{ x: 0.30, y: 0.50 }, { x: 0.72, y: 0.50 }],
        start: { x: 0.14, y: 0.48 }
    };
    const WALL_MATERIALS = {
        drywall: { label: 'Drywall', loss24: 5, loss5: 7, heavy: false },
        glass: { label: 'Glass', loss24: 3, loss5: 4.5, heavy: false },
        wood: { label: 'Wood', loss24: 4, loss5: 6, heavy: false },
        brick: { label: 'Brick', loss24: 10, loss5: 13, heavy: true },
        concrete: { label: 'Concrete', loss24: 16, loss5: 20, heavy: true },
        metal: { label: 'Metal', loss24: 22, loss5: 26, heavy: true }
    };
    const COLORS = {
        floor: '#fbf9f4',
        room: '#ffffff',
        furniture: 'rgba(27, 26, 23, 0.16)',
        ink: '#1b1a17',
        paper: '#fbf9f4',
        accent: '#0f5c55'
    };
    const WALL_COLORS = {
        glass: '#5aa7c7',
        drywall: 'rgba(27, 26, 23, 0.5)',
        wood: '#9a6b3a',
        brick: '#b5562f',
        concrete: '#6f716f',
        metal: '#3a4048'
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
        dragging: null,
        apLoads24: [],
        apLoads5: []
    };

    function shellRect() {
        const s = PLAN.shell;
        return {
            x: s.x * canvas.width,
            y: s.y * canvas.height,
            w: s.w * canvas.width,
            h: s.h * canvas.height
        };
    }

    function inside(x, y, pad) {
        const r = shellRect();
        const p = pad || 0;
        return x >= r.x + p && x <= r.x + r.w - p && y >= r.y + p && y <= r.y + r.h - p;
    }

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
                if (!inside(x, y)) continue;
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
                if (!inside(x, y)) continue;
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

    function updateDesignScore(cov24, cov5) {
        if (!lab.aps.length) {
            if (gradeEl) gradeEl.textContent = EMPTY;
            [scorePassEl, scoreCciEl, scoreOverlapEl].forEach(el => {
                if (!el) return;
                el.textContent = EMPTY;
                el.className = '';
            });
            return;
        }
        const cci = countCoChannelConflicts();
        const overlap = overlapPercent();
        let score = (cov24 + cov5) / 2;
        score -= cci * 4;
        score -= Math.max(0, overlap - 25) * 0.4;
        score = Math.max(0, Math.min(100, Math.round(score)));
        const pass24 = cov24 >= 90;
        const pass5 = cov5 >= 85;
        const passText = (pass24 && pass5) ? 'Pass' : (pass24 || pass5 ? 'Partial' : 'Fail');
        const passClass = (pass24 && pass5) ? 'pass' : (pass24 || pass5 ? 'warn' : 'fail');

        if (gradeEl) gradeEl.textContent = designGrade(score) + ' · ' + score;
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
        PLAN.suggested.forEach(p => {
            lab.aps.push(createAp(p.x * canvas.width, p.y * canvas.height));
        });
        autoAssignChannels();
        setTool('ap');
        draw();
    }

    function pxPerMeter() {
        return canvas.width / HOME_WIDTH_M;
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
        PLAN.walls.forEach(([x1, y1, x2, y2]) => {
            walls.push({ x1: x1 * w, y1: y1 * h, x2: x2 * w, y2: y2 * h, material: roomMat });
        });
        lab.userWalls.forEach(uw => {
            walls.push({
                x1: uw.nx1 * w,
                y1: uw.ny1 * h,
                x2: uw.nx2 * w,
                y2: uw.ny2 * h,
                material: uw.material || lab.wallMaterial,
                user: true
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

    const SPREAD = [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1], [0.7, 0.7], [-0.7, 0.7], [0.7, -0.7], [-0.7, -0.7]];

    function rssiDbm(x, y, ap, band) {
        const ppm = pxPerMeter();
        const distM = Math.max(0.1, Math.hypot(x - ap.x, y - ap.y) / ppm);
        const eirp = txPower(band) + GAIN[band];
        // Signal bends around wall edges and door frames, so wall loss is averaged
        // (in milliwatts) over rays from a small ring around the AP. This softens the
        // hard shadow wedges a single straight ray would draw.
        const r = ppm * 0.7;
        let mw = 0;
        SPREAD.forEach(([ox, oy]) => {
            mw += Math.pow(10, -wallAttenuation(ap.x + ox * r, ap.y + oy * r, x, y, band).total / 10);
        });
        const wallLoss = -10 * Math.log10(mw / SPREAD.length);
        return eirp - pathLoss(distM, band) - wallLoss - 5;
    }

    function strengthAt(x, y, band) {
        if (!lab.aps.length) return HEAT_FLOOR;
        let best = HEAT_FLOOR;
        lab.aps.forEach(ap => { best = Math.max(best, rssiDbm(x, y, ap, band)); });
        return best;
    }

    // Signal strength scale in the style of Ekahau and Hamina: green is strong,
    // yellow is the -67 dBm design line, red is weak, and below the cutoff the
    // floor is left uncoloured.
    const RSSI_CUTOFF = -85;
    const RSSI_STOPS = [
        [-35, [0, 128, 60]],
        [-50, [60, 180, 75]],
        [-60, [170, 215, 70]],
        [-67, [250, 225, 60]],
        [-72, [250, 165, 50]],
        [-78, [235, 90, 45]],
        [-85, [205, 40, 45]]
    ];

    function rampColor(stops, v) {
        if (v >= stops[0][0]) return stops[0][1];
        for (let i = 1; i < stops.length; i++) {
            if (v >= stops[i][0]) {
                const [v0, c0] = stops[i - 1];
                const [v1, c1] = stops[i];
                const p = (v - v1) / (v0 - v1);
                return [0, 1, 2].map(k => Math.round(c1[k] + (c0[k] - c1[k]) * p));
            }
        }
        return stops[stops.length - 1][1];
    }

    function dbmToColor(dbm, band, alpha) {
        if (dbm < RSSI_CUTOFF - 3) return 'rgba(0,0,0,0)';
        const [r, g, b] = rampColor(RSSI_STOPS, dbm);
        // Fade out over the 3 dB below the cutoff so the edge is soft, not jagged.
        const fade = Math.min(1, Math.max(0, (dbm - (RSSI_CUTOFF - 3)) / 3));
        return `rgba(${r},${g},${b},${alpha * fade})`;
    }

    function bandCoverage(band) {
        if (!lab.aps.length) return 0;
        const step = 8;
        let good = 0;
        let total = 0;
        for (let x = step / 2; x < canvas.width; x += step) {
            for (let y = step / 2; y < canvas.height; y += step) {
                if (!inside(x, y)) continue;
                if (strengthAt(x, y, band) >= GOOD_DBM) good++;
                total++;
            }
        }
        return Math.round((good / Math.max(1, total)) * 100);
    }

    function setTool(tool) {
        lab.tool = tool;
        lab.wallStart = null;
        document.querySelectorAll('[data-rf-tool]').forEach(btn => {
            btn.classList.toggle('active', btn.dataset.rfTool === tool);
        });
        const hints = {
            ap: 'Click inside the home to add an access point, drag to move it. Change the wall material to compare glass, brick and concrete.',
            wall: 'Click a start point, then an end point. A drawn wall keeps the material selected when it was drawn.',
            erase: 'Click a wall you drew to remove it.'
        };
        if (hintEl) hintEl.textContent = hints[tool] || '';
        canvas.style.cursor = tool === 'erase' ? 'not-allowed' : 'crosshair';
    }

    let heatCanvas = null;
    const legendEl = document.getElementById('rf-legend');

    // Colour key under the map, matching the active heatmap.
    function updateLegend() {
        if (!legendEl) return;
        const keys = {
            rssi: { title: 'Signal strength (dBm)', from: RSSI_STOPS[0][0], to: RSSI_CUTOFF, color: v => dbmToColor(v, '2.4', 1), ticks: [-35, -50, -60, -67, -72, -78, -85] },
            snr: { title: 'SNR (dB)', from: 40, to: 5, color: v => metricToColor(v, 'snr', '2.4', 1), ticks: [40, 30, 25, 20, 10, 5] },
            cci: { title: 'Co-channel interference (dBm)', from: -50, to: -85, color: v => metricToColor(v, 'cci', '2.4', 1), ticks: [-50, -60, -70, -85] },
            capacity: { title: 'Capacity headroom (%)', from: 100, to: 0, color: v => metricToColor(v, 'capacity', '2.4', 1), ticks: [100, 75, 50, 25, 0] }
        };
        const k = keys[lab.heatmapMode] || keys.rssi;
        const n = 12;
        const grad = Array.from({ length: n + 1 }, (_, i) => k.color(k.from + (k.to - k.from) * i / n)).join(',');
        legendEl.innerHTML = '<span class="lab-legend-title"></span><span class="lab-legend-bar"></span><span class="lab-legend-ticks"></span>';
        legendEl.querySelector('.lab-legend-title').textContent = k.title + (lab.heatmapMode === 'rssi' ? ' · below ' + RSSI_CUTOFF + ' not shown' : '');
        legendEl.querySelector('.lab-legend-bar').style.background = 'linear-gradient(to right,' + grad + ')';
        const tickWrap = legendEl.querySelector('.lab-legend-ticks');
        k.ticks.forEach(t => {
            const el = document.createElement('span');
            el.textContent = t;
            el.style.left = ((t - k.from) / (k.to - k.from) * 100) + '%';
            tickWrap.appendChild(el);
        });
    }

    function draw() {
        const w = canvas.width;
        const h = canvas.height;

        const shell = shellRect();

        ctx.fillStyle = COLORS.floor;
        ctx.fillRect(0, 0, w, h);
        ctx.fillStyle = COLORS.room;
        ctx.fillRect(shell.x, shell.y, shell.w, shell.h);

        ctx.strokeStyle = COLORS.furniture;
        ctx.lineWidth = 1;
        PLAN.furniture.forEach(([fx, fy, fw, fh]) => {
            ctx.strokeRect(Math.round(fx * w) + 0.5, Math.round(fy * h) + 0.5, Math.round(fw * w), Math.round(fh * h));
        });

        ctx.save();
        ctx.beginPath();
        ctx.rect(shell.x, shell.y, shell.w, shell.h);
        ctx.clip();
        if (lab.aps.length) {
            ensureApChannels();
            lab.apLoads24 = computeApLoads('2.4');
            lab.apLoads5 = computeApLoads('5');
            const step = 4;
            const mode = lab.heatmapMode;
            const floor = metricFloor(mode);
            const cols = Math.ceil(w / step);
            const rows = Math.ceil(h / step);
            const off = heatCanvas || (heatCanvas = document.createElement('canvas'));
            off.width = cols;
            off.height = rows;
            const octx = off.getContext('2d');
            const img = octx.createImageData(cols, rows);
            const px = img.data;
            const parse = c => {
                const m = c.match(/rgba?\(([^)]+)\)/);
                const p = m ? m[1].split(',').map(Number) : [0, 0, 0, 0];
                return [p[0], p[1], p[2], p.length > 3 ? p[3] : 1];
            };
            const put = (i, c) => {
                const [r, g, b, a] = parse(c);
                if (!a) return;
                // Alpha-over onto whatever is already in the cell.
                const da = px[i + 3] / 255;
                const oa = a + da * (1 - a);
                px[i] = (r * a + px[i] * da * (1 - a)) / oa;
                px[i + 1] = (g * a + px[i + 1] * da * (1 - a)) / oa;
                px[i + 2] = (b * a + px[i + 2] * da * (1 - a)) / oa;
                px[i + 3] = oa * 255;
            };
            for (let cy = 0; cy < rows; cy++) {
                for (let cx = 0; cx < cols; cx++) {
                    const x = cx * step + step / 2;
                    const y = cy * step + step / 2;
                    const i = (cy * cols + cx) * 4;
                    if (lab.band === 'both' && mode === 'rssi') {
                        put(i, dbmToColor(strengthAt(x, y, '2.4'), '2.4', 0.4));
                        put(i, dbmToColor(strengthAt(x, y, '5'), '5', 0.4));
                    } else {
                        const band = lab.band === '5' ? '5' : '2.4';
                        const val = heatValueAt(x, y, band);
                        const threshold = floor + (mode === 'snr' ? 2 : 0);
                        if (mode === 'rssi' || val > threshold || (mode === 'capacity' && val > 0)) {
                            put(i, metricToColor(val, mode, band, mode === 'rssi' ? 0.62 : 0.55));
                        }
                    }
                }
            }
            octx.putImageData(img, 0, 0);
            ctx.imageSmoothingEnabled = true;
            ctx.imageSmoothingQuality = 'high';
            ctx.drawImage(off, 0, 0, cols * step, rows * step);
        }
        updateLegend();
        ctx.restore();

        // Door leaves and swing arcs
        ctx.strokeStyle = 'rgba(27, 26, 23, 0.45)';
        ctx.lineWidth = 1;
        PLAN.doors.forEach(d => {
            const hx = d.x * w;
            const hy = d.y * h;
            const horizontal = d.axis === 'h';
            const len = horizontal ? (d.to - d.x) * w : (d.to - d.y) * h;
            const closed = horizontal ? 0 : Math.PI / 2;
            const open = horizontal ? d.swing * Math.PI / 2 : (d.swing > 0 ? 0 : Math.PI);
            ctx.beginPath();
            ctx.moveTo(hx, hy);
            ctx.lineTo(hx + Math.cos(open) * len, hy + Math.sin(open) * len);
            ctx.stroke();
            ctx.beginPath();
            ctx.arc(hx, hy, len, closed, open, open < closed);
            ctx.stroke();
        });

        // Exterior walls
        ctx.strokeStyle = COLORS.ink;
        ctx.lineWidth = 4;
        ctx.lineJoin = 'miter';
        ctx.strokeRect(shell.x, shell.y, shell.w, shell.h);

        allWalls().forEach(wl => {
            const matId = wl.material || 'drywall';
            ctx.strokeStyle = WALL_COLORS[matId] || WALL_COLORS.drywall;
            ctx.lineWidth = (WALL_MATERIALS[matId]?.heavy ? 4 : 2) + (wl.user ? 1 : 0);
            ctx.lineCap = 'round';
            ctx.setLineDash(wl.user ? [10, 5] : []);
            ctx.beginPath();
            ctx.moveTo(wl.x1, wl.y1);
            ctx.lineTo(wl.x2, wl.y2);
            ctx.stroke();
        });
        ctx.setLineDash([]);

        if (lab.wallStart && lab.tool === 'wall') {
            ctx.strokeStyle = COLORS.accent;
            ctx.setLineDash([6, 4]);
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.moveTo(lab.wallStart.x, lab.wallStart.y);
            ctx.lineTo(lab.wallStart.px ?? lab.wallStart.x, lab.wallStart.py ?? lab.wallStart.y);
            ctx.stroke();
            ctx.setLineDash([]);
        }

        ctx.fillStyle = 'rgba(27, 26, 23, 0.72)';
        ctx.font = `500 ${w < 420 ? 9 : 11}px Inter, sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        PLAN.rooms.forEach(r => ctx.fillText(r.name, r.x * w, r.y * h));

        lab.aps.forEach((ap, i) => {
            ctx.beginPath();
            ctx.arc(ap.x, ap.y, 10, 0, Math.PI * 2);
            ctx.fillStyle = lab.dragging === i ? COLORS.accent : COLORS.ink;
            ctx.fill();
            ctx.strokeStyle = COLORS.paper;
            ctx.lineWidth = 2;
            ctx.stroke();
            ctx.fillStyle = COLORS.paper;
            ctx.font = '600 10px Inter, sans-serif';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText(String(i + 1), ap.x, ap.y + 0.5);
            if (ap.ch24 != null && ap.ch5 != null) {
                ctx.fillStyle = COLORS.ink;
                ctx.font = '500 9px "IBM Plex Mono", monospace';
                ctx.fillText(ap.ch24 + '/' + ap.ch5, ap.x, ap.y + 19);
            }
        });

        const cov24 = bandCoverage('2.4');
        const cov5 = bandCoverage('5');
        if (apCountEl) apCountEl.textContent = lab.aps.length;
        if (cov24El) cov24El.textContent = lab.aps.length ? cov24 + '%' : EMPTY;
        if (cov5El) cov5El.textContent = lab.aps.length ? cov5 + '%' : EMPTY;
        updateDesignScore(cov24, cov5);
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

    function distToSegment(px, py, x1, y1, x2, y2) {
        const dx = x2 - x1;
        const dy = y2 - y1;
        const len2 = dx * dx + dy * dy;
        const t = len2 ? Math.max(0, Math.min(1, ((px - x1) * dx + (py - y1) * dy) / len2)) : 0;
        return Math.hypot(px - (x1 + t * dx), py - (y1 + t * dy));
    }

    function hitUserWall(pos) {
        const w = canvas.width;
        const h = canvas.height;
        return lab.userWalls.findIndex(uw =>
            distToSegment(pos.x, pos.y, uw.nx1 * w, uw.ny1 * h, uw.nx2 * w, uw.ny2 * h) < 12
        );
    }

    function resizeCanvas() {
        const wrap = canvas.parentElement;
        const cw = Math.max(240, Math.min(Math.floor(wrap.clientWidth), MAX_WIDTH));
        if (cw === canvas.width && canvas.height === Math.round(cw * ASPECT)) return;
        const scale = cw / canvas.width;
        lab.aps.forEach(ap => { ap.x *= scale; ap.y *= scale; });
        lab.wallStart = null;
        canvas.width = cw;
        canvas.height = Math.round(cw * ASPECT);
        draw();
    }

    function updateReadout(pos) {
        if (!readoutEl) return;
        if (!lab.aps.length || !inside(pos.x, pos.y)) {
            readoutEl.hidden = true;
            return;
        }
        const showBand = lab.band === '5' ? '5' : '2.4';
        if (lab.heatmapMode === 'snr') {
            readout24.textContent = 'SNR 2.4: ' + Math.round(sinrAt(pos.x, pos.y, '2.4')) + ' dB';
            readout5.textContent = 'SNR 5: ' + Math.round(sinrAt(pos.x, pos.y, '5')) + ' dB';
        } else {
            readout24.textContent = '2.4 GHz: ' + Math.round(strengthAt(pos.x, pos.y, '2.4')) + ' dBm';
            readout5.textContent = '5 GHz: ' + Math.round(strengthAt(pos.x, pos.y, '5')) + ' dBm';
        }
        if (lab.heatmapMode === 'capacity') {
            readoutWalls.textContent = 'Capacity headroom ' + Math.round(capacityHeadroom(pos.x, pos.y, showBand)) + '%';
        } else {
            const serving = findServingAp(pos.x, pos.y, showBand) || { ap: lab.aps[0] };
            readoutWalls.textContent = formatWallBreakdown(serving.ap.x, serving.ap.y, pos.x, pos.y, showBand);
        }
        readoutEl.hidden = false;
        const wr = canvas.parentElement.getBoundingClientRect();
        const left = Math.min(pos.clientX - wr.left + 12, wr.width - readoutEl.offsetWidth - 4);
        const top = Math.min(pos.clientY - wr.top + 12, wr.height - readoutEl.offsetHeight - 4);
        readoutEl.style.left = Math.max(4, left) + 'px';
        readoutEl.style.top = Math.max(4, top) + 'px';
    }

    canvas.addEventListener('pointermove', e => {
        const pos = canvasPos(e);
        updateReadout(pos);

        if (lab.dragging !== null) {
            const r = shellRect();
            lab.aps[lab.dragging].x = Math.max(r.x + 10, Math.min(r.x + r.w - 10, pos.x));
            lab.aps[lab.dragging].y = Math.max(r.y + 10, Math.min(r.y + r.h - 10, pos.y));
            draw();
        }

        if (lab.wallStart && lab.tool === 'wall') {
            lab.wallStart.px = pos.x;
            lab.wallStart.py = pos.y;
            draw();
        }
    });

    canvas.addEventListener('pointerleave', () => {
        if (readoutEl) readoutEl.hidden = true;
    });

    canvas.addEventListener('pointerdown', e => {
        const pos = canvasPos(e);

        if (lab.tool === 'ap') {
            const hit = lab.aps.findIndex(ap => Math.hypot(ap.x - pos.x, ap.y - pos.y) < 16);
            if (hit >= 0) {
                lab.dragging = hit;
                canvas.setPointerCapture(e.pointerId);
                draw();
            } else if (lab.aps.length < MAX_APS && inside(pos.x, pos.y, 8)) {
                lab.aps.push(createAp(pos.x, pos.y));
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

    function endDrag() {
        if (lab.dragging === null) return;
        lab.dragging = null;
        draw();
    }
    canvas.addEventListener('pointerup', endDrag);
    canvas.addEventListener('pointercancel', endDrag);

    document.querySelectorAll('[data-rf-band]').forEach(btn => {
        btn.addEventListener('click', () => {
            lab.band = btn.dataset.rfBand;
            if (lab.band === 'both' && lab.heatmapMode !== 'rssi') {
                lab.heatmapMode = 'rssi';
                document.querySelectorAll('[data-rf-heat]').forEach(b => {
                    b.classList.toggle('active', b.dataset.rfHeat === 'rssi');
                });
            }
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

    clearBtn?.addEventListener('click', () => {
        lab.aps.length = 0;
        lab.userWalls.length = 0;
        lab.wallStart = null;
        setTool('ap');
        draw();
    });

    window.addEventListener('resize', resizeCanvas);
    canvas.width = 0;
    resizeCanvas();
    setTool('ap');

    // Start with one router in the corner of the living room, as many homes do.
    lab.aps.push(createAp(canvas.width * PLAN.start.x, canvas.height * PLAN.start.y));
    draw();
})();
