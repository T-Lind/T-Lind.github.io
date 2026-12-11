/* Face-on projection of one SGP4 revolution from a preset or shared orbit. */
(() => {
    'use strict';
    const O = window.SpaceOrbit, U = window.SpaceUI;
    const byId = id => document.getElementById(id);
    const select = byId('preview-preset'), phase = byId('preview-phase'), canvas = byId('orbit-plane');
    const epoch = new Date('2026-10-23T00:00:00Z'), intervals = Number(phase.max);
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const updateLinks = U.orbitDestinations(byId('preview-links'), 'space', 'tool-open');
    const warning = byId('preview-warning'), url = byId('preview-url'), status = byId('preview-status');
    let source, elements, samples, screenPoints, linked, linkedStep;
    const dot = (a, b) => a.x * b.x + a.y * b.y + a.z * b.z;
    const norm = v => Math.hypot(v.x, v.y, v.z);
    const unit = v => { const n = norm(v); return { x: v.x / n, y: v.y / n, z: v.z / n }; };

    function selectOrbit() {
        const shared = select.value === 'linked';
        source = shared ? linked.source : U.presetSource(select.value, epoch);
        const record = O.satrecFromSource(source);
        elements = O.elementsOf(record);
        phase.value = shared ? linkedStep : 0;
        samples = O.sampleRevolution(record, shared ? linked.time : epoch.getTime(), intervals, Number(phase.value));
        const initial = samples[0];
        const radial = unit(initial.position), v = initial.velocity, vr = dot(v, radial);
        const tangent = unit({ x: v.x - vr * radial.x, y: v.y - vr * radial.y, z: v.z - vr * radial.z });
        for (const sample of samples) {
            sample.x = dot(sample.position, radial);
            sample.y = dot(sample.position, tangent);
        }
        const alts = samples.map(p => p.altitude);
        const low = alts.indexOf(Math.min(...alts)), high = alts.indexOf(Math.max(...alts));
        byId('preview-low').onclick = () => jump(low);
        byId('preview-high').onclick = () => jump(high);
        warning.hidden = true;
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
        screenPoints = samples.map(p => [x(p), y(p)]);
        const p = samples[Number(phase.value)];
        disc(x(p), y(p), 5, '#ffd08b'); ctx.lineWidth = 1.6; ctx.strokeStyle = '#2c2015'; ctx.stroke();
    }
    function update() {
        const p = samples[Number(phase.value)], elapsed = (p.time - samples[0].time) / 60000;
        byId('preview-elapsed').textContent = elapsed.toFixed(1) + ' min';
        phase.setAttribute('aria-valuetext', elapsed.toFixed(1) + ' minutes, altitude ' + U.km(p.altitude) + ', speed ' + p.speed.toFixed(2) + ' km/s');
        byId('preview-time').dateTime = p.time.toISOString();
        byId('preview-time').textContent = U.utc(p.time, true);
        byId('preview-alt').textContent = U.km(p.altitude);
        byId('preview-speed').textContent = p.speed.toFixed(2) + ' km/s';
        url.hidden = true;
        status.textContent = '';
        updateLinks(source, p.time.getTime(), elements);
        draw();
    }
    function jump(i) {
        phase.value = i;
        update();
    }
    canvas.addEventListener('click', event => {
        if (!screenPoints) return;
        let nearest, distance = 24;
        screenPoints.forEach(([x, y], i) => {
            const d = Math.hypot(event.offsetX - x, event.offsetY - y);
            if (d < distance) { nearest = i; distance = d; }
        });
        if (nearest != null) jump(nearest);
    });
    byId('preview-share').onclick = async () => {
        const point = samples[Number(phase.value)];
        const href = U.orbitLink(location.href.split('#')[0], source, point.time) + '&step=' + phase.value;
        const copied = await U.copyText(href);
        if (point !== samples[Number(phase.value)]) return;
        url.hidden = copied;
        status.textContent = copied ? 'Link copied.' : 'Select and copy this link.';
        if (!copied) { url.value = href; url.select(); }
    };
    byId('preview-download').onclick = () => {
        const rows = ['utc,latitude_deg,longitude_deg,altitude_km,speed_km_s,teme_x_km,teme_y_km,teme_z_km,teme_vx_km_s,teme_vy_km_s,teme_vz_km_s'];
        for (const { time, lat, lon, altitude, speed, position: p, velocity: v } of samples) {
            rows.push([time.toISOString(), lat, lon, altitude, speed, p.x, p.y, p.z, v.x, v.y, v.z].join(','));
        }
        window.SpacePlotUtil.download('orbit-' + samples[0].time.toISOString().slice(0, 10) + '.csv', rows.join('\r\n') + '\r\n');
    };

    function restore() {
        const params = new URLSearchParams(location.hash.slice(1));
        linked = U.readOrbitLink(location.hash);
        select.querySelector('[value="linked"]')?.remove();
        if (linked) {
            const step = Number(params.get('step'));
            linkedStep = Number.isInteger(step) && step >= 0 && step <= intervals ? step : 0;
            select.add(new Option('Linked · ' + linked.source.name, 'linked'));
            select.value = 'linked';
            try {
                selectOrbit();
                return;
            } catch (err) {
                select.querySelector('[value="linked"]').remove();
            }
        }
        select.value = 'gto';
        selectOrbit();
        if (params.has('orbit') || params.has('preset')) {
            warning.textContent = 'Could not plot this link for a full revolution. Showing the GTO example.';
            warning.hidden = false;
        }
    }
    for (const preset of O.PRESETS) select.add(new Option(preset.name, preset.id));
    byId('orbit-preview').hidden = byId('preview-actions').hidden = false;
    restore();
    window.addEventListener('hashchange', () => {
        if (/^#(?:orbit|preset)=/.test(location.hash) || !location.hash) restore();
    });
    select.addEventListener('change', selectOrbit);
    phase.addEventListener('input', update);
    new ResizeObserver(draw).observe(canvas);
})();
