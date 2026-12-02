/* Face-on projection of one SGP4 revolution at the bundled catalog's reference date. */
(() => {
    'use strict';
    const O = window.SpaceOrbit, U = window.SpaceUI;
    const byId = id => document.getElementById(id);
    const select = byId('preview-preset'), phase = byId('preview-phase'), canvas = byId('orbit-plane');
    const epoch = new Date('2026-10-23T00:00:00Z'), intervals = Number(phase.max);
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const updateLinks = U.orbitDestinations(byId('preview-links'), '', 'tool-open');
    let source, elements, samples;
    const dot = (a, b) => a.x * b.x + a.y * b.y + a.z * b.z;
    const norm = v => Math.hypot(v.x, v.y, v.z);
    const unit = v => { const n = norm(v); return { x: v.x / n, y: v.y / n, z: v.z / n }; };

    function selectOrbit() {
        source = U.presetSource(select.value, epoch);
        const record = O.satrecFromSource(source);
        elements = O.elementsOf(record);
        const initial = O.stateAt(record, epoch);
        const radial = unit(initial.position), v = initial.velocity, vr = dot(v, radial);
        const tangent = unit({ x: v.x - vr * radial.x, y: v.y - vr * radial.y, z: v.z - vr * radial.z });
        samples = Array.from({ length: intervals + 1 }, (_, i) => {
            const time = new Date(epoch.getTime() + Math.round(elements.period * 60 * i / intervals) * 1000);
            const state = O.stateAt(record, time), pos = state.position;
            return { time, x: dot(pos, radial), y: dot(pos, tangent), speed: norm(state.velocity),
                altitude: O.geodetic(pos, O.gmst(time)).h };
        });
        byId('preview-period').textContent = elements.period.toFixed(1) + ' min';
        byId('preview-inc').textContent = elements.inc.toFixed(2) + '°';
        byId('preview-note').textContent = elements.e > 0.25
            ? 'The wider gaps near perigee show where the spacecraft travels fastest. Near apogee it covers less distance in the same time. Open Trapped radiation to see how repeated belt crossings contribute to dose.'
            : O.supportsStarTracker(elements)
                ? 'Follow the spacecraft through daylight and eclipse in the star tracker, or search for a ground-station contact in Radio passes.'
                : 'Compare the orbital path with the belt cross-section in Trapped radiation, or explore how station location affects contact in Radio passes.';
        update();
    }

    function draw() {
        const w = canvas.clientWidth, h = canvas.clientHeight;
        if (!w || !h || !samples) return;
        const dpr = Math.min(2, window.devicePixelRatio || 1);
        if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
            canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
        }
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        ctx.clearRect(0, 0, w, h);
        const xs = samples.map(p => p.x), ys = samples.map(p => p.y);
        const left = Math.min(-O.RE, ...xs), right = Math.max(O.RE, ...xs);
        const bottom = Math.min(-O.RE, ...ys), top = Math.max(O.RE, ...ys);
        const scale = Math.min((w - 30) / (right - left), (h - 28) / (top - bottom));
        const cx = w / 2 - (left + right) / 2 * scale, cy = h / 2 + (bottom + top) / 2 * scale;
        const x = p => cx + p.x * scale, y = p => cy - p.y * scale;
        function disc(px, py, radius, fill) {
            ctx.beginPath(); ctx.arc(px, py, radius, 0, 2 * Math.PI); ctx.fillStyle = fill; ctx.fill();
        }
        const radius = O.RE * scale;
        const ocean = ctx.createRadialGradient(cx - radius * .35, cy - radius * .4, 0, cx, cy, radius);
        ocean.addColorStop(0, '#366b89'); ocean.addColorStop(1, '#142f47');
        disc(cx, cy, radius, ocean);
        ctx.strokeStyle = '#6895ad'; ctx.stroke();
        if (radius >= 18) {
            ctx.fillStyle = '#d5e2ea'; ctx.font = '11px monospace'; ctx.textAlign = 'center'; ctx.fillText('Earth', cx, cy + 4);
        }
        ctx.beginPath(); samples.forEach((p, i) => i ? ctx.lineTo(x(p), y(p)) : ctx.moveTo(x(p), y(p)));
        ctx.lineWidth = 1.4; ctx.strokeStyle = '#83b3d5'; ctx.stroke();
        for (let i = 0; i < intervals; i += 10) disc(x(samples[i]), y(samples[i]), 2.2, '#bbd8ed');
        const p = samples[Number(phase.value)];
        disc(x(p), y(p), 5, '#ffd08b'); ctx.lineWidth = 1.6; ctx.strokeStyle = '#2c2015'; ctx.stroke();
    }
    function update() {
        const p = samples[Number(phase.value)], elapsed = (p.time - epoch) / 60000;
        byId('preview-elapsed').textContent = elapsed.toFixed(1) + ' min';
        phase.setAttribute('aria-valuetext', elapsed.toFixed(1) + ' minutes since epoch');
        byId('preview-time').dateTime = p.time.toISOString();
        byId('preview-time').textContent = U.utc(p.time, true);
        byId('preview-alt').textContent = U.km(p.altitude);
        byId('preview-speed').textContent = p.speed.toFixed(2) + ' km/s';
        updateLinks(source, p.time.getTime(), elements);
        draw();
    }
    for (const preset of O.PRESETS) select.add(new Option(preset.name, preset.id));
    select.value = 'gto';
    byId('orbit-preview').hidden = false;
    selectOrbit();
    select.addEventListener('change', selectOrbit);
    phase.addEventListener('input', update);
    new ResizeObserver(draw).observe(canvas);
})();
