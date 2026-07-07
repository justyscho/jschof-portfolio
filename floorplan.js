(function () {
    'use strict';

    const modal = document.getElementById('floorplan-modal');
    const canvas = document.getElementById('fp-canvas');
    if (!modal || !canvas) return;

    const ctx = canvas.getContext('2d');
    const openBtn = document.getElementById('open-floorplan');
    const importInput = document.getElementById('fp-import');
    const hintEl = document.getElementById('fp-hint');
    const cursorReadout = document.getElementById('fp-cursor-readout');
    const readout24 = document.getElementById('fp-readout-24');
    const readout5 = document.getElementById('fp-readout-5');
    const readoutDist = document.getElementById('fp-readout-dist');
    const scaleStatus = document.getElementById('fp-scale-status');
    const scaleInputPanel = document.getElementById('fp-scale-input');
    const scaleLengthInput = document.getElementById('fp-scale-length');
    const scaleUnitSelect = document.getElementById('fp-scale-unit');
    const scaleApplyBtn = document.getElementById('fp-scale-apply');
    const scaleBar = document.getElementById('fp-scale-bar');
    const scaleBarLabel = document.getElementById('fp-scale-bar-label');
    const apModelSelect = document.getElementById('fp-ap-model');
    const wallMaterialSelect = document.getElementById('fp-wall-material');
    const environmentSelect = document.getElementById('fp-environment');
    const radioTarget = document.getElementById('fp-radio-target');
    const envCustomPanel = document.getElementById('fp-env-custom');
    const radioActionsSelected = document.getElementById('fp-radio-actions-selected');
    const eirp24El = document.getElementById('fp-eirp24');
    const eirp5El = document.getElementById('fp-eirp5');
    const heightUnitEl = document.getElementById('fp-height-unit');

    const radioInputs = {
        tx24: document.getElementById('fp-tx24'),
        tx5: document.getElementById('fp-tx5'),
        gain24: document.getElementById('fp-gain24'),
        gain5: document.getElementById('fp-gain5'),
        height: document.getElementById('fp-height'),
        tx24Range: document.getElementById('fp-tx24-range'),
        tx5Range: document.getElementById('fp-tx5-range'),
        gain24Range: document.getElementById('fp-gain24-range'),
        gain5Range: document.getElementById('fp-gain5-range'),
        pathLossN: document.getElementById('fp-path-loss-n'),
        pathLossNRange: document.getElementById('fp-path-loss-n-range'),
        clutter: document.getElementById('fp-clutter'),
        clutterRange: document.getElementById('fp-clutter-range')
    };

    const statAps = document.getElementById('fp-stat-aps');
    const statArea = document.getElementById('fp-stat-area');
    const statCov24 = document.getElementById('fp-stat-cov24');
    const statCov5 = document.getElementById('fp-stat-cov5');
    const statBest = document.getElementById('fp-stat-best');
    const statWorst = document.getElementById('fp-stat-worst');
    const statWeak = document.getElementById('fp-stat-weak');
    const statScore = document.getElementById('fp-stat-score');
    const statCci = document.getElementById('fp-stat-cci');
    const statOverlap = document.getElementById('fp-stat-overlap');
    const legendTitle = document.getElementById('fp-legend-title');
    const clientsTargetInput = document.getElementById('fp-clients-target');

    /* ── RF constants (predictive survey model) ── */
    const GOOD_DBM = -67;
    const WEAK_DBM = -75;
    const HEAT_FLOOR = -92;
    const NOISE_FLOOR = { '2.4': -92, '5': -95 };
    const CHANNELS_24 = [1, 6, 11];
    const CHANNELS_5 = [36, 40, 44, 48, 149, 153, 157, 161];
    const CLIENT_HEIGHT_M = 1.5;
    const DRAG_THRESHOLD_PX = 6;

    const AP_MODELS = {
        'home-wifi': { name: 'Home Wi-Fi', tx24: 14, tx5: 11, gain24: 2, gain5: 2.5, spacing24: 10, spacing5: 6 },
        'enterprise-omni': { name: 'Enterprise Omni', tx24: 17, tx5: 14, gain24: 4, gain5: 4, spacing24: 16, spacing5: 10 },
        'retail-compact': { name: 'Retail Compact', tx24: 15, tx5: 12, gain24: 3, gain5: 3, spacing24: 12, spacing5: 8 },
        'high-power': { name: 'High Power', tx24: 20, tx5: 17, gain24: 5, gain5: 5, spacing24: 20, spacing5: 14 }
    };

    const WALL_MATERIALS = {
        drywall: { label: 'Drywall', loss24: 5.0, loss5: 7.0, heavy: false },
        glass: { label: 'Glass', loss24: 3.0, loss5: 4.5, heavy: false },
        wood: { label: 'Wood / Door', loss24: 4.0, loss5: 6.0, heavy: false },
        cubicle: { label: 'Cubicle / Partition', loss24: 2.5, loss5: 3.5, heavy: false },
        brick: { label: 'Brick', loss24: 10.0, loss5: 13.0, heavy: true },
        concrete: { label: 'Concrete', loss24: 16.0, loss5: 20.0, heavy: true },
        metal: { label: 'Metal / Elevator', loss24: 22.0, loss5: 26.0, heavy: true }
    };

    const ENVIRONMENTS = {
        residential: { label: 'Residential', n: 3.6, clutter: 6 },
        office: { label: 'Office', n: 3.1, clutter: 4 },
        retail: { label: 'Retail', n: 2.9, clutter: 2 },
        warehouse: { label: 'Warehouse', n: 2.5, clutter: 1 },
        hospital: { label: 'Healthcare', n: 3.5, clutter: 5 }
    };

    const MIN_ZOOM = 0.08;
    const MAX_ZOOM = 2.5;

    /* Per-wall NLOS stacking + diffraction (predictive survey model) */
    const RF = {
        nlosPerWall: 3.5,
        nlosHeavyBonus: 8,
        nlosMax: 28,
        nlos5GHzExtra: 2.5,
        minWallLoss: 2
    };

    const FREQ = { '2.4': 2437, '5': 5200 };

    const state = {
        tool: 'ap',
        band: '2.4',
        walls: [],
        rooms: [],
        aps: [],
        bgImage: null,
        bgLayout: null,
        wallStart: null,
        roomStart: null,
        scaleStart: null,
        scaleLine: null,
        scalePending: false,
        draggingAp: null,
        pointerDown: null,
        selectedAp: null,
        drawing: false,
        eraseRadius: 14,
        pxPerMeter: null,
        scaleUnit: 'ft',
        defaultApModel: 'home-wifi',
        defaultRadio: { tx24: 14, tx5: 11, gain24: 2, gain5: 2.5, heightM: 2.5 },
        defaultWallMaterial: 'drywall',
        environment: 'residential',
        customPathLossN: 3.6,
        customClutter: 6,
        includeRoomWalls: true,
        heatmapMode: 'rssi',
        apLoads24: [],
        apLoads5: [],
        view: { zoom: 1, panX: 0, panY: 0 },
        panning: false,
        panStart: null,
        heatCache: null,
        heatCacheKey: ''
    };

    /* ── Unit helpers ── */
    function metersToDisplay(m) {
        if (state.scaleUnit === 'ft') return m * 3.28084;
        return m;
    }

    function displayUnit() {
        return state.scaleUnit === 'ft' ? 'ft' : 'm';
    }

    function displayToMeters(v) {
        return state.scaleUnit === 'ft' ? v / 3.28084 : v;
    }

    function pxToMeters(px) {
        if (!state.pxPerMeter) return null;
        return px / state.pxPerMeter;
    }

    function metersToPx(m) {
        if (!state.pxPerMeter) return m;
        return m * state.pxPerMeter;
    }

    function contentBounds(paddingPx) {
        const pad = paddingPx ?? 0;
        let minX = Infinity;
        let minY = Infinity;
        let maxX = -Infinity;
        let maxY = -Infinity;

        function extend(x, y) {
            if (!Number.isFinite(x) || !Number.isFinite(y)) return;
            minX = Math.min(minX, x);
            minY = Math.min(minY, y);
            maxX = Math.max(maxX, x);
            maxY = Math.max(maxY, y);
        }

        state.aps.forEach(ap => extend(ap.x, ap.y));
        state.walls.forEach(w => { extend(w.x1, w.y1); extend(w.x2, w.y2); });
        state.rooms.forEach(r => { extend(r.x, r.y); extend(r.x + r.w, r.y + r.h); });
        if (state.bgLayout) {
            extend(state.bgLayout.x, state.bgLayout.y);
            extend(state.bgLayout.x + state.bgLayout.w, state.bgLayout.y + state.bgLayout.h);
        }
        if (state.scaleLine) {
            extend(state.scaleLine.x1, state.scaleLine.y1);
            extend(state.scaleLine.x2, state.scaleLine.y2);
        }

        if (!Number.isFinite(minX)) return null;

        return {
            minX: minX - pad,
            minY: minY - pad,
            maxX: maxX + pad,
            maxY: maxY + pad,
            w: maxX - minX + pad * 2,
            h: maxY - minY + pad * 2
        };
    }

    function applyViewTransform() {
        ctx.setTransform(state.view.zoom, 0, 0, state.view.zoom, state.view.panX, state.view.panY);
    }

    function worldLineWidth(px) {
        return Math.max(px / state.view.zoom, 0.5);
    }

    function updateZoomUI() {
        const el = document.getElementById('fp-zoom-level');
        if (el) el.textContent = Math.round(state.view.zoom * 100) + '%';
    }

    function setZoom(nextZoom, anchorScreenX, anchorScreenY) {
        const rect = canvas.getBoundingClientRect();
        const sx = canvas.width / rect.width;
        const sy = canvas.height / rect.height;
        const screenX = anchorScreenX != null ? anchorScreenX : canvas.width / 2;
        const screenY = anchorScreenY != null ? anchorScreenY : canvas.height / 2;
        const worldX = (screenX - state.view.panX) / state.view.zoom;
        const worldY = (screenY - state.view.panY) / state.view.zoom;
        state.view.zoom = Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, nextZoom));
        state.view.panX = screenX - worldX * state.view.zoom;
        state.view.panY = screenY - worldY * state.view.zoom;
        updateZoomUI();
        draw();
    }

    function zoomBy(factor, anchorScreenX, anchorScreenY) {
        setZoom(state.view.zoom * factor, anchorScreenX, anchorScreenY);
    }

    function fitToContent() {
        const bounds = contentBounds(24);
        if (!bounds || bounds.w < 8 || bounds.h < 8) {
            state.view = { zoom: 1, panX: 0, panY: 0 };
            updateZoomUI();
            draw();
            return;
        }
        const pad = 48;
        const scaleX = (canvas.width - pad * 2) / bounds.w;
        const scaleY = (canvas.height - pad * 2) / bounds.h;
        state.view.zoom = Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, Math.min(scaleX, scaleY)));
        state.view.panX = (canvas.width - bounds.w * state.view.zoom) / 2 - bounds.minX * state.view.zoom;
        state.view.panY = (canvas.height - bounds.h * state.view.zoom) / 2 - bounds.minY * state.view.zoom;
        updateZoomUI();
        draw();
    }

    function resetView() {
        state.view = { zoom: 1, panX: 0, panY: 0 };
        updateZoomUI();
    }

    function formatDist(m) {
        const v = metersToDisplay(m);
        return v.toFixed(v >= 10 ? 0 : 1) + ' ' + displayUnit();
    }

    function formatHeightLabel(m) {
        if (state.scaleUnit === 'ft') return (m * 3.28084).toFixed(1) + ' ft';
        return m.toFixed(1) + ' m';
    }

    function readRadioForm() {
        return {
            tx24: clampNum(parseFloat(radioInputs.tx24.value), 1, 23, 14),
            tx5: clampNum(parseFloat(radioInputs.tx5.value), 1, 23, 11),
            gain24: clampNum(parseFloat(radioInputs.gain24.value), 0, 8, 2),
            gain5: clampNum(parseFloat(radioInputs.gain5.value), 0, 8, 2.5),
            heightM: clampNum(parseFloat(radioInputs.height.value), 1, 20, 3)
        };
    }

    function clampNum(v, min, max, fallback) {
        if (Number.isNaN(v)) return fallback;
        return Math.min(max, Math.max(min, v));
    }

    function fillRadioForm(radio) {
        radioInputs.tx24.value = radio.tx24;
        radioInputs.tx5.value = radio.tx5;
        radioInputs.gain24.value = radio.gain24;
        radioInputs.gain5.value = radio.gain5;
        radioInputs.height.value = state.scaleUnit === 'ft'
            ? (radio.heightM * 3.28084).toFixed(1)
            : radio.heightM.toFixed(1);
        radioInputs.tx24Range.value = radio.tx24;
        radioInputs.tx5Range.value = radio.tx5;
        radioInputs.gain24Range.value = radio.gain24;
        radioInputs.gain5Range.value = radio.gain5;
        updateEirpReadout(radio);
        updateHeightUnitLabel();
    }

    function updateHeightUnitLabel() {
        if (heightUnitEl) heightUnitEl.textContent = state.scaleUnit === 'ft' ? 'ft' : 'm';
    }

    function heightInputToMeters() {
        const v = parseFloat(radioInputs.height.value);
        if (Number.isNaN(v)) return state.defaultRadio.heightM;
        return state.scaleUnit === 'ft' ? v / 3.28084 : v;
    }

    function updateEirpReadout(radio) {
        if (!eirp24El || !eirp5El) return;
        eirp24El.textContent = (radio.tx24 + radio.gain24).toFixed(1) + ' dBm';
        eirp5El.textContent = (radio.tx5 + radio.gain5).toFixed(1) + ' dBm';
    }

    function updateRadioTargetUI() {
        if (!radioTarget) return;
        if (state.selectedAp !== null && state.aps[state.selectedAp]) {
            radioTarget.textContent = 'AP #' + (state.selectedAp + 1);
            radioActionsSelected.hidden = false;
        } else {
            radioTarget.textContent = 'New AP defaults';
            radioActionsSelected.hidden = true;
        }
    }

    function selectAp(index) {
        state.selectedAp = index;
        const ap = state.aps[index];
        if (ap) fillRadioForm(getApRadio(ap));
        updateRadioTargetUI();
        draw();
    }

    function deselectAp() {
        state.selectedAp = null;
        fillRadioForm(state.defaultRadio);
        if (apModelSelect) apModelSelect.value = state.defaultApModel;
        updateRadioTargetUI();
        draw();
    }

    function deleteSelectedAp() {
        if (state.selectedAp === null) return;
        state.aps.splice(state.selectedAp, 1);
        state.selectedAp = null;
        fillRadioForm(state.defaultRadio);
        updateRadioTargetUI();
        invalidateHeat();
        draw();
    }

    function applyRadioFormToTarget() {
        const radio = readRadioForm();
        radio.heightM = heightInputToMeters();

        if (state.selectedAp !== null && state.aps[state.selectedAp]) {
            Object.assign(state.aps[state.selectedAp], radio, { preset: 'custom' });
            if (apModelSelect) apModelSelect.value = 'custom';
        } else {
            state.defaultRadio = { ...radio };
            state.defaultApModel = 'custom';
            if (apModelSelect) apModelSelect.value = 'custom';
        }

        fillRadioForm(radio);
        invalidateHeat();
        draw();
    }

    function loadPreset(modelId) {
        if (modelId === 'custom') {
            state.defaultApModel = 'custom';
            if (state.selectedAp === null) return;
            return;
        }
        const radio = apRadioFromModel(modelId);
        fillRadioForm(radio);

        if (state.selectedAp !== null && state.aps[state.selectedAp]) {
            Object.assign(state.aps[state.selectedAp], radio, { preset: modelId });
        } else {
            state.defaultRadio = { ...radio };
            state.defaultApModel = modelId;
        }

        invalidateHeat();
        draw();
    }

    function bindRadioPair(numberInput, rangeInput, onChange) {
        if (!numberInput || !rangeInput) return;
        numberInput.addEventListener('input', () => {
            rangeInput.value = numberInput.value;
            onChange();
        });
        rangeInput.addEventListener('input', () => {
            numberInput.value = rangeInput.value;
            onChange();
        });
    }

    function bindPathLossPair() {
        if (!radioInputs.pathLossN || !radioInputs.pathLossNRange) return;
        const onPathLossChange = () => {
            radioInputs.pathLossNRange.value = radioInputs.pathLossN.value;
            state.customPathLossN = clampNum(parseFloat(radioInputs.pathLossN.value), 2, 4.5, 3);
            invalidateHeat();
            draw();
        };
        radioInputs.pathLossN.addEventListener('input', onPathLossChange);
        radioInputs.pathLossNRange.addEventListener('input', () => {
            radioInputs.pathLossN.value = radioInputs.pathLossNRange.value;
            onPathLossChange();
        });
    }

    function bindClutterPair() {
        if (!radioInputs.clutter || !radioInputs.clutterRange) return;
        const onClutterChange = () => {
            radioInputs.clutterRange.value = radioInputs.clutter.value;
            state.customClutter = clampNum(parseFloat(radioInputs.clutter.value), 0, 10, 4);
            invalidateHeat();
            draw();
        };
        radioInputs.clutter.addEventListener('input', onClutterChange);
        radioInputs.clutterRange.addEventListener('input', () => {
            radioInputs.clutter.value = radioInputs.clutterRange.value;
            onClutterChange();
        });
    }

    function updateEnvironmentUI() {
        const isCustom = state.environment === 'custom';
        if (envCustomPanel) envCustomPanel.hidden = !isCustom;
    }

    function formatArea(sqM) {
        if (state.scaleUnit === 'ft') {
            const sqFt = sqM * 10.7639;
            return sqFt >= 1000 ? Math.round(sqFt).toLocaleString() + ' sq ft' : Math.round(sqFt) + ' sq ft';
        }
        return sqM >= 100 ? Math.round(sqM) + ' m²' : sqM.toFixed(1) + ' m²';
    }

    /* ── Path loss (log-distance indoor, FSPL reference) ── */
    function fsplDb(dMeters, freqMHz) {
        const d = Math.max(0.05, dMeters);
        return 20 * Math.log10(d) + 20 * Math.log10(freqMHz) - 27.55;
    }

    function pathLossExponent() {
        if (state.environment === 'custom') return state.customPathLossN;
        return ENVIRONMENTS[state.environment].n;
    }

    function environmentClutter() {
        if (state.environment === 'custom') return state.customClutter;
        return ENVIRONMENTS[state.environment].clutter;
    }

    function pathLossIndoor(dMeters, band) {
        const freq = FREQ[band];
        const n = pathLossExponent();
        const d0 = 1;
        const pl0 = fsplDb(d0, freq);
        const d = Math.max(dMeters, d0);
        return pl0 + 10 * n * Math.log10(d / d0);
    }

    function materialLoss(materialId, band) {
        const mat = WALL_MATERIALS[materialId || 'drywall'] || WALL_MATERIALS.drywall;
        return band === '5' ? mat.loss5 : mat.loss24;
    }

    function getBarrierSegments() {
        const segments = state.walls.map(w => ({
            x1: w.x1, y1: w.y1, x2: w.x2, y2: w.y2,
            material: w.material || state.defaultWallMaterial
        }));

        if (state.includeRoomWalls) {
            state.rooms.forEach(r => {
                const m = r.material || state.defaultWallMaterial;
                const x = r.x;
                const y = r.y;
                const x2 = r.x + r.w;
                const y2 = r.y + r.h;
                segments.push(
                    { x1: x, y1: y, x2: x2, y2: y, material: m },
                    { x1: x2, y1: y, x2: x2, y2: y2, material: m },
                    { x1: x2, y1: y2, x2: x, y2: y2, material: m },
                    { x1: x, y1: y2, x2: x, y2: y, material: m }
                );
            });
        }

        return segments;
    }

    function wallsAlongPath(x1, y1, x2, y2) {
        const crossed = [];
        getBarrierSegments().forEach(w => {
            if (lineIntersect(x1, y1, x2, y2, w.x1, w.y1, w.x2, w.y2)) {
                crossed.push(w);
            }
        });
        return crossed;
    }

    function wallAttenuation(x1, y1, x2, y2, band) {
        const crossed = wallsAlongPath(x1, y1, x2, y2);
        if (!crossed.length) return { total: 0, count: 0, material: 0, nlos: 0 };

        let materialLossTotal = 0;
        let heavyCount = 0;

        crossed.forEach(w => {
            const mat = WALL_MATERIALS[w.material || 'drywall'] || WALL_MATERIALS.drywall;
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
            nlos
        };
    }

    function lineIntersect(x1, y1, x2, y2, x3, y3, x4, y4) {
        const den = (x1 - x2) * (y3 - y4) - (y1 - y2) * (x3 - x4);
        if (Math.abs(den) < 1e-9) return false;
        const t = ((x1 - x3) * (y3 - y4) - (y1 - y3) * (x3 - x4)) / den;
        const u = -((x1 - x2) * (y1 - y3) - (y1 - y2) * (x1 - x3)) / den;
        return t >= 0 && t <= 1 && u >= 0 && u <= 1;
    }

    function computeRssi(ap, x, y, band) {
        if (!state.pxPerMeter) {
            return { rssi: HEAT_FLOOR, distM: 0, pathLoss: 0, wallLoss: 0, wallCount: 0, clutter: 0 };
        }

        const distPx = Math.hypot(x - ap.x, y - ap.y);
        const distHorizM = Math.max(0.1, distPx / state.pxPerMeter);
        const heightM = ap.heightM ?? state.defaultRadio.heightM;
        const distM = Math.sqrt(distHorizM * distHorizM + Math.pow(heightM - CLIENT_HEIGHT_M, 2));
        const eirp = apEirp(ap, band);
        const pathLoss = pathLossIndoor(distM, band);
        const walls = wallAttenuation(ap.x, ap.y, x, y, band);
        const clutter = environmentClutter();

        const rssi = eirp - pathLoss - walls.total - clutter;

        return { rssi, distM, pathLoss, wallLoss: walls.total, wallCount: walls.count, clutter };
    }

    function getApRadio(ap) {
        return {
            tx24: ap.tx24,
            tx5: ap.tx5,
            gain24: ap.gain24,
            gain5: ap.gain5,
            heightM: ap.heightM
        };
    }

    function apEirp(ap, band) {
        const r = getApRadio(ap);
        if (band === '5') return r.tx5 + r.gain5;
        return r.tx24 + r.gain24;
    }

    function apRadioFromDefaults() {
        return { ...state.defaultRadio };
    }

    function apRadioFromModel(modelId) {
        const model = AP_MODELS[modelId];
        if (!model) return apRadioFromDefaults();
        return {
            tx24: model.tx24,
            tx5: model.tx5,
            gain24: model.gain24,
            gain5: model.gain5,
            heightM: state.defaultRadio.heightM
        };
    }

    function createAp(x, y) {
        const radio = apRadioFromDefaults();
        const ap = { x, y, ...radio, preset: state.defaultApModel, ch24: null, ch5: null };
        const idx = state.aps.length;
        ap.ch24 = pickBestChannel(ap, idx, '2.4', CHANNELS_24);
        ap.ch5 = pickBestChannel(ap, idx, '5', CHANNELS_5);
        return ap;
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
            state.aps.forEach((other, j) => {
                if (j >= index) return;
                if (other[key] !== ch) return;
                if (!state.pxPerMeter) return;
                const d = Math.hypot(ap.x - other.x, ap.y - other.y) / state.pxPerMeter;
                if (d < 25) conflicts++;
            });
            if (conflicts < bestScore) {
                bestScore = conflicts;
                best = ch;
            }
        });
        return best;
    }

    function autoAssignAllChannels() {
        state.aps.forEach((ap, i) => {
            ap.ch24 = pickBestChannel(ap, i, '2.4', CHANNELS_24);
            ap.ch5 = pickBestChannel(ap, i, '5', CHANNELS_5);
        });
        invalidateHeat();
    }

    function ensureApChannels() {
        state.aps.forEach((ap, i) => {
            if (ap.ch24 == null) ap.ch24 = CHANNELS_24[i % CHANNELS_24.length];
            if (ap.ch5 == null) ap.ch5 = CHANNELS_5[i % CHANNELS_5.length];
        });
    }

    function findServingAp(x, y, band) {
        let bestIdx = -1;
        let bestRssi = HEAT_FLOOR;
        state.aps.forEach((ap, i) => {
            const r = rssiDbm(x, y, ap, band);
            if (r > bestRssi) {
                bestRssi = r;
                bestIdx = i;
            }
        });
        return bestIdx >= 0 ? { index: bestIdx, ap: state.aps[bestIdx], rssi: bestRssi } : null;
    }

    function coChannelInterference(x, y, band) {
        const serving = findServingAp(x, y, band);
        if (!serving) return NOISE_FLOOR[band];
        const chKey = apChannelKey(band);
        const servingCh = serving.ap[chKey];
        let iLinear = 0;
        state.aps.forEach((ap, i) => {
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
        const loads = state.aps.map(() => 0);
        if (!state.aps.length || !state.pxPerMeter) return loads;
        const bounds = contentBounds(16);
        if (!bounds) return loads;
        const step = Math.max(4, heatmapStep());
        let total = 0;
        for (let y = bounds.minY; y < bounds.maxY; y += step) {
            for (let x = bounds.minX; x < bounds.maxX; x += step) {
                total++;
                const s = findServingAp(x + step / 2, y + step / 2, band);
                if (s) loads[s.index]++;
            }
        }
        const target = clientsPerApTarget();
        return loads.map(count => Math.round((count / Math.max(1, total)) * state.aps.length * target));
    }

    function capacityHeadroom(x, y, band) {
        const loads = band === '5' ? state.apLoads5 : state.apLoads24;
        const serving = findServingAp(x, y, band);
        if (!serving) return 0;
        const load = loads[serving.index] || 0;
        const target = clientsPerApTarget();
        return Math.max(0, Math.min(100, ((target - load) / target) * 100));
    }

    function heatValueAt(x, y, band) {
        switch (state.heatmapMode) {
            case 'snr': return sinrAt(x, y, band);
            case 'cci': return coChannelInterference(x, y, band);
            case 'capacity': return capacityHeadroom(x, y, band);
            default: return strengthAt(x, y, band);
        }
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
        return bandHeatColor(val, band, alpha);
    }

    function countCoChannelConflicts() {
        if (!state.pxPerMeter) return 0;
        let conflicts = 0;
        for (let i = 0; i < state.aps.length; i++) {
            for (let j = i + 1; j < state.aps.length; j++) {
                const d = Math.hypot(state.aps[i].x - state.aps[j].x, state.aps[i].y - state.aps[j].y) / state.pxPerMeter;
                if (d > 25) continue;
                if (state.aps[i].ch24 === state.aps[j].ch24) conflicts++;
                if (state.aps[i].ch5 === state.aps[j].ch5) conflicts++;
            }
        }
        return conflicts;
    }

    function overlapPercent() {
        if (state.aps.length < 2 || !state.pxPerMeter) return 0;
        const bounds = contentBounds(16);
        if (!bounds) return 0;
        const step = Math.max(4, heatmapStep());
        let overlap = 0;
        let total = 0;
        for (let y = bounds.minY; y < bounds.maxY; y += step) {
            for (let x = bounds.minX; x < bounds.maxX; x += step) {
                total++;
                let strong = 0;
                state.aps.forEach(ap => {
                    if (rssiDbm(x + step / 2, y + step / 2, ap, '2.4') >= GOOD_DBM) strong++;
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

    function suggestApPlacement() {
        if (!state.pxPerMeter) {
            setTool('scale');
            hintEl.textContent = 'Calibrate scale first — then use Suggest AP placement.';
            return;
        }
        if (state.rooms.length) {
            state.rooms.forEach(r => {
                state.aps.push(createAp(r.x + r.w / 2, r.y + r.h / 2));
            });
        } else {
            const bounds = contentBounds(24);
            if (!bounds) return;
            const model = AP_MODELS[state.defaultApModel] || AP_MODELS['home-wifi'];
            const spacingPx = metersToPx(model.spacing24);
            for (let y = bounds.minY + spacingPx / 2; y < bounds.maxY; y += spacingPx) {
                for (let x = bounds.minX + spacingPx / 2; x < bounds.maxX; x += spacingPx) {
                    state.aps.push(createAp(x, y));
                }
            }
        }
        autoAssignAllChannels();
        invalidateHeat();
        draw();
    }

    function updateLegendTitle() {
        if (!legendTitle) return;
        const titles = {
            rssi: 'Predictive heatmap (RSSI, survey-style)',
            snr: 'Signal-to-noise ratio (SNR)',
            cci: 'Co-channel interference',
            capacity: 'Capacity headroom per cell'
        };
        legendTitle.textContent = titles[state.heatmapMode] || titles.rssi;
    }

    function rssiDbm(x, y, ap, band) {
        return computeRssi(ap, x, y, band).rssi;
    }

    function strengthAt(x, y, band) {
        if (!state.aps.length) return HEAT_FLOOR;
        let best = HEAT_FLOOR;
        state.aps.forEach(ap => {
            best = Math.max(best, rssiDbm(x, y, ap, band));
        });
        return best;
    }

    function nearestApDist(pos) {
        if (!state.aps.length || !state.pxPerMeter) return null;
        let min = Infinity;
        state.aps.forEach(ap => {
            min = Math.min(min, Math.hypot(ap.x - pos.x, ap.y - pos.y));
        });
        return pxToMeters(min);
    }

    /* ── Ekahau-style heatmap colors ── */
    function dbmToColor(dbm, alpha) {
        const stops = [
            { dbm: -90, r: 20, g: 40, b: 120 },
            { dbm: -85, r: 30, g: 100, b: 200 },
            { dbm: -80, r: 0, g: 180, b: 220 },
            { dbm: -75, r: 0, g: 210, b: 140 },
            { dbm: -70, r: 120, g: 220, b: 60 },
            { dbm: -67, r: 200, g: 230, b: 40 },
            { dbm: -60, r: 255, g: 210, b: 30 },
            { dbm: -55, r: 255, g: 150, b: 20 },
            { dbm: -50, r: 255, g: 80, b: 30 },
            { dbm: -40, r: 220, g: 30, b: 60 }
        ];

        if (dbm <= stops[0].dbm) return `rgba(${stops[0].r},${stops[0].g},${stops[0].b},${alpha})`;
        if (dbm >= stops[stops.length - 1].dbm) {
            const s = stops[stops.length - 1];
            return `rgba(${s.r},${s.g},${s.b},${alpha})`;
        }

        for (let i = 0; i < stops.length - 1; i++) {
            const a = stops[i];
            const b = stops[i + 1];
            if (dbm >= a.dbm && dbm <= b.dbm) {
                const t = (dbm - a.dbm) / (b.dbm - a.dbm);
                const r = Math.round(a.r + (b.r - a.r) * t);
                const g = Math.round(a.g + (b.g - a.g) * t);
                const bl = Math.round(a.b + (b.b - a.b) * t);
                return `rgba(${r},${g},${bl},${alpha})`;
            }
        }
        return `rgba(20,40,120,${alpha})`;
    }

    function bandHeatColor(dbm, band, alpha) {
        if (state.band === 'both' && band === '5') {
            const t = Math.min(1, Math.max(0, (dbm + 90) / 55));
            const r = Math.round(60 + 80 * t);
            const g = Math.round(80 + 100 * t);
            const b = 255;
            return `rgba(${r},${g},${b},${alpha * 0.85})`;
        }
        return dbmToColor(dbm, alpha);
    }

    function heatCacheKey() {
        return [
            state.pxPerMeter,
            state.environment,
            state.customPathLossN,
            state.customClutter,
            state.includeRoomWalls,
            state.band,
            canvas.width,
            canvas.height,
            JSON.stringify(state.walls),
            JSON.stringify(state.rooms),
            JSON.stringify(state.aps)
        ].join('|');
    }

    function heatmapStep() {
        if (!state.pxPerMeter) return 6;
        const hasBarriers = state.walls.length > 0 || (state.includeRoomWalls && state.rooms.length > 0);
        const meters = hasBarriers ? 0.12 : 0.2;
        return Math.max(2, Math.round(metersToPx(meters)));
    }

    function buildHeatCache() {
        const key = heatCacheKey();
        if (state.heatCache && state.heatCacheKey === key) return state.heatCache;

        const bounds = contentBounds(16);
        const x0 = bounds ? bounds.minX : 0;
        const y0 = bounds ? bounds.minY : 0;
        const x1 = bounds ? bounds.maxX : canvas.width;
        const y1 = bounds ? bounds.maxY : canvas.height;
        const regionW = Math.max(1, x1 - x0);
        const regionH = Math.max(1, y1 - y0);

        const step = heatmapStep();
        const cols = Math.ceil(regionW / step);
        const rows = Math.ceil(regionH / step);
        const grid24 = new Float32Array(cols * rows);
        const grid5 = new Float32Array(cols * rows);

        if (state.aps.length && state.pxPerMeter) {
            for (let cy = 0; cy < rows; cy++) {
                for (let cx = 0; cx < cols; cx++) {
                    const x = x0 + cx * step + step / 2;
                    const y = y0 + cy * step + step / 2;
                    const i = cy * cols + cx;
                    grid24[i] = strengthAt(x, y, '2.4');
                    grid5[i] = strengthAt(x, y, '5');
                }
            }
        }

        state.heatCache = { step, cols, rows, grid24, grid5, x0, y0 };
        state.heatCacheKey = key;
        return state.heatCache;
    }

    function invalidateHeat() {
        state.heatCache = null;
        state.heatCacheKey = '';
    }

    function analyzeBand(band) {
        if (!state.aps.length || !state.pxPerMeter) {
            return { coverage: 0, best: null, worst: null, weak: 0 };
        }

        const cache = buildHeatCache();
        const grid = band === '5' ? cache.grid5 : cache.grid24;
        let good = 0;
        let total = grid.length;
        let best = HEAT_FLOOR;
        let worst = 0;
        let weak = 0;

        for (let i = 0; i < grid.length; i++) {
            const dbm = grid[i];
            best = Math.max(best, dbm);
            worst = Math.min(worst, dbm);
            if (dbm >= GOOD_DBM) good++;
            if (dbm < WEAK_DBM) weak++;
        }

        return {
            coverage: Math.round((good / total) * 100),
            best: Math.round(best),
            worst: Math.round(worst),
            weak
        };
    }

    function estimateFloorArea() {
        if (!state.pxPerMeter) return null;
        const bounds = contentBounds(0);
        if (!bounds) return null;
        const wM = bounds.w / state.pxPerMeter;
        const hM = bounds.h / state.pxPerMeter;
        return wM * hM;
    }

    function updateScaleUI() {
        if (state.pxPerMeter) {
            const pxPerUnit = state.scaleUnit === 'ft'
                ? state.pxPerMeter / 3.28084
                : state.pxPerMeter;
            scaleStatus.textContent = `Calibrated — ${pxPerUnit.toFixed(1)} px/${displayUnit()}`;
            scaleStatus.classList.add('calibrated');
            scaleBar.hidden = false;
            scaleBar.setAttribute('aria-hidden', 'false');
            updateScaleBar();
        } else {
            scaleStatus.textContent = 'Not calibrated — set scale for accurate heatmaps';
            scaleStatus.classList.remove('calibrated');
            scaleBar.hidden = true;
            scaleBar.setAttribute('aria-hidden', 'true');
        }
    }

    function updateScaleBar() {
        if (!state.pxPerMeter) return;
        const targetM = state.scaleUnit === 'ft' ? 3.048 : 5;
        const barPx = metersToPx(targetM);
        scaleBar.style.width = barPx + 'px';
        scaleBarLabel.textContent = formatDist(targetM);
    }

    function updateStats() {
        statAps.textContent = state.aps.length;
        const area = estimateFloorArea();
        statArea.textContent = area ? formatArea(area) : '—';

        if (!state.aps.length || !state.pxPerMeter) {
            statCov24.textContent = '—';
            statCov5.textContent = '—';
            statBest.textContent = '—';
            statWorst.textContent = '—';
            statWeak.textContent = '—';
            if (statScore) statScore.textContent = '—';
            if (statCci) statCci.textContent = '—';
            if (statOverlap) statOverlap.textContent = '—';
            return;
        }

        const s24 = analyzeBand('2.4');
        const s5 = analyzeBand('5');
        const cci = countCoChannelConflicts();
        const overlap = overlapPercent();
        let score = (s24.coverage + s5.coverage) / 2;
        score -= cci * 4;
        score -= Math.max(0, overlap - 25) * 0.4;
        score = Math.max(0, Math.min(100, Math.round(score)));

        statCov24.textContent = s24.coverage + '%';
        statCov5.textContent = s5.coverage + '%';
        statBest.textContent = Math.max(s24.best, s5.best) + ' dBm';
        statWorst.textContent = Math.min(s24.worst, s5.worst) + ' dBm';
        statWeak.textContent = String(Math.max(s24.weak, s5.weak));
        if (statScore) statScore.textContent = designGrade(score) + ' · ' + score;
        if (statCci) {
            statCci.textContent = String(cci);
            statCci.className = cci === 0 ? 'pass' : (cci <= 2 ? 'warn' : 'fail');
        }
        if (statOverlap) {
            statOverlap.textContent = overlap + '%';
            statOverlap.className = overlap <= 25 ? 'pass' : (overlap <= 40 ? 'warn' : 'fail');
        }
    }

    function resizeCanvas() {
        const wrap = canvas.parentElement;
        const w = wrap.clientWidth;
        const h = Math.max(400, wrap.clientHeight);

        if (canvas.width && state.pxPerMeter) {
            const ratio = w / canvas.width;
            state.pxPerMeter *= ratio;
            state.aps.forEach(ap => { ap.x *= ratio; ap.y *= ratio; });
            state.walls.forEach(wl => {
                wl.x1 *= ratio; wl.y1 *= ratio; wl.x2 *= ratio; wl.y2 *= ratio;
            });
            state.rooms.forEach(r => {
                r.x *= ratio; r.y *= ratio; r.w *= ratio; r.h *= ratio;
            });
            if (state.scaleLine) {
                state.scaleLine.x1 *= ratio; state.scaleLine.y1 *= ratio;
                state.scaleLine.x2 *= ratio; state.scaleLine.y2 *= ratio;
            }
            if (state.bgLayout) {
                state.bgLayout.x *= ratio; state.bgLayout.y *= ratio;
                state.bgLayout.w *= ratio; state.bgLayout.h *= ratio;
            }
            invalidateHeat();
        }

        canvas.width = w;
        canvas.height = h;
        draw();
    }

    function drawGrid() {
        if (!state.pxPerMeter) {
            ctx.strokeStyle = 'rgba(255,255,255,0.04)';
            ctx.lineWidth = 1;
            for (let x = 0; x < canvas.width; x += 32) {
                ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, canvas.height); ctx.stroke();
            }
            for (let y = 0; y < canvas.height; y += 32) {
                ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(canvas.width, y); ctx.stroke();
            }
            return;
        }

        const majorM = state.scaleUnit === 'ft' ? 3.048 : 2;
        const minorM = state.scaleUnit === 'ft' ? 0.3048 : 0.5;
        const majorPx = metersToPx(majorM);
        const minorPx = metersToPx(minorM);

        ctx.lineWidth = 1;
        for (let x = 0; x < canvas.width; x += minorPx) {
            ctx.strokeStyle = Math.abs(Math.round(x / majorPx) - x / majorPx) < 0.05
                ? 'rgba(255,255,255,0.08)' : 'rgba(255,255,255,0.03)';
            ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, canvas.height); ctx.stroke();
        }
        for (let y = 0; y < canvas.height; y += minorPx) {
            ctx.strokeStyle = Math.abs(Math.round(y / majorPx) - y / majorPx) < 0.05
                ? 'rgba(255,255,255,0.08)' : 'rgba(255,255,255,0.03)';
            ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(canvas.width, y); ctx.stroke();
        }
    }

    function drawHeatmap() {
        if (!state.aps.length || !state.pxPerMeter) return;

        ensureApChannels();
        state.apLoads24 = computeApLoads('2.4');
        state.apLoads5 = computeApLoads('5');

        const mode = state.heatmapMode;
        const cache = buildHeatCache();
        const { step, cols, rows, grid24, grid5, x0, y0 } = cache;

        for (let cy = 0; cy < rows; cy++) {
            for (let cx = 0; cx < cols; cx++) {
                const i = cy * cols + cx;
                const x = x0 + cx * step;
                const y = y0 + cy * step;
                const px = x + step / 2;
                const py = y + step / 2;

                if (state.band === 'both' && mode === 'rssi') {
                    const d24 = grid24[i];
                    const d5 = grid5[i];
                    if (d24 > HEAT_FLOOR + 2) {
                        ctx.fillStyle = bandHeatColor(d24, '2.4', 0.38);
                        ctx.fillRect(x, y, step, step);
                    }
                    if (d5 > HEAT_FLOOR + 2) {
                        ctx.fillStyle = bandHeatColor(d5, '5', 0.32);
                        ctx.fillRect(x, y, step, step);
                    }
                } else {
                    const band = state.band === '5' ? '5' : '2.4';
                    const val = mode === 'rssi'
                        ? (band === '5' ? grid5[i] : grid24[i])
                        : heatValueAt(px, py, band);
                    const show = mode === 'rssi'
                        ? val > HEAT_FLOOR + 2
                        : (mode === 'capacity' ? val > 0 : val > (mode === 'snr' ? 2 : NOISE_FLOOR[band]));
                    if (show) {
                        ctx.fillStyle = metricToColor(val, mode, band, mode === 'rssi' ? 0.48 : 0.5);
                        ctx.fillRect(x, y, step, step);
                    }
                }
            }
        }
    }

    function cellRadiusMeters(ap, band) {
        if (!state.pxPerMeter) return 0;
        const angles = 12;
        let minR = Infinity;

        for (let a = 0; a < angles; a++) {
            const theta = (a / angles) * Math.PI * 2;
            let lo = 0.5;
            let hi = 70;
            for (let i = 0; i < 22; i++) {
                const mid = (lo + hi) / 2;
                const testX = ap.x + metersToPx(mid) * Math.cos(theta);
                const testY = ap.y + metersToPx(mid) * Math.sin(theta);
                const dbm = rssiDbm(testX, testY, ap, band);
                if (dbm >= GOOD_DBM) lo = mid;
                else hi = mid;
            }
            minR = Math.min(minR, lo);
        }

        return minR === Infinity ? 0 : minR;
    }

    function drawCoverageRings(ap) {
        if (!state.pxPerMeter) return;
        [
            { band: '2.4', color: 'rgba(255, 208, 38, 0.3)' },
            { band: '5', color: 'rgba(100, 180, 255, 0.28)' }
        ].forEach(({ band, color }) => {
            const rM = cellRadiusMeters(ap, band);
            const rPx = metersToPx(rM);
            if (rPx < 4) return;
            ctx.beginPath();
            ctx.arc(ap.x, ap.y, rPx, 0, Math.PI * 2);
            ctx.strokeStyle = color;
            ctx.lineWidth = 1;
            ctx.setLineDash([4, 6]);
            ctx.stroke();
            ctx.setLineDash([]);
        });
    }

    function draw() {
        const w = canvas.width;
        const h = canvas.height;
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.fillStyle = '#060608';
        ctx.fillRect(0, 0, w, h);

        ctx.save();
        applyViewTransform();

        ctx.fillStyle = '#0a0a0c';
        ctx.fillRect(0, 0, w, h);

        if (state.bgImage && state.bgLayout) {
            ctx.globalAlpha = 0.55;
            ctx.drawImage(state.bgImage, state.bgLayout.x, state.bgLayout.y, state.bgLayout.w, state.bgLayout.h);
            ctx.globalAlpha = 1;
        } else if (state.bgImage) {
            const img = state.bgImage;
            const scale = Math.min(w / img.width, h / img.height);
            const iw = img.width * scale;
            const ih = img.height * scale;
            state.bgLayout = { x: (w - iw) / 2, y: (h - ih) / 2, w: iw, h: ih };
            ctx.globalAlpha = 0.55;
            ctx.drawImage(img, state.bgLayout.x, state.bgLayout.y, iw, ih);
            ctx.globalAlpha = 1;
        }

        drawGrid();
        drawHeatmap();

        state.rooms.forEach(r => {
            ctx.fillStyle = 'rgba(255,255,255,0.03)';
            ctx.strokeStyle = 'rgba(255,255,255,0.15)';
            ctx.lineWidth = 1;
            ctx.fillRect(r.x, r.y, r.w, r.h);
            ctx.strokeRect(r.x, r.y, r.w, r.h);
        });

        state.walls.forEach(wl => {
            const mat = WALL_MATERIALS[wl.material || 'drywall'];
            const heavy = mat.loss24 >= 8;
            ctx.strokeStyle = heavy ? 'rgba(255,255,255,0.7)' : 'rgba(255,255,255,0.45)';
            ctx.lineWidth = worldLineWidth(heavy ? 4 : 3);
            ctx.lineCap = 'round';
            ctx.beginPath();
            ctx.moveTo(wl.x1, wl.y1);
            ctx.lineTo(wl.x2, wl.y2);
            ctx.stroke();
        });

        if (state.scaleLine) {
            ctx.strokeStyle = '#00d4aa';
            ctx.lineWidth = 2;
            ctx.setLineDash([]);
            ctx.beginPath();
            ctx.moveTo(state.scaleLine.x1, state.scaleLine.y1);
            ctx.lineTo(state.scaleLine.x2, state.scaleLine.y2);
            ctx.stroke();
            ctx.fillStyle = '#00d4aa';
            ctx.beginPath();
            ctx.arc(state.scaleLine.x1, state.scaleLine.y1, 4, 0, Math.PI * 2);
            ctx.arc(state.scaleLine.x2, state.scaleLine.y2, 4, 0, Math.PI * 2);
            ctx.fill();
        }

        if (state.scaleStart && state.tool === 'scale') {
            ctx.strokeStyle = 'rgba(0,212,170,0.7)';
            ctx.setLineDash([6, 4]);
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.moveTo(state.scaleStart.x, state.scaleStart.y);
            ctx.lineTo(state.scaleStart.previewX ?? state.scaleStart.x, state.scaleStart.previewY ?? state.scaleStart.y);
            ctx.stroke();
            ctx.setLineDash([]);
        }

        if (state.wallStart && state.tool === 'wall') {
            ctx.strokeStyle = 'rgba(232,118,58,0.6)';
            ctx.setLineDash([6, 4]);
            ctx.lineWidth = 3;
            ctx.beginPath();
            ctx.moveTo(state.wallStart.x, state.wallStart.y);
            ctx.lineTo(state.wallStart.previewX ?? state.wallStart.x, state.wallStart.previewY ?? state.wallStart.y);
            ctx.stroke();
            ctx.setLineDash([]);
        }

        if (state.roomStart && state.tool === 'room' && state.drawing) {
            const rx = Math.min(state.roomStart.x, state.roomStart.previewX ?? state.roomStart.x);
            const ry = Math.min(state.roomStart.y, state.roomStart.previewY ?? state.roomStart.y);
            const rw = Math.abs((state.roomStart.previewX ?? state.roomStart.x) - state.roomStart.x);
            const rh = Math.abs((state.roomStart.previewY ?? state.roomStart.y) - state.roomStart.y);
            ctx.strokeStyle = 'rgba(232,118,58,0.6)';
            ctx.strokeRect(rx, ry, rw, rh);
        }

        if (state.tool === 'ap' && state.pxPerMeter) {
            state.aps.forEach(ap => drawCoverageRings(ap));
        }

        state.aps.forEach((ap, i) => {
            const radio = getApRadio(ap);
            const selected = state.selectedAp === i;

            if (selected) {
                ctx.beginPath();
                ctx.arc(ap.x, ap.y, 16, 0, Math.PI * 2);
                ctx.strokeStyle = '#00d4aa';
                ctx.lineWidth = 2;
                ctx.stroke();
            }

            ctx.beginPath();
            ctx.arc(ap.x, ap.y, 11, 0, Math.PI * 2);
            ctx.fillStyle = state.draggingAp === i ? '#fff' : (selected ? '#00d4aa' : '#e8763a');
            ctx.fill();
            ctx.strokeStyle = 'rgba(255,255,255,0.6)';
            ctx.lineWidth = 2;
            ctx.stroke();
            ctx.fillStyle = selected ? '#000' : '#000';
            ctx.font = 'bold 8px Inter, sans-serif';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText(String(i + 1), ap.x, ap.y);
            ctx.fillStyle = 'rgba(255,255,255,0.65)';
            ctx.font = '7px Inter, sans-serif';
            const chLabel = (ap.ch24 != null && ap.ch5 != null)
                ? radio.tx24 + '/' + radio.tx5 + ' · Ch ' + ap.ch24 + '/' + ap.ch5
                : radio.tx24 + '/' + radio.tx5 + ' dBm';
            ctx.fillText(chLabel, ap.x, ap.y + 16);
        });

        if (!state.pxPerMeter) {
            ctx.fillStyle = 'rgba(0,0,0,0.55)';
            ctx.fillRect(0, h - 36 / state.view.zoom, w, 36 / state.view.zoom);
            ctx.fillStyle = 'rgba(255,255,255,0.75)';
            ctx.font = (12 / state.view.zoom) + 'px Inter, sans-serif';
            ctx.textAlign = 'center';
            ctx.fillText('Set scale before placing APs for accurate predictive heatmaps', w / 2, h - 14 / state.view.zoom);
        }

        ctx.restore();

        updateScaleUI();
        updateStats();
        updateZoomUI();
    }

    function canvasPos(e) {
        const rect = canvas.getBoundingClientRect();
        const sx = canvas.width / rect.width;
        const sy = canvas.height / rect.height;
        const touch = e.touches?.[0] ?? e.changedTouches?.[0];
        const clientX = e.clientX ?? touch?.clientX ?? 0;
        const clientY = e.clientY ?? touch?.clientY ?? 0;
        const screenX = (clientX - rect.left) * sx;
        const screenY = (clientY - rect.top) * sy;
        return {
            x: (screenX - state.view.panX) / state.view.zoom,
            y: (screenY - state.view.panY) / state.view.zoom,
            clientX,
            clientY,
            screenX,
            screenY
        };
    }

    function updateReadout(pos) {
        if (!state.aps.length || !state.pxPerMeter) {
            cursorReadout.hidden = true;
            return;
        }

        let best24 = { rssi: HEAT_FLOOR, wallLoss: 0, wallCount: 0 };
        let best5 = { rssi: HEAT_FLOOR, wallLoss: 0, wallCount: 0 };

        state.aps.forEach(ap => {
            const m24 = computeRssi(ap, pos.x, pos.y, '2.4');
            const m5 = computeRssi(ap, pos.x, pos.y, '5');
            if (m24.rssi > best24.rssi) best24 = m24;
            if (m5.rssi > best5.rssi) best5 = m5;
        });

        readout24.textContent = '2.4 GHz: ' + Math.round(best24.rssi) + ' dBm';
        readout5.textContent = '5 GHz: ' + Math.round(best5.rssi) + ' dBm';
        const near = nearestApDist(pos);
        readoutDist.textContent = near ? 'Nearest AP: ' + formatDist(near) : '';

        const wallReadout = document.getElementById('fp-readout-walls');
        if (wallReadout) {
            const walls = Math.max(best24.wallCount, best5.wallCount);
            const loss = Math.max(best24.wallLoss, best5.wallLoss);
            wallReadout.textContent = walls
                ? 'Path: ' + walls + ' wall' + (walls > 1 ? 's' : '') + ', −' + Math.round(loss) + ' dB'
                : 'Path: line-of-sight';
        }

        cursorReadout.hidden = false;
        const wrap = canvas.parentElement;
        const wrapRect = wrap.getBoundingClientRect();
        cursorReadout.style.left = (pos.clientX - wrapRect.left + 12) + 'px';
        cursorReadout.style.top = (pos.clientY - wrapRect.top + 12) + 'px';
    }

    function hitAp(pos) {
        return state.aps.findIndex(ap => Math.hypot(ap.x - pos.x, ap.y - pos.y) < 16);
    }

    function eraseAt(pos) {
        state.walls = state.walls.filter(w => {
            const d1 = Math.hypot(w.x1 - pos.x, w.y1 - pos.y);
            const d2 = Math.hypot(w.x2 - pos.x, w.y2 - pos.y);
            const mx = (w.x1 + w.x2) / 2;
            const my = (w.y1 + w.y2) / 2;
            const segDist = pointToSegmentDist(pos.x, pos.y, w.x1, w.y1, w.x2, w.y2);
            return segDist > state.eraseRadius;
        });
        state.rooms = state.rooms.filter(r => {
            const cx = r.x + r.w / 2;
            const cy = r.y + r.h / 2;
            return Math.hypot(cx - pos.x, cy - pos.y) > state.eraseRadius + Math.max(r.w, r.h) / 2;
        });
        const apHit = hitAp(pos);
        if (apHit >= 0) {
            state.aps.splice(apHit, 1);
            if (state.selectedAp === apHit) state.selectedAp = null;
            else if (state.selectedAp !== null && state.selectedAp > apHit) state.selectedAp--;
            updateRadioTargetUI();
        }
        invalidateHeat();
    }

    function pointToSegmentDist(px, py, x1, y1, x2, y2) {
        const dx = x2 - x1;
        const dy = y2 - y1;
        const lenSq = dx * dx + dy * dy;
        if (lenSq === 0) return Math.hypot(px - x1, py - y1);
        let t = ((px - x1) * dx + (py - y1) * dy) / lenSq;
        t = Math.max(0, Math.min(1, t));
        return Math.hypot(px - (x1 + t * dx), py - (y1 + t * dy));
    }

    function applyScale() {
        if (!state.scaleStart || state.scaleStart.previewX == null) return;
        const length = parseFloat(scaleLengthInput.value);
        if (!length || length <= 0) {
            scaleLengthInput.focus();
            return;
        }

        const x1 = state.scaleStart.x;
        const y1 = state.scaleStart.y;
        const x2 = state.scaleStart.previewX;
        const y2 = state.scaleStart.previewY;
        const distPx = Math.hypot(x2 - x1, y2 - y1);
        if (distPx < 20) return;

        const distM = displayToMeters(length);
        state.pxPerMeter = distPx / distM;
        state.scaleLine = { x1, y1, x2, y2 };
        state.scaleUnit = scaleUnitSelect.value;
        state.scaleStart = null;
        state.scalePending = false;
        scaleInputPanel.hidden = true;
        invalidateHeat();
        draw();
        fitToContent();
    }

    function setTool(tool) {
        state.tool = tool;
        state.wallStart = null;
        state.roomStart = null;
        state.drawing = false;
        if (tool !== 'scale') {
            state.scaleStart = null;
            state.scalePending = false;
            scaleInputPanel.hidden = true;
        }

        document.querySelectorAll('[data-fp-tool]').forEach(btn => {
            btn.classList.toggle('active', btn.dataset.fpTool === tool);
        });

        const hints = {
            scale: 'Click two points of a known distance (e.g. a wall length), then enter the real measurement.',
            ap: state.pxPerMeter
                ? 'Place APs or click one to edit power/gain. Drag to reposition.'
                : 'Calibrate scale first — then place APs for accurate predictive heatmaps.',
            wall: 'Draw walls over your plan — each wall adds material + NLOS attenuation on the RF path.',
            room: 'Draw rooms to auto-create RF-blocking perimeter walls (uses wall material).',
            pan: 'Drag to pan. Scroll wheel to zoom. Use Fit to see your whole plan.',
            erase: 'Click walls, rooms, or APs to remove them.'
        };
        hintEl.textContent = hints[tool] || '';
        canvas.style.cursor = tool === 'erase' ? 'not-allowed' : tool === 'pan' ? 'grab' : 'crosshair';
    }

    function openModal() {
        modal.hidden = false;
        modal.setAttribute('aria-hidden', 'false');
        document.body.style.overflow = 'hidden';
        requestAnimationFrame(resizeCanvas);
    }

    function closeModal() {
        modal.hidden = true;
        modal.setAttribute('aria-hidden', 'true');
        document.body.style.overflow = '';
    }

    function resetPlan(clearBg) {
        state.walls = [];
        state.rooms = [];
        state.aps = [];
        state.selectedAp = null;
        state.scaleLine = null;
        state.scaleStart = null;
        state.scalePending = false;
        state.pxPerMeter = null;
        scaleInputPanel.hidden = true;
        state.defaultApModel = 'home-wifi';
        if (apModelSelect) apModelSelect.value = 'home-wifi';
        if (environmentSelect) environmentSelect.value = 'residential';
        state.environment = 'residential';
        updateEnvironmentUI();
        resetView();
        loadPreset('home-wifi');
        updateRadioTargetUI();
        if (clearBg) {
            state.bgImage = null;
            state.bgLayout = null;
            if (importInput) importInput.value = '';
        }
        invalidateHeat();
        draw();
    }

    if (openBtn) openBtn.addEventListener('click', openModal);

    modal.querySelectorAll('[data-fp-close]').forEach(el => {
        el.addEventListener('click', closeModal);
    });

    document.addEventListener('keydown', e => {
        if (e.key === 'Escape' && !modal.hidden) closeModal();
    });

    document.querySelectorAll('[data-fp-tool]').forEach(btn => {
        btn.addEventListener('click', () => setTool(btn.dataset.fpTool));
    });

    document.querySelectorAll('[data-fp-band]').forEach(btn => {
        btn.addEventListener('click', () => {
            state.band = btn.dataset.fpBand;
            document.querySelectorAll('[data-fp-band]').forEach(b => b.classList.toggle('active', b === btn));
            invalidateHeat();
            draw();
        });
    });

    document.querySelectorAll('[data-fp-heat]').forEach(btn => {
        btn.addEventListener('click', () => {
            state.heatmapMode = btn.dataset.fpHeat;
            document.querySelectorAll('[data-fp-heat]').forEach(b => b.classList.toggle('active', b === btn));
            if (state.heatmapMode !== 'rssi' && state.band === 'both') {
                state.band = '2.4';
                document.querySelectorAll('[data-fp-band]').forEach(b => {
                    b.classList.toggle('active', b.dataset.fpBand === '2.4');
                });
            }
            updateLegendTitle();
            invalidateHeat();
            draw();
        });
    });

    document.getElementById('fp-auto-channels')?.addEventListener('click', () => {
        autoAssignAllChannels();
        draw();
    });

    document.getElementById('fp-suggest-aps')?.addEventListener('click', suggestApPlacement);

    clientsTargetInput?.addEventListener('input', () => {
        invalidateHeat();
        draw();
    });

    apModelSelect?.addEventListener('change', () => {
        loadPreset(apModelSelect.value);
    });

    wallMaterialSelect?.addEventListener('change', () => {
        state.defaultWallMaterial = wallMaterialSelect.value;
        invalidateHeat();
        draw();
    });

    environmentSelect?.addEventListener('change', () => {
        state.environment = environmentSelect.value;
        updateEnvironmentUI();
        invalidateHeat();
        draw();
    });

    scaleUnitSelect?.addEventListener('change', () => {
        state.scaleUnit = scaleUnitSelect.value;
        if (state.selectedAp !== null && state.aps[state.selectedAp]) {
            fillRadioForm(getApRadio(state.aps[state.selectedAp]));
        } else {
            fillRadioForm(state.defaultRadio);
        }
        updateScaleUI();
    });

    document.getElementById('fp-ap-deselect')?.addEventListener('click', deselectAp);
    document.getElementById('fp-ap-delete')?.addEventListener('click', deleteSelectedAp);

    const onRadioChange = () => applyRadioFormToTarget();
    bindRadioPair(radioInputs.tx24, radioInputs.tx24Range, onRadioChange);
    bindRadioPair(radioInputs.tx5, radioInputs.tx5Range, onRadioChange);
    bindRadioPair(radioInputs.gain24, radioInputs.gain24Range, onRadioChange);
    bindRadioPair(radioInputs.gain5, radioInputs.gain5Range, onRadioChange);
    radioInputs.height?.addEventListener('input', onRadioChange);
    bindPathLossPair();
    bindClutterPair();

    scaleApplyBtn?.addEventListener('click', applyScale);
    scaleLengthInput?.addEventListener('keydown', e => {
        if (e.key === 'Enter') applyScale();
    });

    document.getElementById('fp-clear')?.addEventListener('click', () => resetPlan(true));
    document.getElementById('fp-new')?.addEventListener('click', () => resetPlan(true));

    importInput?.addEventListener('change', e => {
        const file = e.target.files?.[0];
        if (!file) return;
        const reader = new FileReader();
        reader.onload = ev => {
            const img = new Image();
            img.onload = () => {
                state.bgImage = img;
                state.bgLayout = null;
                draw();
                fitToContent();
            };
            img.src = ev.target.result;
        };
        reader.readAsDataURL(file);
    });

    function handlePointerDown(e) {
        e.preventDefault();
        const pos = canvasPos(e);

        if (e.button === 1 || state.tool === 'pan') {
            state.panning = true;
            state.panStart = {
                screenX: pos.screenX,
                screenY: pos.screenY,
                panX: state.view.panX,
                panY: state.view.panY
            };
            canvas.style.cursor = 'grabbing';
            return;
        }

        if (state.tool === 'scale') {
            if (state.scalePending) return;
            if (!state.scaleStart) {
                state.scaleStart = { x: pos.x, y: pos.y };
            } else {
                state.scaleStart.previewX = pos.x;
                state.scaleStart.previewY = pos.y;
                state.scalePending = true;
                scaleInputPanel.hidden = false;
                scaleLengthInput.focus();
                draw();
            }
            return;
        }

        if (state.tool === 'ap') {
            if (!state.pxPerMeter) {
                setTool('scale');
                hintEl.textContent = 'Scale required — click two points of a known distance on your plan.';
                state.scaleStart = { x: pos.x, y: pos.y };
                return;
            }
            const hit = hitAp(pos);
            if (hit >= 0) {
                state.pointerDown = { x: pos.x, y: pos.y, apIndex: hit, moved: false };
            } else {
                deselectAp();
                const ap = createAp(pos.x, pos.y);
                state.aps.push(ap);
                state.selectedAp = state.aps.length - 1;
                fillRadioForm(getApRadio(ap));
                updateRadioTargetUI();
                invalidateHeat();
                draw();
            }
        } else if (state.tool === 'wall') {
            if (!state.wallStart) {
                state.wallStart = { x: pos.x, y: pos.y };
            } else {
                state.walls.push({
                    x1: state.wallStart.x,
                    y1: state.wallStart.y,
                    x2: pos.x,
                    y2: pos.y,
                    material: state.defaultWallMaterial
                });
                state.wallStart = null;
                invalidateHeat();
                draw();
            }
        } else if (state.tool === 'room') {
            state.roomStart = { x: pos.x, y: pos.y };
            state.drawing = true;
        } else if (state.tool === 'erase') {
            eraseAt(pos);
            draw();
        }
    }

    function handlePointerMove(e) {
        const pos = canvasPos(e);

        if (state.panning && state.panStart) {
            state.view.panX = state.panStart.panX + (pos.screenX - state.panStart.screenX);
            state.view.panY = state.panStart.panY + (pos.screenY - state.panStart.screenY);
            draw();
            return;
        }

        updateReadout(pos);

        if (state.pointerDown && state.pointerDown.apIndex >= 0) {
            const dx = pos.x - state.pointerDown.x;
            const dy = pos.y - state.pointerDown.y;
            if (Math.hypot(dx, dy) > DRAG_THRESHOLD_PX) {
                state.pointerDown.moved = true;
                state.draggingAp = state.pointerDown.apIndex;
            }
        }

        if (state.draggingAp !== null && state.draggingAp >= 0) {
            state.aps[state.draggingAp].x = Math.max(12, Math.min(canvas.width - 12, pos.x));
            state.aps[state.draggingAp].y = Math.max(12, Math.min(canvas.height - 12, pos.y));
            invalidateHeat();
            draw();
        }

        if (state.scaleStart && state.tool === 'scale' && state.scaleStart.previewX == null) {
            state.scaleStart.previewX = pos.x;
            state.scaleStart.previewY = pos.y;
            draw();
        }

        if (state.wallStart && state.tool === 'wall') {
            state.wallStart.previewX = pos.x;
            state.wallStart.previewY = pos.y;
            draw();
        }

        if (state.roomStart && state.drawing && state.tool === 'room') {
            state.roomStart.previewX = pos.x;
            state.roomStart.previewY = pos.y;
            draw();
        }
    }

    function handlePointerUp(e) {
        if (state.panning) {
            state.panning = false;
            state.panStart = null;
            if (state.tool === 'pan') canvas.style.cursor = 'grab';
            return;
        }

        if (state.tool === 'ap' && state.pointerDown && !state.pointerDown.moved) {
            selectAp(state.pointerDown.apIndex);
        }
        state.pointerDown = null;

        if (state.tool === 'room' && state.roomStart && state.drawing) {
            const pos = canvasPos(e);
            const x = Math.min(state.roomStart.x, pos.x);
            const y = Math.min(state.roomStart.y, pos.y);
            const w = Math.abs(pos.x - state.roomStart.x);
            const h = Math.abs(pos.y - state.roomStart.y);
            if (w > 12 && h > 12) {
                state.rooms.push({ x, y, w, h, material: state.defaultWallMaterial });
                invalidateHeat();
            }
            state.roomStart = null;
            state.drawing = false;
            draw();
        }
        state.draggingAp = null;
    }

    canvas.addEventListener('mousedown', handlePointerDown);
    canvas.addEventListener('mousemove', handlePointerMove);
    canvas.addEventListener('mouseup', handlePointerUp);
    canvas.addEventListener('mouseleave', () => {
        cursorReadout.hidden = true;
        state.draggingAp = null;
        state.pointerDown = null;
    });

    canvas.addEventListener('touchstart', handlePointerDown, { passive: false });
    canvas.addEventListener('touchmove', handlePointerMove, { passive: false });
    canvas.addEventListener('touchend', handlePointerUp);

    canvas.addEventListener('wheel', e => {
        e.preventDefault();
        const pos = canvasPos(e);
        const factor = e.deltaY > 0 ? 0.9 : 1.1;
        zoomBy(factor, pos.screenX, pos.screenY);
    }, { passive: false });

    document.getElementById('fp-zoom-in')?.addEventListener('click', () => zoomBy(1.2));
    document.getElementById('fp-zoom-out')?.addEventListener('click', () => zoomBy(0.8));
    document.getElementById('fp-zoom-fit')?.addEventListener('click', fitToContent);

    window.addEventListener('resize', () => {
        if (!modal.hidden) resizeCanvas();
    });

    loadPreset('home-wifi');
    if (environmentSelect) environmentSelect.value = 'residential';
    updateEnvironmentUI();
    updateRadioTargetUI();
    updateZoomUI();
    updateLegendTitle();
    setTool('scale');
})();
