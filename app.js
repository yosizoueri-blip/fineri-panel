/* FINERI v2 — ARC CORE */
(function () {
  'use strict';
  const VERSION = '3.69';
  // the change log lives in the private vault (50_Knowledge/panel-log.md); the LOG button opens it there

  const load = (k, d) => { try { const v = localStorage.getItem(k); return v === null ? d : JSON.parse(v); } catch (e) { return d; } };
  const save = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} };
  const $ = id => document.getElementById(id);
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  // eco mode (tap the face's forehead): everything stops and her synapses turn blue
  let eco = (() => { try { return localStorage.getItem('fineri.eco') === '1'; } catch (e) { return false; } })();
  const root = document.documentElement;
  const TAU = Math.PI * 2;

  /* ---------- time (JST) ---------- */
  const jst = () => new Date(Date.now() + 9 * 3600e3);
  const pad = n => String(n).padStart(2, '0');
  const DAYS = ['日', '月', '火', '水', '木', '金', '土'];
  function tick() {
    const n = jst();
    $('time').textContent = pad(n.getUTCHours()) + ':' + pad(n.getUTCMinutes()) + ':' + pad(n.getUTCSeconds());
    const st = sunTimes(n), hm = h => pad(Math.floor(h)) + ':' + pad(Math.round(h % 1 * 60) % 60); $('date').textContent = 'RISE ' + hm(st[0]) + '  SET ' + hm(st[1]);
    nuClock(n);
    $('sDate').textContent = n.getUTCFullYear() + '.' + pad(n.getUTCMonth() + 1) + '.' + pad(n.getUTCDate()) + ' ' + ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'][n.getUTCDay()];
  }

  /* ---------- tone ---------- */
  // 16 base colours. Pure green and red stay reserved for the crystal's market signal.
  const TONES = [['シアン', 195], ['アクア', 184], ['ティール', 172], ['スカイ', 206], ['ブルー', 222], ['インディゴ', 238], ['バイオレット', 254], ['パープル', 268],
    ['マゼンタ', 288], ['ピンク', 314], ['ローズ', 332], ['オレンジ', 24], ['アンバー', 38], ['ゴールド', 48], ['レモン', 62], ['ホワイト', 205, true]];
  let hue = 195, white = false;
  const tone = document.querySelector('.tone');
  function setTone(i) {
    const t = TONES[i] || TONES[0]; i = TONES.indexOf(t); hue = t[1]; white = !!t[2];
    root.style.setProperty('--h', hue);
    if (white) { root.style.setProperty('--c', 'hsl(205 40% 88%)'); root.style.setProperty('--c2', '#ffffff'); }
    else { root.style.removeProperty('--c'); root.style.removeProperty('--c2'); }
    tone.querySelectorAll('button').forEach((b, j) => b.setAttribute('aria-pressed', String(i === j)));
    save('fineri.tone2', i);
  }
  TONES.forEach((t, i) => {
    const b = document.createElement('button'); b.type = 'button'; b.setAttribute('aria-label', 'ベース色 ' + t[0]);
    b.style.background = t[2] ? '#eef4fa' : 'hsl(' + t[1] + ' 100% 60%)'; b.addEventListener('click', () => { setTone(i); tone.hidden = true; }); tone.append(b);
  });
  setTone(load('fineri.tone2', 0));
  $('toneBtn').addEventListener('click', () => { tone.hidden = !tone.hidden; $('toneBtn').setAttribute('aria-expanded', String(!tone.hidden)); });
  const col = (a, l) => white ? 'hsla(205,45%,' + (l || 88) + '%,' + a + ')' : 'hsla(' + hue + ',100%,' + (l || 64) + '%,' + a + ')';

  /* ---------- canvases ---------- */
  function fit(cv) {
    // cap each canvas at ~1.6M pixels so big PC windows don't draw 4x what a phone does
    const r = cv.getBoundingClientRect(), d = Math.min(devicePixelRatio || 1, 2, Math.sqrt((r.width * r.height > 6e5 ? 9e5 : 1.6e6) / Math.max(1, r.width * r.height)));
    const w = Math.round(r.width * d), h = Math.round(r.height * d);
    if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
    return d;
  }

  /* ---------- Optimus synapse cluster (around the core) ---------- */
  // Real vault structure (graph.json: counts + links only). Laid out like Obsidian's graph,
  // centred on the core, so the connections read as a living brain behind the panel.
  let GRAPH = { n: 0, hub: 0, g: [], e: [] }, ACTIVE = new Set();
  const field = $('field'), fx = field.getContext('2d'), faceEl = document.querySelector('.backdrop .face');
  let lay = [], deg = [], maxDeg = 1, pulses = [], waves = [], dust = [], nextWave = 0;
  function layout() {
    const N = GRAPH.n; let s = 7; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
    deg = new Array(N).fill(0); GRAPH.e.forEach(([a, b]) => { deg[a]++; deg[b]++; }); maxDeg = Math.max(1, ...deg);
    const p = []; for (let i = 0; i < N; i++) { const a = rnd() * TAU, r = .2 + rnd() * .8; p.push([Math.cos(a) * r, Math.sin(a) * r]); }
    p[GRAPH.hub] = [0, 0];
    for (let it = 0; it < 420; it++) {
      const f = p.map(() => [0, 0]), k = .16;
      for (let i = 0; i < N; i++) for (let j = i + 1; j < N; j++) {
        const dx = p[i][0] - p[j][0], dy = p[i][1] - p[j][1], d2 = dx * dx + dy * dy + 1e-4, F = k * k / d2 * .9;
        f[i][0] += dx * F; f[i][1] += dy * F; f[j][0] -= dx * F; f[j][1] -= dy * F;
      }
      GRAPH.e.forEach(([a, b]) => { const dx = p[a][0] - p[b][0], dy = p[a][1] - p[b][1], d = Math.hypot(dx, dy) + 1e-4, F = d / k * .06;
        f[a][0] -= dx * F; f[a][1] -= dy * F; f[b][0] += dx * F; f[b][1] += dy * F; });
      const cool = .06 * (1 - it / 420) + .004;
      for (let i = 0; i < N; i++) { if (i === GRAPH.hub) continue;
        f[i][0] -= p[i][0] * .05; f[i][1] -= p[i][1] * .05; // gravity
        const m = Math.hypot(f[i][0], f[i][1]) || 1, st = Math.min(m, cool);
        p[i][0] += f[i][0] / m * st; p[i][1] += f[i][1] / m * st; }
    }
    // spread into a ring around the core: keep each note's direction order and its near/far order from the layout,
    // but even them out so the whole ring is used and nothing hides behind the core
    const ids = [...Array(N).keys()].filter(i => i !== GRAPH.hub);
    const ang = ids.map(i => Math.atan2(p[i][1], p[i][0])), dis = ids.map(i => Math.hypot(p[i][0], p[i][1]));
    const byA = ids.map((_, k) => k).sort((x, y) => ang[x] - ang[y]), byD = ids.map((_, k) => k).sort((x, y) => dis[x] - dis[y]);
    const aR = [], dR = []; byA.forEach((k, r) => aR[k] = r); byD.forEach((k, r) => dR[k] = r);
    lay = new Array(N); ring = new Array(N);
    ids.forEach((i, k) => { const A = (aR[k] + .5) / ids.length * TAU + (rnd() - .5) * .15, j = rnd() - .5, ph = rnd() * TAU, sp = .3 + rnd() * .5;
      const Rb = .1 + Math.pow((dR[k] + .5) / ids.length, .85) * .72 + j * .04, Rr = .31 + dR[k] / ids.length * .27 + j * .03;
      lay[i] = { x: Math.cos(A) * Rb, y: Math.sin(A) * Rb, ph, sp }; ring[i] = { x: Math.cos(A) * Rr, y: Math.sin(A) * Rr, ph, sp }; });
    lay[GRAPH.hub] = ring[GRAPH.hub] = { x: 0, y: 0, ph: 0, sp: 0 };
    dust = []; for (let i = 0; i < 40; i++) dust.push({ x: rnd(), y: rnd(), ph: rnd() * TAU });
  }
  let ring = [], gemFlash = 0;
  const brainCv = $('brain'), bx = brainCv.getContext('2d'), linkCv = $('links'), lx = linkCv.getContext('2d');
  const crim = (a, l) => 'hsla(' + (eco ? 200 : 350) + ',82%,' + (l || 40) + '%,' + a + ')';
  // one graph, two places: the brain under the skin (crimson) and the ring around the core (base colour).
  // The same pulses run through both, so the core mirrors what moves in the head.
  function drawGraph(g, d, P, sc, RAD, colour, t, nodeK = 1) {
    const hubP = P[GRAPH.hub], waveLit = (x, y) => { let v = 0; waves.forEach(w => { const k = (t - w) / 2200, r = k * 1.1 * RAD, dd = Math.abs(Math.hypot(x - hubP[0], y - hubP[1]) - r); v = Math.max(v, Math.max(0, 1 - dd / (RAD * .12)) * (1 - k)); }); return v; };
    g.lineCap = 'round';
    if (colour === crim) { // brain: light glowing from inside the head and leaking out through the skin
      const pulse = .75 + .25 * Math.sin(t * .0016), hz = g.createRadialGradient(hubP[0], hubP[1], 0, hubP[0], hubP[1], RAD * 1.25);
      const bh = eco ? 200 : 352; hz.addColorStop(0, 'hsla(' + bh + ',95%,55%,' + .34 * pulse + ')'); hz.addColorStop(.45, 'hsla(' + bh + ',90%,45%,' + .14 * pulse + ')'); hz.addColorStop(1, 'hsla(' + (eco ? 200 : 350) + ',90%,40%,0)');
      g.globalCompositeOperation = 'lighter'; g.fillStyle = hz; g.beginPath(); g.arc(hubP[0], hubP[1], RAD * 1.25, 0, TAU); g.fill();
      g.strokeStyle = 'hsla(' + (eco ? 200 : 352) + ',95%,55%,.06)'; g.lineWidth = 16 * d * sc; GRAPH.e.forEach(([a, b]) => { g.beginPath(); g.moveTo(P[a][0], P[a][1]); g.lineTo(P[b][0], P[b][1]); g.stroke(); });
      g.globalCompositeOperation = 'source-over'; }
    GRAPH.e.forEach(([a, b]) => {
      const A = P[a], B = P[b], w = (deg[a] + deg[b]) / (2 * maxDeg), lit = waveLit((A[0] + B[0]) / 2, (A[1] + B[1]) / 2);
      g.strokeStyle = colour(.10 + .18 * lit); g.lineWidth = (4 + 3 * w) * d * sc; g.beginPath(); g.moveTo(A[0], A[1]); g.lineTo(B[0], B[1]); g.stroke();
      g.strokeStyle = colour(.34 + .3 * w + .4 * lit, 72); g.lineWidth = (1 + .9 * w) * d * sc; g.beginPath(); g.moveTo(A[0], A[1]); g.lineTo(B[0], B[1]); g.stroke();
    });
    g.globalCompositeOperation = 'lighter';
    pulses.forEach(p => {
      const A = P[p.a], B = P[p.e[0] === p.a ? p.e[1] : p.e[0]], x = A[0] + (B[0] - A[0]) * p.k, y = A[1] + (B[1] - A[1]) * p.k;
      const k0 = Math.max(0, p.k - .22), tx = A[0] + (B[0] - A[0]) * k0, ty = A[1] + (B[1] - A[1]) * k0;
      const gr = g.createLinearGradient(tx, ty, x, y); gr.addColorStop(0, colour(0)); gr.addColorStop(1, colour(.95, 82));
      g.strokeStyle = gr; g.lineWidth = 2.4 * d * sc; g.beginPath(); g.moveTo(tx, ty); g.lineTo(x, y); g.stroke();
      g.fillStyle = colour(1, 92); g.shadowColor = colour(1); g.shadowBlur = 14 * d * nodeK; g.beginPath(); g.arc(x, y, 2.4 * d * sc * nodeK, 0, TAU); g.fill(); g.shadowBlur = 0;
    });
    lay.forEach((n, i) => {
      const w = deg[i] / maxDeg, x = P[i][0], y = P[i][1], lit = waveLit(x, y), r = (1.8 + 5 * Math.sqrt(w)) * d * sc * nodeK, br = .55 + .25 * Math.sin(t * .002 + n.ph) + .3 * lit;
      const gr = g.createRadialGradient(x, y, 0, x, y, r * 4.5); gr.addColorStop(0, colour(.35 * br + .2 * w)); gr.addColorStop(1, colour(0));
      g.fillStyle = gr; g.beginPath(); g.arc(x, y, r * 4.5, 0, TAU); g.fill();
      g.fillStyle = colour(Math.min(1, .6 + .4 * br), 80); g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill();
      if (ACTIVE.has(i)) { const ga = g.globalAlpha; g.globalAlpha = Math.max(ga, .8); // a note tagged 作業中 in the vault: glows green while a thread works on it
        const ar = Math.max(r * 1.3, 4.5 * d * sc * nodeK), ap = .6 + .4 * Math.sin(t * .004 + n.ph), ag = g.createRadialGradient(x, y, 0, x, y, ar * 7);
        ag.addColorStop(0, 'hsla(135,100%,62%,' + .95 * ap + ')'); ag.addColorStop(.35, 'hsla(135,100%,50%,' + .3 * ap + ')'); ag.addColorStop(1, 'hsla(135,100%,45%,0)');
        g.fillStyle = ag; g.beginPath(); g.arc(x, y, ar * 7, 0, TAU); g.fill();
        g.fillStyle = 'hsla(130,100%,' + (70 + 15 * ap) + '%,1)'; g.beginPath(); g.arc(x, y, ar * 1.15, 0, TAU); g.fill(); g.globalAlpha = ga; }
    });
    g.globalCompositeOperation = 'source-over';
  }
  const place = (L, cx0, cy0, RX, RY, rot, t) => { const cs = Math.cos(rot), sn = Math.sin(rot);
    return L.map(n => { const wob = .02, x = n.x + Math.sin(t * .0004 * n.sp + n.ph) * wob, y = n.y + Math.cos(t * .00035 * n.sp + n.ph) * wob;
      return [cx0 + (x * cs - y * sn) * RX, cy0 + (x * sn + y * cs) * RY]; }); };
  function drawField(t) {
    const d = fit(field), W = field.width, H = field.height; fx.clearRect(0, 0, W, H);
    fit(brainCv); bx.clearRect(0, 0, brainCv.width, brainCv.height);
    dust.forEach(p => { fx.fillStyle = col(.08 + .06 * Math.sin(t * .001 + p.ph)); fx.beginPath(); fx.arc(p.x * W, p.y * H, 1 * d, 0, TAU); fx.fill(); });
    if (!lay.length) return;
    // shared heartbeat + pulses
    if (!reduce && t > nextWave) { waves.push(t); nextWave = t + 4200; }
    waves = waves.filter(w => t - w < 2200);
    if (!reduce && GRAPH.e.length) for (let k = 0; k < 2; k++) if (Math.random() < .2 && pulses.length < 26) { const e = GRAPH.e[(Math.random() * GRAPH.e.length) | 0]; pulses.push({ a: e[Math.random() < .5 ? 0 : 1], e, k: 0, v: .008 + Math.random() * .008 }); }
    for (let i = pulses.length - 1; i >= 0; i--) { const p = pulses[i]; p.k += p.v; if (p.k >= 1) { if ((p.e[0] === p.a ? p.e[1] : p.e[0]) === GRAPH.hub) gemFlash = 1; pulses.splice(i, 1); } }
    const rot = reduce ? 0 : t * .00004;
    // 1) the brain, under the skin of the face
    const fr = faceEl.getBoundingClientRect(), RX = fr.width * .2 * d, RY = fr.height * .105 * d;
    drawGraph(bx, d, place(lay, (fr.left + fr.width * .5) * d, (fr.top + fr.height * .245) * d, RX, RY, rot, t), Math.max(.7, Math.min(1.4, (RX + RY) / 2 / (110 * d))), (RX + RY) / 2, crim, t);
    // 2) its reflection: the ring around the core, wired into the crystal (the crystal is fineri, the hub note)
    const ld = fit(linkCv), LW = linkCv.width, lc = LW / 2; lx.clearRect(0, 0, LW, LW);
    lx.save(); lx.beginPath(); lx.rect(0, 0, LW, LW); lx.arc(lc, lc, LW * .085, 0, TAU, true); lx.clip();
    lx.globalAlpha = innerWidth >= 1100 ? .34 : .12;
    drawGraph(lx, ld, place(ring, lc, lc, LW, LW, rot * .6, t), Math.max(.7, Math.min(1.2, LW / ld / 380)) * (innerWidth >= 1100 ? 1.9 : 1), LW * .45, col, t, .5);
    lx.globalAlpha = 1; lx.restore();
  }

  /* ---------- sky: globe, sun, moon ---------- */
  const sky = $('sky'), sx = sky.getContext('2d');
  function moonAge(date) { const syn = 29.530588853, ref = Date.UTC(2000, 0, 6, 18, 14); return (((date - ref) / 864e5) % syn + syn) % syn; }
  function sunTimes(n) { // Tokyo, hours JST
    const start = Date.UTC(n.getUTCFullYear(), 0, 0), N = Math.floor((n - start) / 864e5);
    const decl = 23.44 * Math.sin(TAU * (284 + N) / 365) * Math.PI / 180, lat = 35.68 * Math.PI / 180;
    const H = Math.acos(Math.max(-1, Math.min(1, -Math.tan(lat) * Math.tan(decl)))) * 180 / Math.PI / 15;
    const noon = 11.68; return [noon - H, noon + H];
  }
  function drawSky(t) {
    const d = fit(sky), W = sky.width, H = sky.height; sx.clearRect(0, 0, W, H);
    const n = jst(), hr = n.getUTCHours() + n.getUTCMinutes() / 60 + n.getUTCSeconds() / 3600;
    const [rise, set] = sunTimes(n); const sf = (hr - rise) / (set - rise);
  }
  /* sunlight: when the sky is clear a warm light falls across the panel from the sun's side */
  let sunAt = null, lightN = 0; const lightEl = document.querySelector('.sunlight');
  function lightTick(up) {
    if (++lightN % 20) return;
    const k = up && sunAt ? (1 - wx.cloud) * (wx.rain ? .3 : 1) : 0;
    lightEl.style.opacity = (k * .9).toFixed(2);
    if (sunAt) { lightEl.style.setProperty('--sx', sunAt[0] + 'px'); lightEl.style.setProperty('--sy', sunAt[1] + 'px'); }
  }
  /* weather (Open-Meteo, free, no key). Tokyo by default. */
  const wx = { cloud: 0, rain: false, code: 0 };
  const WX_CODE = c => c === 0 ? 'CLEAR' : c <= 2 ? 'FAIR' : c === 3 ? 'OVERCAST' : c <= 48 ? 'FOG' : c <= 67 ? 'RAIN' : c <= 77 ? 'SNOW' : c <= 82 ? 'SHOWERS' : 'STORM';
  async function weather() {
    try {
      const r = await fetch('https://api.open-meteo.com/v1/forecast?latitude=35.68&longitude=139.77&current=cloud_cover,precipitation,weather_code,temperature_2m&timezone=Asia%2FTokyo', { cache: 'no-store' });
      const c = (await r.json()).current; wx.cloud = Math.min(1, (c.cloud_cover || 0) / 100); wx.rain = (c.precipitation || 0) > 0 || (c.weather_code >= 51 && c.weather_code <= 99); wx.temp = c.temperature_2m; wx.code = c.weather_code;
      $('sWx').textContent = WX_CODE(c.weather_code) + ' ' + Math.round(c.temperature_2m) + '°C';
    } catch (e) { $('sWx').textContent = 'NO SIGNAL'; }
  }
  weather(); setInterval(weather, 15 * 60e3);

  /* ---------- earth (bottom, under the buttons) ---------- */
  const earthCv = $('earth'), ex = earthCv.getContext('2d');
  // realistic earth, sun and moon. Textures are made from Natural Earth coastlines (earth) and a procedural near-side map (moon).
  const tex = {}; function loadTex(name, src) { const im = new Image(); im.onload = () => { const c = document.createElement('canvas'); c.width = im.width; c.height = im.height;
    const g = c.getContext('2d'); g.drawImage(im, 0, 0); tex[name] = g.getImageData(0, 0, im.width, im.height); earthCache.at = -1e9; moonCache.at = -1e9; }; im.src = src; }
  loadTex('earth', 'earth-tex.jpg'); loadTex('clouds', 'earth-clouds.webp'); loadTex('moon', 'moon-tex.webp'); loadTex('night', 'earth-night.webp');
  const earthCache = { at: 0, cv: document.createElement('canvas'), key: '' }, moonCache = { at: 0, cv: document.createElement('canvas'), key: '' };
  const LIGHT = (() => { const v = [-.78, .3, .55], m = Math.hypot(...v); return v.map(x => x / m); })(); // the sun sits to the upper left
  function renderEarth(R, top, H) {
    const E = tex.earth, C = tex.clouds; if (!E) return;
    const size = Math.ceil(R * 2), rows = Math.min(size, Math.ceil(H - top) + 2), cv = earthCache.cv; cv.width = size; cv.height = rows;
    const g = cv.getContext('2d'), img = g.createImageData(size, rows), o = img.data;
    const rot = (Date.now() / 3600e3 % 1) * TAU, drift = (Date.now() / 5400e3 % 1) * TAU, tilt = .12, ct = Math.cos(tilt), st = Math.sin(tilt);
    for (let py = 0; py < rows; py++) { const Y = 1 - (py + .5) / R;
      for (let px = 0; px < size; px++) { const X = (px + .5) / R - 1, r2 = X * X + Y * Y; if (r2 > 1) continue;
        const Z = Math.sqrt(1 - r2), y = Y * ct + Z * st, z = -Y * st + Z * ct, lat = Math.asin(Math.max(-1, Math.min(1, y)));
        let lon = Math.atan2(X, z) - rot; lon = ((lon + Math.PI) % TAU + TAU) % TAU;
        const tx = (lon / TAU * E.width) | 0, ty = Math.min(E.height - 1, ((Math.PI / 2 - lat) / Math.PI * E.height) | 0), i4 = (ty * E.width + tx) * 4;
        let r = E.data[i4], gg = E.data[i4 + 1], b = E.data[i4 + 2];
        const cxp = ((((lon + drift) % TAU) / TAU * C.width) | 0) % C.width, cy = Math.min(C.height - 1, ((Math.PI / 2 - lat) / Math.PI * C.height) | 0), ca = C.data[(cy * C.width + cxp) * 4] / 255 * .9;
        const dl = X * LIGHT[0] + Y * LIGHT[1] + Z * LIGHT[2], diff = Math.max(0, dl), lit = .035 + 1.1 * Math.pow(diff, .8);
        const N = tex.night, nightK = N ? Math.max(0, Math.min(1, (.08 - dl) * 8)) * N.data[(((ty / E.height * N.height) | 0) * N.width + ((tx / E.width * N.width) | 0)) * 4] / 255 : 0;
        // ocean glint
        const ocean = b > r + 25 ? 1 : 0, hx = LIGHT[0], hy = LIGHT[1], hz = LIGHT[2] + 1, hm = Math.hypot(hx, hy, hz), spec = ocean * Math.pow(Math.max(0, (X * hx + Y * hy + Z * hz) / hm), 60) * 160 * (1 - ca);
        r = r * (1 - ca) + 235 * ca; gg = gg * (1 - ca) + 240 * ca; b = b * (1 - ca) + 245 * ca;
        const k = (py * size + px) * 4, edge = Math.min(1, (1 - Math.sqrt(r2)) * 40);
        const nl = nightK * (1 - ca * .8) * 230; o[k] = Math.min(255, r * lit + spec + nl); o[k + 1] = Math.min(255, gg * lit + spec + nl * .78); o[k + 2] = Math.min(255, b * lit + spec + nl * .45 + 6 * (1 - diff)); o[k + 3] = 255 * edge; } }
    g.putImageData(img, 0, 0);
  }
  function renderMoon(D, age, full) {
    const M = tex.moon; if (!M) return;
    const size = Math.ceil(D), cv = moonCache.cv; cv.width = cv.height = size; const g = cv.getContext('2d'), img = g.createImageData(size, size), o = img.data;
    const ph = age / 29.530588853 * TAU, L = [Math.sin(ph), 0, -Math.cos(ph)];
    for (let py = 0; py < size; py++) for (let px = 0; px < size; px++) {
      const X = (px + .5) / size * 2 - 1, Y = (py + .5) / size * 2 - 1, r2 = X * X + Y * Y; if (r2 > 1) continue;
      const Z = Math.sqrt(1 - r2), diff = Math.max(0, X * L[0] - Y * L[1] + Z * L[2]), term = Math.min(1, diff * 6);
      const a = M.data[(((py / size * M.height) | 0) * M.width + ((px / size * M.width) | 0)) * 4] / 255, v = a * (.03 + 1.45 * Math.pow(diff, .7) * term) * 255;
      const k = (py * size + px) * 4; o[k] = Math.min(255, v * (full ? 1.15 : 1)); o[k + 1] = Math.min(255, v * (full ? .5 : 1)); o[k + 2] = Math.min(255, v * (full ? .5 : 1.03));
      o[k + 3] = 255 * Math.min(1, (1 - Math.sqrt(r2)) * size * .5); }
    g.putImageData(img, 0, 0);
  }
  let earthHit = null;
  function drawEarth(t) {
    const ed = earthCv.parentElement, mid = ed.parentElement, mr = mid.getBoundingClientRect(), below = Math.max(30, Math.round(innerHeight - mr.bottom));
    if (ed.dataset.below !== String(below)) { ed.dataset.below = below; ed.style.bottom = -below + 'px'; ed.style.height = 'calc(42% + ' + (below - 30) + 'px)'; }
    const d = fit(earthCv), W = earthCv.width, H = earthCv.height, Hv = H - (below - 30) * d; ex.clearRect(0, 0, W, H);
    const R = Math.min(W * .43, Hv * 1.05), gx = W / 2, gy = Hv * .3 + R, top = gy - R;
    { const er = earthCv.getBoundingClientRect(), k = er.width / W; earthHit = { x: er.left + gx * k, y: er.top + gy * k, r: R * k }; }
    const n = jst(), hr = n.getUTCHours() + n.getUTCMinutes() / 60 + n.getUTCSeconds() / 3600, cl = wx.cloud;
    const [rise, set] = sunTimes(n), sunUp = hr > rise && hr < set;
    const age = moonAge(Date.now()), transit = 12 + age * 24 / 29.530588853, mf = ((hr - (transit - 6.2)) % 24 + 24) % 24 / 12.4, moonUp = mf > 0 && mf < 1;
    const full = Math.abs(age - 14.77) < 1.0;
    $('stSky').textContent = full ? 'FULL MOON' : 'MOON ' + age.toFixed(1);
    // the sun and the moon orbit the earth about the screen's X axis with the time of day:
    // they rise from behind the earth's limb, pass over the top at their transit and come down in front.
    // horizontal orbit (seen from slightly above): left at dawn, in front at transit, right at dusk, behind the earth at night
    const D0 = Math.min(innerWidth * .25 * d, R * .62), Ro = Math.max(R * 1.15, Math.min(W * .46, R * 1.7)), yc = top + R * .12;
    const orbit = ph => { const z = Math.cos(ph), k = 1 + .25 * z; return { x: gx + Math.sin(ph) * Ro, y: yc + z * R * .16, z, D: D0 * k }; };
    const sun = orbit((hr - 12) / 24 * TAU), moon = orbit((hr - transit) / 24.84 * TAU);
    { const br = earthCv.getBoundingClientRect(); sunAt = [sun.x / d + br.left, sun.y / d + br.top]; }
    const vis = o => o.y - o.D < H && o.y + o.D * 3 > 0;
    const fadeBehind = o => Math.max(0, Math.min(1, 1 + o.z / .45));
    function drawSun(o) { const x = o.x, y = o.y, r = o.D / 2, soft = 1 + cl * 2.2; ex.save(); ex.globalAlpha = fadeBehind(o);
      const cR = Math.max(r * 1.2, Math.min(r * 4.5 * soft, y)), co = ex.createRadialGradient(x, y, r * .6, x, y, cR); co.addColorStop(0, 'rgba(255,236,190,' + .6 * (1 - cl * .5) + ')'); co.addColorStop(.25, 'rgba(255,200,120,' + .2 * (1 - cl * .4) + ')'); co.addColorStop(1, 'rgba(255,170,80,0)');
      ex.fillStyle = co; ex.beginPath(); ex.arc(x, y, cR, 0, TAU); ex.fill();
      if (cl < .6 && !reduce) { ex.save(); ex.translate(x, y); ex.rotate(t * .00004); ex.globalCompositeOperation = 'lighter';
        for (let i = 0; i < 12; i++) { ex.rotate(TAU / 12); const L = r * (3 + (i % 3)), g = ex.createLinearGradient(0, 0, L, 0); g.addColorStop(0, 'rgba(255,220,160,' + .12 * (1 - cl / .6) + ')'); g.addColorStop(1, 'rgba(255,220,160,0)');
          ex.fillStyle = g; ex.beginPath(); ex.moveTo(r * .8, -r * .06); ex.lineTo(L, -r * .2); ex.lineTo(L, r * .2); ex.lineTo(r * .8, r * .06); ex.closePath(); ex.fill(); }
        ex.restore(); }
      const a = 1 - cl * .55, disc = ex.createRadialGradient(x - r * .1, y - r * .1, 0, x, y, r * (1 + cl * .8));
      disc.addColorStop(0, 'rgba(255,255,245,' + a + ')'); disc.addColorStop(.55, 'rgba(255,240,190,' + a + ')'); disc.addColorStop(Math.max(.6, .93 - cl * .3), 'rgba(255,190,90,' + a + ')'); disc.addColorStop(1, 'rgba(255,170,60,0)');
      ex.fillStyle = disc; ex.beginPath(); ex.arc(x, y, r * (1 + cl * .8), 0, TAU); ex.fill(); ex.restore();
      }
    function drawMoon(o) { const x = o.x, y = o.y, D = o.D, key = Math.round(D0) + ':' + age.toFixed(2);
      if (performance.now() - moonCache.at > 60e3 || moonCache.key !== key) { renderMoon(D0, age, full); moonCache.at = performance.now(); moonCache.key = key; }
      const day = (sunUp ? .55 : 1) * fadeBehind(o), glow = full ? 'rgba(255,70,80,' : 'rgba(210,225,255,', gR = Math.max(D * .6, Math.min(D * (1.6 + cl), y)), gr = ex.createRadialGradient(x, y, D * .45, x, y, gR);
      gr.addColorStop(0, glow + (full ? .6 : .35) * (1 - cl * .5) * day + ')'); gr.addColorStop(1, glow + '0)');
      ex.fillStyle = gr; ex.beginPath(); ex.arc(x, y, gR, 0, TAU); ex.fill();
      ex.globalAlpha = (1 - cl * .45) * day; ex.drawImage(moonCache.cv, x - D / 2, y - D / 2, D, D);
      ex.globalCompositeOperation = 'screen'; ex.globalAlpha *= .7; ex.drawImage(moonCache.cv, x - D / 2, y - D / 2, D, D); ex.globalCompositeOperation = 'source-over'; ex.globalAlpha = 1; }
    const bodies = [[sun, drawSun], [moon, drawMoon]].filter(([o]) => vis(o));
    // behind the earth first (farthest first)
    bodies.filter(([o]) => o.z <= 0).sort((p, q) => p[0].z - q[0].z).forEach(([o, f]) => f(o));
    lightTick(sunUp);
    // earth
    if (tex.earth && tex.clouds) {
      const key = Math.round(R) + 'x' + Math.round(H - top);
      if (performance.now() - earthCache.at > 1500 || earthCache.key !== key) { renderEarth(R, top, H); earthCache.at = performance.now(); earthCache.key = key; }
      ex.drawImage(earthCache.cv, gx - R, top);
    }
    // a new message in the forest chat (signal.elf): the earth's halo turns white and breathes. No text, just a cue.
    const elfOn = signal.elf || signal.test === 'elf', pu = reduce ? 1 : .6 + .4 * Math.sin(t * .0025), aR = elfOn ? R * (1.1 + .04 * pu) : R * 1.08;
    const atm = ex.createRadialGradient(gx, gy, R * .97, gx, gy, aR);
    if (elfOn) { atm.addColorStop(0, 'rgba(255,255,255,' + (.95 * pu) + ')'); atm.addColorStop(.4, 'rgba(235,245,255,' + (.5 * pu) + ')'); atm.addColorStop(1, 'rgba(255,255,255,0)'); }
    else { atm.addColorStop(0, 'rgba(120,180,255,.5)'); atm.addColorStop(1, 'rgba(120,180,255,0)'); }
    ex.fillStyle = atm; ex.beginPath(); ex.arc(gx, gy, aR, 0, TAU); ex.fill();
    if (elfOn) { const ov = ex.createRadialGradient(gx, gy, R * .2, gx, gy, R * 1.3); ov.addColorStop(0, 'rgba(255,255,255,' + (.18 * pu) + ')'); ov.addColorStop(.72, 'rgba(255,255,255,' + (.45 * pu) + ')'); ov.addColorStop(.78, 'rgba(255,255,255,' + (.35 * pu) + ')'); ov.addColorStop(1, 'rgba(255,255,255,0)');
      ex.save(); ex.globalCompositeOperation = 'lighter'; ex.fillStyle = ov; ex.beginPath(); ex.arc(gx, gy, R * 1.3, 0, TAU); ex.fill(); ex.restore(); }
    // in front of the earth
    bodies.filter(([o]) => o.z > 0).sort((p, q) => p[0].z - q[0].z).forEach(([o, f]) => f(o));
  }

  /* ---------- weather layer: real conditions, drawn faintly over the background ---------- */
  const wxCv = $('wxfx'), wg = wxCv.getContext('2d'); let flash = 0, nextFlash = 0;
  const drops = Array.from({ length: 90 }, (_, i) => ({ x: Math.random(), y: Math.random(), s: .6 + Math.random() * .8, w: Math.random() }));
  function drawWeather(t) {
    const d = fit(wxCv), W = wxCv.width, H = wxCv.height; wg.clearRect(0, 0, W, H); const c = wx.code;
    const rain = (c >= 51 && c <= 67) || (c >= 80 && c <= 82) || c >= 95, snow = (c >= 71 && c <= 77) || c === 85 || c === 86, storm = c >= 95, fog = c === 45 || c === 48;
    // overcast: a cool veil that settles over the top of the screen
    if (wx.cloud > .5) { const g = wg.createLinearGradient(0, 0, 0, H * .7); g.addColorStop(0, 'rgba(120,135,155,' + .16 * (wx.cloud - .5) / .5 + ')'); g.addColorStop(1, 'rgba(120,135,155,0)'); wg.fillStyle = g; wg.fillRect(0, 0, W, H); }
    // fog: slow drifting mist bands low on the screen
    if (fog) for (let i = 0; i < 4; i++) { const y = H * (.55 + i * .1), x = ((t * .00001 * (i + 1) + i * .3) % 1) * W * 1.6 - W * .3, g = wg.createRadialGradient(x, y, 0, x, y, W * .6);
      g.addColorStop(0, 'rgba(190,200,210,.10)'); g.addColorStop(1, 'rgba(190,200,210,0)'); wg.save(); wg.translate(x, y); wg.scale(1, .25); wg.translate(-x, -y); wg.fillStyle = g; wg.beginPath(); wg.arc(x, y, W * .6, 0, TAU); wg.fill(); wg.restore(); }
    if (reduce) return;
    // rain: fine slanted streaks; snow: soft drifting flakes
    if (rain) { wg.strokeStyle = 'rgba(180,205,235,.16)'; wg.lineWidth = 1 * d; wg.beginPath();
      drops.forEach(p => { p.y += .012 * p.s; p.x -= .002 * p.s; if (p.y > 1.05) { p.y = -.05; p.x = Math.random() * 1.1; } if (p.x < -.05) p.x += 1.1;
        const x = p.x * W, y = p.y * H, L = (10 + 10 * p.s) * d; wg.moveTo(x, y); wg.lineTo(x - L * .18, y + L); }); wg.stroke(); }
    if (snow) { wg.fillStyle = 'rgba(235,242,255,.5)';
      drops.forEach(p => { p.y += .0012 * p.s; p.x += Math.sin(t * .001 + p.w * 9) * .0004; if (p.y > 1.02) { p.y = -.02; p.x = Math.random(); }
        wg.beginPath(); wg.arc(p.x * W, p.y * H, (1 + p.s * 1.4) * d, 0, TAU); wg.fill(); }); }
    // thunder: a rare, soft flash
    if (storm) { if (t > nextFlash) { flash = 1; nextFlash = t + 7000 + Math.random() * 9000; } if (flash > .01) { wg.fillStyle = 'rgba(200,215,255,' + .12 * flash + ')'; wg.fillRect(0, 0, W, H); flash *= .86; } }
  }

  /* ---------- core: rings + crystal ---------- */
  const core = $('core'), cx = core.getContext('2d');
  let signal = { btc: 0, nk: 0, test: null, report: null, elf: false };
  function crystalMode() {
    if (signal.test !== null) return signal.test;
    const s = [signal.btc, signal.nk].filter(v => Math.abs(v) >= 5);
    if (!s.length) return '';
    const up = s.some(v => v > 0), down = s.some(v => v < 0);
    return up && down ? 'split' : up ? 'up' : 'down';
  }
  // brilliant-cut crystal: table, crown, girdle and a long pavilion, lit from inside, with a passing glint
  function gem(c, cy, R, rot, fillFor, t) {
    const n = 12, table = [], crown = [], gird = [], top = cy - R * .78, bot = [c, cy + R * 1.35];
    for (let i = 0; i < n; i++) { const a = rot + i * TAU / n, s = Math.sin(a);
      table.push([c + Math.cos(a) * R * .42, top + s * R * .09, s]);
      crown.push([c + Math.cos(a + Math.PI / n) * R * .78, cy - R * .42 + Math.sin(a + Math.PI / n) * R * .16, Math.sin(a + Math.PI / n)]);
      gird.push([c + Math.cos(a) * R, cy - R * .18 + s * R * .2, s]); }
    const L = (a, k) => k + (1 - k) * (.5 + .5 * Math.cos(a - 2.3));
    const faces = [];
    for (let i = 0; i < n; i++) { const j = (i + 1) % n, a = rot + (i + .5) * TAU / n, z = Math.sin(a);
      faces.push({ p: [gird[i], gird[j], bot], z: z - .02, l: L(a, .2) * .8 });
      faces.push({ p: [table[i], table[j], crown[i]], z: z + .02, l: L(a, .45) });
      faces.push({ p: [table[j], crown[j], crown[i]], z: z + .015, l: L(a + .3, .35) });
      faces.push({ p: [crown[i], gird[j], gird[i]], z: z + .01, l: L(a - .2, .3) * .9 });
      faces.push({ p: [crown[i], crown[j], gird[j]], z: z + .012, l: L(a + .2, .3) }); }
    faces.sort((x, y) => x.z - y.z);
    cx.lineJoin = 'round';
    faces.forEach(f => { if (f.z < -.2) return; cx.beginPath(); f.p.forEach((q, k) => k ? cx.lineTo(q[0], q[1]) : cx.moveTo(q[0], q[1])); cx.closePath();
      cx.fillStyle = fillFor(Math.max(.12, f.l)); cx.fill(); cx.strokeStyle = 'rgba(255,255,255,' + (.18 + .3 * Math.max(0, f.z)) + ')'; cx.lineWidth = .7; cx.stroke(); });
    // table (flat top)
    cx.beginPath(); table.forEach((q, k) => k ? cx.lineTo(q[0], q[1]) : cx.moveTo(q[0], q[1])); cx.closePath();
    cx.fillStyle = fillFor(.95); cx.globalAlpha = .55; cx.fill(); cx.globalAlpha = 1; cx.strokeStyle = 'rgba(255,255,255,.6)'; cx.stroke();
    // inner fire
    cx.globalCompositeOperation = 'lighter';
    const fire = cx.createRadialGradient(c, cy - R * .1, 0, c, cy - R * .1, R * .9); fire.addColorStop(0, 'rgba(255,255,255,' + (reportOn() ? .07 : .55) + ')'); fire.addColorStop(.35, fillFor(.9).replace(/[\d.]+\)$/, '.35)')); fire.addColorStop(1, 'rgba(0,0,0,0)');
    cx.fillStyle = fire; cx.beginPath(); cx.arc(c, cy - R * .1, R * .9, 0, TAU); cx.fill();
    // passing glint: a four-point star that slides across the crown every few seconds
    const g = ((t || 0) % 5200) / 5200;
    if (g < .3 && !reduce) { const k = g / .3, x = c - R * .7 + R * 1.4 * k, y = cy - R * .55 + Math.sin(k * Math.PI) * -R * .15, s = Math.sin(k * Math.PI) * R * .55;
      cx.fillStyle = 'rgba(255,255,255,.9)'; cx.beginPath(); cx.moveTo(x, y - s); cx.lineTo(x + s * .12, y - s * .12); cx.lineTo(x + s, y); cx.lineTo(x + s * .12, y + s * .12);
      cx.lineTo(x, y + s); cx.lineTo(x - s * .12, y + s * .12); cx.lineTo(x - s, y); cx.lineTo(x - s * .12, y - s * .12); cx.closePath(); cx.fill(); }
    cx.globalCompositeOperation = 'source-over';
  }
  // two thin orbits with beads circling the crystal (back half drawn before the gem, front half after)
  function orbits(c, cy, R, t, front) {
    [[1.55, .28, .5, t * .0009], [1.35, .2, -.6, -t * .0012]].forEach(([k, f, tilt, ph]) => {
      cx.save(); cx.translate(c, cy); cx.rotate(tilt); cx.strokeStyle = col(front ? .55 : .25); cx.lineWidth = 1;
      cx.beginPath(); cx.ellipse(0, 0, R * k, R * k * f, 0, front ? 0 : Math.PI, front ? Math.PI : TAU); cx.stroke();
      const a = ph % TAU, inFront = Math.sin(a) > 0;
      if (inFront === front) { cx.fillStyle = col(1, 88); cx.shadowColor = col(1); cx.shadowBlur = 10; cx.beginPath(); cx.arc(Math.cos(a) * R * k, Math.sin(a) * R * k * f, 2.6, 0, TAU); cx.fill(); cx.shadowBlur = 0; }
      cx.restore(); });
  }
  function drawCore(t) {
    const d = fit(core), W = core.width, c = W / 2, cy = W / 2, u = W / 540; cx.clearRect(0, 0, W, W);
    // outer gear
    cx.strokeStyle = col(.4); cx.lineWidth = 1.5 * u; cx.beginPath();
    const teeth = 44, rr = 146, rot0 = t * .00004;
    for (let k = 0; k < teeth * 2; k++) { const a1 = rot0 + k * Math.PI / teeth, a2 = rot0 + (k + 1) * Math.PI / teeth, r = (k % 2 ? rr : rr + 6) * u; cx.arc(c, cy, r, a1, a2); }
    cx.closePath(); cx.stroke();
    // ticks
    for (let k = 0; k < 120; k++) { const a = k * TAU / 120 - t * .00006, r1 = 132 * u, r2 = (k % 10 ? 136 : 141) * u;
      cx.strokeStyle = col(k % 10 ? .25 : .6); cx.lineWidth = 1 * u; cx.beginPath(); cx.moveTo(c + r1 * Math.cos(a), cy + r1 * Math.sin(a)); cx.lineTo(c + r2 * Math.cos(a), cy + r2 * Math.sin(a)); cx.stroke(); }
    // glowing segment rings spinning about the vertical axis, outer and inner in opposite directions
    const segRot = reduce ? 0 : t * .00003, spin = reduce ? .5 : t * .0005;
    // ring colour follows the market: green when up, red when down over the last hour, deepest at ±5%
    const mk = (pct, a) => { if (!pct) return null; const m = Math.pow(Math.min(1, Math.abs(pct) / 5), .6);
      return { m, c: pct > 0 ? 'hsla(150,100%,' + (62 - 12 * m) + '%,' + a + ')' : 'hsla(352,100%,' + (62 - 10 * m) + '%,' + a + ')' }; };
    // pass 'back' draws the half behind the crystal, 'front' the half in front of it
    const ring3d = (R, n, gap, phi, w, a0, glow, pct, pass) => {
      const cp = Math.cos(phi), sp = Math.sin(phi);
      const segs = [];
      for (let k = 0; k < n; k++) { const s0 = k * TAU / n + segRot + gap, s1 = (k + 1) * TAU / n + segRot - gap;
        let run = [], zs = 0;
        const flush = () => { if (run.length > 1) segs.push({ pts: run, z: zs / run.length }); run = []; zs = 0; };
        for (let j = 0; j <= 24; j++) { const q = s0 + (s1 - s0) * j / 24, z = Math.cos(q) * sp, front = z >= 0;
          if ((pass === 'front') !== front) { flush(); continue; }
          run.push([c + R * Math.cos(q) * cp, cy + R * Math.sin(q)]); zs += z; }
        flush(); }
      segs.sort((p, q) => p.z - q.z).forEach(sg => { const k = .35 + .65 * (sg.z + 1) / 2;
        const mc = mk(pct, 1), m = mc ? mc.m : 0;
        cx.lineCap = 'butt'; cx.shadowColor = m > .35 ? mc.c : col(1); cx.shadowBlur = glow * k;
        cx.lineWidth = w; cx.strokeStyle = col(a0 * k * (1 - m)); cx.beginPath(); sg.pts.forEach((p, i) => i ? cx.lineTo(p[0], p[1]) : cx.moveTo(p[0], p[1])); cx.stroke();
        if (m) { cx.strokeStyle = mk(pct, a0 * k * (.35 + .65 * m)).c; cx.stroke(); }
        cx.shadowBlur = 0; cx.lineWidth = w * .25; cx.strokeStyle = 'rgba(255,255,255,' + (.55 * k) + ')'; cx.stroke(); });
    };
    const pB = signal.test === 'up' ? 5 : signal.test === 'down' ? -5 : signal.test === 'split' ? 2 : signal.btc, pN = signal.test === 'up' ? 5 : signal.test === 'down' ? -5 : signal.test === 'split' ? -2 : signal.nk;
    const rings = pass => { ring3d(118 * u, 8, .07, spin, 12 * u, .95, 18 * u, pB, pass); ring3d(92 * u, 6, .1, -spin + Math.PI / 2, 7 * u, .85, 14 * u, pN, pass); };
    rings('back');
    // counter ring
    cx.setLineDash([4 * u, 6 * u]); cx.strokeStyle = col(.5); cx.lineWidth = 1.2 * u; cx.beginPath(); cx.arc(c, cy, 100 * u, -t * .00012, -t * .00012 + TAU); cx.stroke(); cx.setLineDash([]);
    // inner metal bezel (3D)
    const bz = cx.createLinearGradient(c - 92 * u, cy - 92 * u, c + 92 * u, cy + 92 * u);
    bz.addColorStop(0, col(.9, 80)); bz.addColorStop(.35, col(.6, 35)); bz.addColorStop(.7, 'rgba(0,8,18,1)'); bz.addColorStop(1, col(.6, 40));
    cx.lineWidth = 10 * u; cx.strokeStyle = bz; cx.beginPath(); cx.arc(c, cy, 90 * u, 0, TAU); cx.stroke();
    // bolts on the bezel
    for (let k = 0; k < 6; k++) { const a = k * TAU / 6 + Math.PI / 6; const bx = c + 90 * u * Math.cos(a), by = cy + 90 * u * Math.sin(a);
      const bg = cx.createRadialGradient(bx - 1 * u, by - 1 * u, 0, bx, by, 4 * u); bg.addColorStop(0, '#fff'); bg.addColorStop(1, col(.8, 30));
      cx.fillStyle = bg; cx.beginPath(); cx.arc(bx, by, 3.4 * u, 0, TAU); cx.fill(); }
    // chamber glow
    const mode = crystalMode();
    const hueOf = m => m === 'up' ? 145 : m === 'down' ? 352 : null;
    const glowCol = (a, m) => { const h = hueOf(m); return h === null ? col(a) : 'hsla(' + h + ',100%,60%,' + a + ')'; };
    gemFlash *= .94; const pulse = (mode ? (.75 + .25 * Math.sin(t * .006)) : (.85 + .15 * Math.sin(t * .002))) * (1 + gemFlash * .7);
    const halo = (m) => { const g = cx.createRadialGradient(c, cy, 0, c, cy, 86 * u); g.addColorStop(0, glowCol(.55 * pulse, m)); g.addColorStop(.6, glowCol(.15, m)); g.addColorStop(1, glowCol(0, m)); return g; };
    if (mode === 'split') {
      cx.save(); cx.beginPath(); cx.rect(0, 0, c, W); cx.clip(); cx.fillStyle = halo('up'); cx.beginPath(); cx.arc(c, cy, 86 * u, 0, TAU); cx.fill(); cx.restore();
      cx.save(); cx.beginPath(); cx.rect(c, 0, c, W); cx.clip(); cx.fillStyle = halo('down'); cx.beginPath(); cx.arc(c, cy, 86 * u, 0, TAU); cx.fill(); cx.restore();
    } else { cx.fillStyle = halo(mode); cx.beginPath(); cx.arc(c, cy, 86 * u, 0, TAU); cx.fill(); }
    // crystal
    const rot = reduce ? .4 : t * .0005, bob = reduce ? 0 : Math.sin(t * .0015) * 3 * u;
    const fillFor = m => l => { const h = hueOf(m); return h === null ? (white ? 'hsla(205,40%,' + (40 + 50 * l) + '%,.92)' : 'hsla(' + hue + ',100%,' + (28 + 50 * l) + '%,.92)') : 'hsla(' + h + ',100%,' + (25 + 45 * l) + '%,.94)'; };
    if (!reduce) orbits(c, cy + bob, 46 * u, t, false);
    cx.shadowColor = reportOn() ? 'hsla(265,50%,35%,.7)' : glowCol(1, mode === 'split' ? '' : mode); cx.shadowBlur = 30 * u;
    if (mode === 'split' && !reportOn()) {
      cx.save(); cx.beginPath(); cx.rect(0, 0, c, W); cx.clip(); gem(c, cy + bob, 46 * u, rot, fillFor('up'), t); cx.restore();
      cx.save(); cx.beginPath(); cx.rect(c, 0, c, W); cx.clip(); gem(c, cy + bob, 46 * u, rot, fillFor('down'), t); cx.restore();
      cx.strokeStyle = 'rgba(255,255,255,.7)'; cx.lineWidth = 1.5 * u; cx.beginPath(); cx.moveTo(c, cy - 60 * u + bob); cx.lineTo(c, cy + 50 * u + bob); cx.stroke();
    } else gem(c, cy + bob, 46 * u, rot, reportOn() ? (l => 'hsla(250,18%,' + (2 + 13 * l) + '%,.98)') : fillFor(mode), t);
    if (!reduce) orbits(c, cy + bob, 46 * u, t, true);
    cx.shadowBlur = 0;
    rings('front');
    // sparkle
    const sp = (Math.sin(t * .003) + 1) / 2; cx.fillStyle = 'rgba(255,255,255,' + (.3 + .6 * sp) + ')';
    cx.beginPath(); cx.arc(c - 14 * u, cy - 30 * u + bob, 2.2 * u, 0, TAU); cx.fill();
    // connectors to buttons
    cx.strokeStyle = col(.28); cx.lineWidth = 1 * u;
    BTNS.forEach(b => { const a = b.ang, r = b.r / 100 * 540; cx.beginPath(); cx.moveTo(c + 150 * u * Math.cos(a), cy + 150 * u * Math.sin(a)); cx.lineTo(c + (r - 50) * u * Math.cos(a), cy + (r - 50) * u * Math.sin(a)); cx.stroke(); });
  }

  /* ---------- gear buttons (move inward with use) ---------- */
  const ICONS = {
    talk: '<path d="M4 6h16v10H10l-5 4v-4H4z"/>',
    market: '<path d="M3 20h18M4 16l5-5 4 3 7-8"/><path d="M16 6h4v4"/>',
    keiba: '<path d="M6 20c1-5 3-8 6-9l-1-4 3 2 2-3 1 4c2 1 3 3 3 6l-2 1-2-2-2 2v3"/>',
    tasks: '<rect x="5" y="4" width="14" height="17" rx="2"/><path d="M8 10l2 2 4-4M8 16h8"/>',
    memory: '<circle cx="12" cy="12" r="2.5"/><circle cx="5" cy="6" r="1.6"/><circle cx="19" cy="6" r="1.6"/><circle cx="6" cy="19" r="1.6"/><circle cx="18" cy="18" r="1.6"/><path d="M6.3 7.2l4 3.3M17.7 7.2l-3.9 3.3M7.2 17.8l3.2-3.8M16.8 16.8l-3-2.9"/>',
    forest: '<path d="M12 3l-6 9h4l-6 8h16l-6-8h4z"/>',
    room: '<path d="M4 20V9l8-5 8 5v11"/><path d="M9 20v-6h6v6"/>',
    sylph: '<path d="M4 14c4-6 10-8 16-7c-3 5-9 9-16 7z"/><path d="M4 14c5-1 9-3 12-6"/><path d="M3 19c4-2 8-2 12 0M7 22c3-1 6-1 9 0"/>',
    hollow: '<path d="M9 3v7c0 3-3 5-6 7M15 3v7c0 3 3 5 6 7M5 21c2-2 4-3 7-3s5 1 7 3"/><ellipse cx="12" cy="13" rx="2" ry="2.6"/>'
  };
  const LABELS = [['talk', 'MUMEI'], ['market', 'MARKET'], ['keiba', 'RACING'], ['sylph', 'SYLPH'], ['memory', 'MEMORY'], ['forest', 'FOREST'], ['room', 'ROOM'], ['hollow', 'HOLLOW']];
  const RING_LINKS = { room: 'https://claude.ai/artifact/22pniu2SQHD1qxZVSzxKwy', hollow: 'https://claude.ai/artifact/5iLgWWpJ2cL8b1sSC65taH', sylph: 'https://claude.ai/artifact/5iLgWWpJ2cL8b1sSC65taH#sylph' }; // v3.65/3.67: ring buttons that go to the two rooms (finished work / ideas)
  const BTNS = [];
  let usage = load('fineri.usage', {});
  const gearPath = (() => { const n = 16, pts = []; for (let i = 0; i < n * 4; i++) { const k = i % 4, a = (Math.floor(i / 4) + [0, .12, .4, .52][k]) / n * TAU, r = (k === 1 || k === 2) ? 50 : 44; pts.push((50 + r * Math.cos(a)).toFixed(2) + '% ' + (50 + r * Math.sin(a)).toFixed(2) + '%'); } return 'polygon(' + pts.join(',') + ')'; })();
  const stage = $('stage');
  LABELS.forEach(([key, label], i) => {
    const b = document.createElement('button'); b.type = 'button'; b.className = 'gbtn'; if (RING_LINKS[key]) b.dataset.href = RING_LINKS[key]; else b.dataset.open = key; b.setAttribute('aria-label', label); if (label.length >= 6) b.classList.add('long');
    b.innerHTML = '<span class="gear" style="clip-path:' + gearPath + ';-webkit-clip-path:' + gearPath + '"></span><span class="rim"></span><span class="face"><svg viewBox="0 0 24 24">' + ICONS[key] + '</svg><span>' + label + '</span></span>';
    stage.append(b); BTNS.push({ el: b, key, ang: i * TAU / LABELS.length - Math.PI / 2, r: 41 });
  });
  document.querySelectorAll('.dock button > i').forEach(i => { i.classList.add('mini'); const svg = i.innerHTML;
    i.innerHTML = '<span class="gear" style="clip-path:' + gearPath + ';-webkit-clip-path:' + gearPath + '"></span><span class="rim"></span><span class="face">' + svg + '</span>'; });
  function placeButtons() {
    const max = Math.max(1, ...LABELS.map(([k]) => usage[k] || 0));
    BTNS.forEach(b => { const u = (usage[b.key] || 0) / max; b.r = 41 - 7 * Math.sqrt(u);
      b.el.style.left = (50 + b.r * Math.cos(b.ang)) + '%'; b.el.style.top = (50 + b.r * Math.sin(b.ang)) + '%'; });
  }
  placeButtons();

  /* ---------- sheet ---------- */
  const sheet = $('sheet'), veil = $('veil');
  const TITLES = { talk: ['COMMS', '無名と話す'], market: ['MARKET', '相場'], trade: ['TRADE', 'トレード'], keiba: ['KEIBA', '競馬'], tasks: ['TASKS', 'やること'], memory: ['MEMORY', '記憶庫'], forest: ['FOREST', 'エルフの森'], games: ['GAMES', 'ゲーム'], data: ['FINERI DATA', 'fineriデータ'], help: ['SECRET MANUAL', '使い方'], updates: ['UPDATES', '更新履歴'] };
  // double exposure behind each page: the face, filled with a motif that matches the page's title
  const artCv = $('sheetArt'), faceImg = new Image(), forestImg = new Image(), nuImg = new Image();
  faceImg.src = 'bg-face.webp'; forestImg.src = 'forest.jpg'; nuImg.src = 'nu-honto.jpg';
  function rnd(seed) { return () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; }; }
  function motif(g, name, W, H, col) {
    const r = rnd(name.length * 7919 + 13); g.strokeStyle = col; g.fillStyle = col; g.lineWidth = Math.max(1.5, W / 220); g.shadowColor = col; g.shadowBlur = W / 60;
    const cover = im => { if (!im.complete || !im.naturalWidth) return; const s = Math.max(W / im.naturalWidth, H / im.naturalHeight); g.drawImage(im, (W - im.naturalWidth * s) / 2, (H - im.naturalHeight * s) / 2, im.naturalWidth * s, im.naturalHeight * s); };
    if (name === 'market' || name === 'trade') { // candlesticks over a rising/falling line
      const n = 22, cw = W / n; let p = H * .62;
      for (let i = 0; i < n; i++) { const o = p; p = Math.max(H * .25, Math.min(H * .8, p + (r() - .55) * H * .09)); const hi = Math.min(o, p) - r() * H * .05, lo = Math.max(o, p) + r() * H * .05, x = i * cw + cw / 2;
        g.globalAlpha = .9; g.beginPath(); g.moveTo(x, hi); g.lineTo(x, lo); g.stroke(); g.globalAlpha = o > p ? .9 : .45; g.fillRect(x - cw * .3, Math.min(o, p), cw * .6, Math.max(2, Math.abs(p - o))); }
      g.globalAlpha = .5; for (let y = 0; y < H; y += H / 12) { g.fillRect(0, y, W, 1); }
      if (name === 'trade') for (let i = 0; i < 18; i++) { g.globalAlpha = .35; g.fillRect(W - r() * W * .35, H * .1 + i * H * .045, W, H * .03); }
    } else if (name === 'keiba') { // turf: oval rails and speed lines
      g.globalAlpha = .8; for (let i = 0; i < 7; i++) { g.beginPath(); g.ellipse(W / 2, H * .6, W * (.3 + i * .07), H * (.16 + i * .04), -.15, 0, TAU); g.stroke(); }
      for (let i = 0; i < 40; i++) { const y = r() * H, x = r() * W; g.globalAlpha = .3 + r() * .5; g.fillRect(x, y, W * (.1 + r() * .3), Math.max(1, H / 500)); }
    } else if (name === 'memory') { // synapse web
      const P = Array.from({ length: 60 }, () => [r() * W, r() * H]); g.globalAlpha = .5;
      P.forEach((a, i) => P.slice(i + 1).forEach(b => { if (Math.hypot(a[0] - b[0], a[1] - b[1]) < W * .2) { g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(b[0], b[1]); g.stroke(); } }));
      g.globalAlpha = 1; P.forEach(a => { g.beginPath(); g.arc(a[0], a[1], W / 160, 0, TAU); g.fill(); });
    } else if (name === 'tasks') { // circuit board
      g.globalAlpha = .7; for (let i = 0; i < 70; i++) { let x = Math.round(r() * 24) * W / 24, y = Math.round(r() * 40) * H / 40; g.beginPath(); g.moveTo(x, y);
        for (let k = 0; k < 4; k++) { if (r() < .5) x += (r() < .5 ? -1 : 1) * W / 12; else y += (r() < .5 ? -1 : 1) * H / 20; g.lineTo(x, y); } g.stroke(); g.fillRect(x - 2, y - 2, 4, 4); }
    } else if (name === 'games') { // voxel blocks
      const s = W / 14; for (let i = 0; i < 90; i++) { const x = Math.floor(r() * 15) * s, y = Math.floor(r() * (H / s)) * s; g.globalAlpha = .2 + r() * .6; g.strokeRect(x + 2, y + 2, s - 4, s - 4); if (r() < .3) g.fillRect(x + 4, y + 4, s - 8, s - 8); }
    } else if (name === 'forest') { g.globalAlpha = 1; cover(forestImg);
    } else if (name === 'talk') { g.globalAlpha = 1; cover(nuImg); g.globalAlpha = .6; for (let i = 0; i < 9; i++) { g.beginPath(); g.arc(W / 2, H * .45, W * (.1 + i * .08), 0, TAU); g.stroke(); }
    } else { // updates: falling hex columns
      g.font = (W / 34) + 'px monospace'; for (let c = 0; c < 26; c++) for (let k = 0; k < 40; k++) { if (r() < .4) continue; g.globalAlpha = r() * .8; g.fillText((r() * 256 | 0).toString(16).padStart(2, '0'), c * W / 26, k * H / 40); }
    }
    g.globalAlpha = 1; g.shadowBlur = 0;
  }
  function drawArt(name) {
    const d = Math.min(2, devicePixelRatio || 1), W = artCv.clientWidth * d, H = artCv.clientHeight * d; if (!W || !H) return;
    artCv.width = W; artCv.height = H; const g = artCv.getContext('2d'), c = getComputedStyle(document.documentElement).getPropertyValue('--c').trim() || '#6cf';
    // 1) the motif, 2) cut to the face's shape, 3) the face itself faintly on top (screen)
    motif(g, name, W, H, c);
    if (faceImg.complete && faceImg.naturalWidth) { const s = Math.max(W / faceImg.naturalWidth, H * .9 / faceImg.naturalHeight), fw = faceImg.naturalWidth * s, fh = faceImg.naturalHeight * s, fx = (W - fw) / 2, fy = H * .02;
      g.globalCompositeOperation = 'destination-in'; g.drawImage(faceImg, fx, fy, fw, fh);
      g.globalCompositeOperation = 'screen'; g.globalAlpha = .4; g.drawImage(faceImg, fx, fy, fw, fh); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over'; }
  }
  let lastFocus = null;
  function openMod(name, from) {
    lastFocus = from || null;
    document.querySelectorAll('.mod').forEach(m => { m.hidden = m.dataset.mod !== name; });
    $('sheetEn').textContent = TITLES[name][0]; $('sheetJa').textContent = TITLES[name][1];
    sheet.classList.add('open'); veil.classList.add('open'); requestAnimationFrame(() => drawArt(name)); if (!matchMedia('(pointer: coarse)').matches) $('closeBtn').focus({ preventScroll: true }); // on a phone, focusing made iOS nudge the page
    if (TITLES[name] && name !== 'updates') { usage[name] = (usage[name] || 0) + 1; save('fineri.usage', usage); setTimeout(placeButtons, 400); }
  }
  let openedBy = null;
  function closeNow() { sheet.classList.remove('open', 'crt-off'); veil.classList.remove('open'); if (lastFocus) lastFocus.focus({ preventScroll: true, focusVisible: false }); }
  function closeMod() {
    const by = openedBy; openedBy = null;
    if (reduce || !by) { closeNow(); return; }
    if (by === 'glitch') { // the page cuts out like an old screen switching off
      sheet.classList.add('crt-off'); veil.classList.remove('open'); setTimeout(closeNow, 340); return; }
    // the button comes back from the screen and slams into its place
    const b = by, r = b.getBoundingClientRect(), dx = innerWidth / 2 - (r.left + r.width / 2), dy = innerHeight / 2 - (r.top + r.height / 2), k = Math.max(innerWidth, innerHeight) / r.width * 1.6;
    sheet.style.transition = 'opacity .12s'; closeNow(); setTimeout(() => { sheet.style.transition = ''; }, 200);
    b.classList.add('flying'); b.style.zIndex = 50;
    const hw = b.offsetWidth / 2, hh = b.offsetHeight / 2;
    const an = b.animate([{ transform: 'translate(' + (dx - hw) + 'px, ' + (dy - hh) + 'px) scale(' + k + ')' }, { transform: 'translate(' + -hw + 'px, ' + -hh + 'px) scale(1)' }],
      { duration: 420, easing: 'cubic-bezier(.55,0,.6,1)' });
    an.onfinish = () => { b.classList.remove('flying'); b.style.zIndex = '';
      b.animate([{ transform: 'translate(-50%, -50%) scale(.86)' }, { transform: 'translate(-50%, -50%) scale(1.06)', offset: .45 }, { transform: 'translate(-50%, -50%) scale(1)' }], { duration: 260, easing: 'ease-out' }); };
  }
  document.addEventListener('click', e => {
    const o = e.target.closest('[data-open]');
    const rg = e.target.closest('.gbtn[data-href]'); if (rg) { const rk = rg.dataset.open || [...Object.keys(RING_LINKS)].find(k => RING_LINKS[k] === rg.dataset.href); usage[rk] = (usage[rk] || 0) + 1; save('fineri.usage', usage); if (reduce) goRoom(rg.dataset.href); else zoomOpen(rg); return; }
    if (o && o.classList.contains('gbtn') && !reduce) { zoomOpen(o); return; }
    if (o && o.closest('.dock')) { glitch(() => { openMod(o.dataset.open, o); openedBy = 'glitch'; }); return; }
    if (o) { openMod(o.dataset.open, o); return; }
    const h = e.target.closest('[data-href]'); if (h) { const go = () => { location.href = h.dataset.href; }; h.closest('.dock') ? glitch(go) : go(); }
  });
  // dock buttons: signal noise tears across the screen, then the page cuts in
  const glCv = document.createElement('canvas'); glCv.id = 'glitch'; glCv.setAttribute('aria-hidden', 'true'); document.body.append(glCv);
  let glitching = false;
  function glitch(done) {
    if (reduce) { done(); return; }
    if (glitching) return; glitching = true;
    const w = 96, h = Math.round(96 * innerHeight / innerWidth); glCv.width = w; glCv.height = h;
    const g = glCv.getContext('2d'), img = g.createImageData(w, h), hue = getComputedStyle(document.documentElement).getPropertyValue('--h');
    document.body.classList.add('glitching'); const t0 = performance.now(); let fired = false;
    (function step() {
      const e = performance.now() - t0, k = e < 60 ? e / 60 : 1 - (e - 60) / 80;
      for (let i = 0; i < img.data.length; i += 4) { const v = Math.random() * 255 * (Math.random() < .5 ? 1 : .35); img.data[i] = v * .55; img.data[i + 1] = v * .85; img.data[i + 2] = v; img.data[i + 3] = 255 * Math.max(0, k) * .55; }
      g.putImageData(img, 0, 0);
      for (let i = 0; i < 6; i++) { const y = Math.random() * h, bh = 1 + Math.random() * 4;
        g.fillStyle = ['hsla(' + hue + ',100%,60%,.8)', 'rgba(255,40,80,.6)', 'rgba(255,255,255,.7)', 'rgba(0,0,0,.8)'][i % 4];
        g.fillRect(Math.random() * w * .4 - w * .2, y, w * (.5 + Math.random()), bh); }
      document.body.style.setProperty('--gx', ((Math.random() - .5) * 14 * Math.max(0, k)).toFixed(1) + 'px');
      if (e > 55 && !fired) { fired = true; done(); }
      if (e < 140) requestAnimationFrame(step);
      else { g.clearRect(0, 0, w, h); document.body.classList.remove('glitching'); document.body.style.removeProperty('--gx'); glitching = false; }
    })();
  }
  // press a round button: it flies to the centre and grows until it fills the screen, then the page opens
  // v3.69: on iPhone, a claude.ai link opened in place jumps into the Claude app (to the last chat), not the room page.
  // Open the room in Safari's own sheet instead; fall back to the old way if that is blocked.
  function goRoom(url) { let w = null; try { w = window.open(url, '_blank'); } catch (e) {} if (!w) location.href = url; }
  let zooming = false;
  function zoomOpen(b) {
    if (zooming) return; zooming = true;
    const r = b.getBoundingClientRect(), dx = innerWidth / 2 - (r.left + r.width / 2), dy = innerHeight / 2 - (r.top + r.height / 2);
    const k = Math.max(innerWidth, innerHeight) / r.width * 1.6;
    b.style.zIndex = 50; b.classList.add('flying'); b.style.transition = 'transform .5s cubic-bezier(.5,0,.75,0), opacity .12s ease-in .38s';
    b.style.transform = 'translate(calc(-50% + ' + dx + 'px), calc(-50% + ' + dy + 'px)) scale(' + k + ')'; b.style.opacity = '0';
    document.body.classList.add('zooming');
    setTimeout(() => { if (b.dataset.href) { goRoom(b.dataset.href); setTimeout(() => { b.style.transition = 'none'; b.style.transform = ''; b.style.opacity = ''; b.style.zIndex = ''; b.classList.remove('flying'); document.body.classList.remove('zooming'); zooming = false; requestAnimationFrame(() => { b.style.transition = ''; }); }, 600); return; }
      openMod(b.dataset.open, b); openedBy = b;
      b.style.transition = 'none'; b.style.transform = ''; b.style.opacity = ''; b.style.zIndex = ''; b.classList.remove('flying');
      requestAnimationFrame(() => { b.style.transition = ''; document.body.classList.remove('zooming'); zooming = false; }); }, 480);
  }
  $('closeBtn').addEventListener('click', closeMod); veil.addEventListener('click', closeMod);
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && sheet.classList.contains('open')) closeMod(); });

  // TradingView: call the app directly; if it doesn't come up, fall back to the chart page
  { const tv = $('tvLink'); if (tv) tv.addEventListener('click', e => { e.preventDefault(); const t0 = Date.now();
      location.href = 'tradingview://';
      setTimeout(() => { if (!document.hidden && Date.now() - t0 < 2500) window.open(tv.href, '_blank', 'noopener'); }, 1200); }); }
  /* ---------- memos, tasks ---------- */
  ['memo-market', 'memo-keiba'].forEach(id => { const el = $(id); if (!el) return; el.value = load('fineri.' + id, ''); el.addEventListener('input', () => save('fineri.' + id, el.value)); });
  let tasks = load('fineri.tasks', [{ id: 't1', text: '例: 週末の重賞をチェック', done: false }]);
  function renderTasks() {
    const ul = $('tasks'); ul.textContent = '';
    tasks.slice().sort((a, b) => a.done - b.done).forEach(t => {
      const li = document.createElement('li'); if (t.done) li.className = 'done';
      const cb = document.createElement('input'); cb.type = 'checkbox'; cb.checked = t.done; cb.id = 'task-' + t.id; cb.setAttribute('aria-label', t.text);
      cb.addEventListener('change', () => { t.done = cb.checked; save('fineri.tasks', tasks); renderTasks(); if (cb.checked) nuSay('やったね！'); });
      const sp = document.createElement('span'); sp.textContent = t.text;
      const del = document.createElement('button'); del.type = 'button'; del.className = 'ghost'; del.textContent = '消す';
      del.addEventListener('click', () => { tasks = tasks.filter(x => x !== t); save('fineri.tasks', tasks); renderTasks(); });
      li.append(cb, sp, del); ul.append(li);
    });
    $('iTasks').textContent = tasks.filter(t => !t.done).length + ' OPEN';
  }
  $('addTask').addEventListener('submit', e => { e.preventDefault(); const v = $('newTask').value.trim(); if (!v) return; tasks.push({ id: 't' + Date.now(), text: v, done: false }); save('fineri.tasks', tasks); $('newTask').value = ''; renderTasks(); });
  renderTasks();

  /* ---------- changelog + refresh ---------- */
  $('ver').textContent = VERSION; $('ver2').textContent = VERSION;

  async function hardRefresh(btn) {
    btn.disabled = true;
    try { if ('caches' in window) { const ks = await caches.keys(); await Promise.all(ks.map(k => caches.delete(k))); }
      if (navigator.serviceWorker) { const rs = await navigator.serviceWorker.getRegistrations(); await Promise.all(rs.map(r => r.update().catch(() => {}))); } } catch (e) {}
    location.replace(location.pathname + '?r=' + Date.now());
  }
  ['refreshBtn', 'refreshBtn2', 'refreshBtn3'].forEach(id => { const b = $(id); if (b) b.addEventListener('click', e => hardRefresh(e.currentTarget)); });
  document.querySelectorAll('[data-test]').forEach(b => b.addEventListener('click', () => { signal.test = b.dataset.test === '' ? null : b.dataset.test; $('gemBtn').classList.toggle('on', reportOn()); closeMod(); }));

  /* ---------- the fox ---------- */
  const nu = $('nu'), say = $('nuSay'); let realUntil = 0, sayTimer = 0;
  function nuSay(text, ms) { say.textContent = text; say.classList.add('show'); clearTimeout(sayTimer); sayTimer = setTimeout(() => say.classList.remove('show'), ms || 2600); }
  function nuClock(n) { const h = n.getUTCHours(); nu.classList.toggle('is-real', h === 12 || Date.now() < realUntil); }
  // Anglo (the face) closes her eyes during breaks: 10:00-10:15, 12:00-13:00, 15:00-15:15 JST
  const BREAKS = [[600, 615], [720, 780], [900, 915]];
  function faceEyes() { const n = jst(), m = n.getUTCHours() * 60 + n.getUTCMinutes();
    document.body.classList.toggle('eyes-shut', BREAKS.some(([a, b]) => m >= a && m < b)); }
  faceEyes(); setInterval(faceEyes, 20e3);
  nu.addEventListener('click', () => { realUntil = Date.now() + 6000; nuClock(jst()); nuSay(jst().getUTCHours() === 12 ? 'お昼はこの姿でいるね' : '……ちょっとだけ、本当の姿'); });
  const lines = ['きゅー', '森の見回り中', '……（しっぽふりふり）', 'fineri、あそぼ', 'ねむい……'];
  (function idle() { if (!reduce && !sheet.classList.contains('open')) { nu.classList.remove('glitch'); void nu.offsetWidth; nu.classList.add('glitch'); if (Math.random() < .4) nuSay(lines[(Math.random() * lines.length) | 0]); } setTimeout(idle, 8000 + Math.random() * 9000); })();
  const h0 = jst().getUTCHours();
  setTimeout(() => nuSay(h0 < 5 ? 'まだ起きてるの？' : h0 < 11 ? 'おはよ' : h0 < 18 ? 'おかえり' : 'おつかれ'), 1200);

  /* ---------- markets ---------- */
  const fmtPct = v => (v > 0 ? '+' : '') + v.toFixed(2) + '%';
  function show(idInfo, idSheetV, idSheetC, price, pct, unit) {
    const cls = pct >= 0 ? 'up' : 'down';
    $(idInfo).innerHTML = ''; const s = document.createElement('span'); s.className = cls; s.textContent = fmtPct(pct) + ' /1h'; $(idInfo).append(s);
    $(idSheetV).textContent = unit + Math.round(price).toLocaleString('ja-JP'); $(idSheetC).textContent = fmtPct(pct); $(idSheetC).className = cls;
  }
  // weekly market report: the market thread pushes only a timestamp (data/report.json) to this public repo.
  // An unseen report turns the crystal black; tapping it opens the private note in the vault.
  const REPORT_NOTE = 'obsidian://open?vault=fineri-vault&file=' + encodeURIComponent('95_Panel/d3');
  function reportSeen() { try { return localStorage.getItem('fineri.reportSeen'); } catch (e) { return null; } }
  function reportOn() { return signal.test === 'report' || (!!signal.report && signal.report !== reportSeen()); }
  async function report() {
    try { const r = await fetch('https://raw.githubusercontent.com/yosizoueri-blip/fineri-panel/data/report.json?t=' + Date.now(), { cache: 'no-store' });
      const j = await r.json(); signal.report = j.at || null; } catch (e) {}
    $('gemBtn').classList.toggle('on', reportOn());
  }
  // forest chat cue: the shinra thread writes only {"on":true|false} to main/elf.json (no names, no text).
  async function elf() {
    try { const r = await fetch('https://raw.githubusercontent.com/yosizoueri-blip/fineri-panel/main/elf.json?t=' + Date.now(), { cache: 'no-store' });
      const j = await r.json(); signal.elf = !!j.on; } catch (e) {}
  }
  elf(); setInterval(elf, 3 * 60e3);
  $('gemBtn').addEventListener('click', () => {
    if (!reportOn()) return;
    try { if (signal.report) localStorage.setItem('fineri.reportSeen', signal.report); } catch (e) {}
    if (signal.test === 'report') signal.test = null;
    $('gemBtn').classList.remove('on');
    location.href = REPORT_NOTE;
  });
  async function btc() {
    try {
      const r = await fetch('https://api.coingecko.com/api/v3/coins/bitcoin/market_chart?vs_currency=usd&days=1', { cache: 'no-store' });
      const j = await r.json(); const p = j.prices; const last = p[p.length - 1]; const target = last[0] - 3600e3;
      let prev = p[0]; for (const q of p) { if (q[0] <= target) prev = q; else break; }
      const pct = (last[1] / prev[1] - 1) * 100; signal.btc = pct; signal.btcPrice = last[1]; show('iBtc', 'mBtc', 'mBtcC', last[1], pct, '$');
      const sp = p.slice(-72).filter((_, i) => i % 3 === 0).map(q => q[1]); dq('qBTC', '$' + Math.round(last[1]).toLocaleString('en-US'), pct, sp);
    } catch (e) { $('iBtc').textContent = '取得できず'; }
  }
  async function nikkei() {
    try {
      const r = await fetch('https://raw.githubusercontent.com/yosizoueri-blip/fineri-panel/data/market.json?t=' + Date.now(), { cache: 'no-store' });
      const j = await r.json(); const n = j.nikkei; if (!n || !n.price) throw 0;
      signal.nk = n.age_min <= 90 ? n.change_1h : 0; signal.nkPrice = n.price; signal.nkPct = n.change_1h;
      show('iNk', 'mNk', 'mNkC', n.price, n.change_1h, '');
      dq('qN225', Math.round(n.price).toLocaleString('en-US'), n.change_1h, n.spark, n.market_open === false);
      const k = j.kioxia; if (k && k.price) dq('qKIOX', '¥' + Math.round(k.price).toLocaleString('en-US'), k.change_1h, k.spark, k.market_open === false);
      const x = j.spacex; if (x && x.price) dq('qSPX', '$' + x.price.toFixed(2), x.change_1h, x.spark, x.market_open === false); else dq('qSPX', 'PRE-IPO', null, null);
      if (n.market_open === false) { const s = document.createElement('span'); s.textContent = ' 休場'; s.style.color = 'var(--mut)'; $('iNk').append(s); }
    } catch (e) { $('iNk').textContent = '準備中'; }
  }
  function dq(id, price, pct, spark, closed) {
    const row = $(id); if (!row) return;
    row.querySelector('.p').textContent = price;
    const c = row.querySelector('.c');
    if (pct === null || pct === undefined) { c.textContent = '—'; c.className = 'c'; }
    else { c.textContent = (pct >= 0 ? '+' : '') + pct.toFixed(2) + '%' + (closed ? ' CL' : ''); c.className = 'c ' + (pct >= 0 ? 'up' : 'down'); }
    const pl = row.querySelector('polyline');
    if (spark && spark.length > 1) { const lo = Math.min(...spark), hi = Math.max(...spark), r = hi - lo || 1;
      pl.setAttribute('points', spark.map((v, i) => (i / (spark.length - 1) * 40).toFixed(1) + ',' + (9.5 - (v - lo) / r * 9).toFixed(1)).join(' ')); }
    else pl.setAttribute('points', '0,5 40,5');
  }
  /* notices (notices.json): title + date only, no amounts. 14 days before: SYS glows amber, STATUS says NOTICE */
  fetch('notices.json?t=' + Date.now(), { cache: 'no-store' }).then(r => r.json()).then(j => {
    const n = jst(), today = Date.UTC(n.getUTCFullYear(), n.getUTCMonth(), n.getUTCDate());
    const list = (j.notices || []).map(x => ({ ...x, d: x.date ? Math.round((Date.parse(x.date) - today) / 864e5) : 9999 })).filter(x => x.d >= -3).sort((a, b) => a.d - b.d);
    if (!list.length) return;
    const box = $('noteList'); box.innerHTML = '';
    list.forEach(x => { const t = new Date(Date.parse(x.date)), ok = /^https:\/\/claude\.ai\//.test(x.link || ''), c = document.createElement(ok ? 'a' : 'div'); c.className = 'note' + (x.d <= 14 ? ' near' : '');
      if (ok) { c.href = x.link; c.target = '_blank'; c.rel = 'noopener'; }
      c.innerHTML = '<div class="note-d"><b></b><span></span></div><div class="note-t"><h3></h3><p></p><em></em></div>';
      if (ok) c.querySelector('em').textContent = 'THREAD ↗ ' + (x.thread || '');
      const pj = document.createElement('a'); pj.className = 'note-pj'; pj.href = 'https://claude.ai/code/project/chan_01NB255fjZpWAUx6aa11SZ5B'; pj.target = '_blank'; pj.rel = 'noopener'; pj.textContent = 'PROJECT ↗ プロジェクトを開く';
      c.querySelector('b').textContent = x.date ? pad(t.getUTCMonth() + 1) + '.' + pad(t.getUTCDate()) : 'ANY';
      c.querySelector('span').textContent = !x.date ? 'いつでも' : x.d > 0 ? 'あと' + x.d + '日' : x.d === 0 ? '今日' : '過ぎた';
      c.querySelector('h3').textContent = x.title; c.querySelector('p').textContent = x.sub || ''; box.append(c); if (ok) box.append(pj); });
    $('notes').hidden = false;
    const near = list.filter(x => x.d <= 14);
    if (near.length) { $('iStat').textContent = 'NOTICE ' + near.length; $('iStat').className = 'warn'; $('iStat').dataset.open = 'data'; $('iStat').style.cursor = 'pointer';
      document.querySelectorAll('.dp-sys').forEach(e => e.classList.add('notice')); }
  }).catch(() => {});
  /* today's pick (picks.json): race, bet type and horses; buying stays manual */
  fetch('picks.json?t=' + Date.now(), { cache: 'no-store' }).then(r => r.json()).then(p => {
    const n = jst(), today = n.getUTCFullYear() + '-' + pad(n.getUTCMonth() + 1) + '-' + pad(n.getUTCDate());
    if (!p || p.date !== today || !Array.isArray(p.horses) || !p.horses.length) return;
    const k = p.horses.length, pts = /三連単/.test(p.type) ? k * (k - 1) * (k - 2) : /三連複/.test(p.type) ? k * (k - 1) * (k - 2) / 6 : /馬単/.test(p.type) ? k * (k - 1) : k * (k - 1) / 2;
    $('pickRace').textContent = p.race; $('pickType').textContent = p.type;
    const hb = $('pickHorses'); hb.innerHTML = ''; p.horses.forEach(x => { const s = document.createElement('span'); s.textContent = x; hb.append(s); });
    $('pickSum').textContent = pts + '点 × ' + p.unit + '円 = ' + (pts * p.unit).toLocaleString('ja-JP') + '円';
    if (p.roman) { $('pickRoman').hidden = false; $('pickRoman').textContent = 'ロマン: ' + p.roman; }
    $('pickCopy').addEventListener('click', async () => { const txt = p.race + ' ' + p.type + ' ' + p.horses.join('-') + ' 各' + p.unit + '円（' + pts + '点）';
      try { await navigator.clipboard.writeText(txt); $('pickCopy').textContent = 'コピーした'; } catch (e) { $('pickCopy').textContent = txt; } });
    $('pick').hidden = false;
  }).catch(() => {});
  /* races: graded races of the coming week (next Monday → Sunday) */
  fetch('races.json', { cache: 'no-store' }).then(r => r.json()).then(j => {
    const n = jst(), day = n.getUTCDay(), today = Date.UTC(n.getUTCFullYear(), n.getUTCMonth(), n.getUTCDate());
    const mon = today + ((8 - day) % 7 || 7) * 864e5, sun = mon + 6 * 864e5;
    let list = j.races.filter(r => { const t = Date.parse(r.date); return t >= mon && t <= sun; });
    if (!list.length) list = j.races.filter(r => Date.parse(r.date) >= today).slice(0, 3);
    window.fineriRaces = list; const box = $('raceList'); box.innerHTML = '';
    list.slice(0, 4).forEach(r => { const d = new Date(Date.parse(r.date)), row = document.createElement('div'); row.className = 'row';
      row.innerHTML = '<span class="g' + r.grade.slice(1) + '"></span><b></b><span class="n"></span>';
      row.children[0].textContent = r.grade; row.children[1].textContent = pad(d.getUTCMonth() + 1) + '.' + pad(d.getUTCDate()); row.children[2].textContent = r.name;
      row.children[1].style.minWidth = '30px'; row.title = r.course; box.append(row); });
  }).catch(() => {});
  /* meaningless-but-alive telemetry */


  /* ---------- voice: the panel reads a short briefing aloud (browser speech, free, nothing leaves the device) ---------- */
  { const vb = $('voiceBtn'); const synth = window.speechSynthesis;
    if (!vb || !synth) { if (vb) vb.hidden = true; } else {
      const JWX = { 0: '晴れ', 1: '晴れ', 2: '晴れ時々くもり', 3: 'くもり' };
      const wxJa = c => JWX[c] || (c <= 48 ? '霧' : c <= 67 ? '雨' : c <= 77 ? '雪' : c <= 82 ? 'にわか雨' : '雷雨');
      const pctJa = p => (p >= 0 ? 'プラス' : 'マイナス') + Math.abs(p).toFixed(1) + 'パーセント';
      const pickVoice = w => { const vs = synth.getVoices().filter(v => /^ja/i.test(v.lang));
        const male = vs.find(v => /otoya|ichiro|keita|daichi|hattori|male|男性/i.test(v.name) && !/female|女性/i.test(v.name));
        const female = vs.find(v => /kyoko|nanami|haruka|ayumi|o-ren|female|女性/i.test(v.name));
        return (w === 'low' ? (male || female) : female) || vs[0] || null; };
      // two voices: 無名 (bright, casual) and a low, slow, formal voice
      const VOICES = { mumei: { pitch: 1.05, rate: 1.0 }, low: { pitch: .9, rate: .92 } };
      let who = (() => { try { const v = localStorage.getItem('fineri.voice'); return v === 'mumei' ? v : v ? 'low' : 'mumei'; } catch (e) { return 'mumei'; } })();
      const setWho = w => { who = w; try { localStorage.setItem('fineri.voice', w); } catch (e) {} vb.dataset.who = w === 'low' ? 'L' : 'M'; document.querySelectorAll('[data-voice]').forEach(b => b.classList.toggle('sel', b.dataset.voice === w)); };
      window.fineriSetVoice = setWho; setWho(who);
      document.querySelectorAll('[data-voice]').forEach(b => b.addEventListener('click', () => { setWho(b.dataset.voice); speakNow(who === 'low' ? '……ここからは私が報告する。' : '無名だよ。また私がしゃべるね。'); }));
      function lowVoice() {
        const n = jst(), h = n.getUTCHours(), m = n.getUTCMinutes();
        const p = [h < 5 ? '……まだ起きているのか、fineri。' : '報告。', '現在時刻、' + h + '時' + m + '分。'];
        if (wx.temp != null) p.push('東京、' + wxJa(wx.code) + '。気温' + Math.round(wx.temp) + '度。');
        if (signal.btcPrice) p.push('ビットコイン、' + Math.round(signal.btcPrice).toLocaleString('ja-JP') + 'ドル。一時間の変動、' + pctJa(signal.btc) + '。');
        if (signal.nkPrice) p.push('日経平均、' + Math.round(signal.nkPrice).toLocaleString('ja-JP') + '円。' + pctJa(signal.nkPct || 0) + '。');
        const open = (typeof tasks !== 'undefined' ? tasks.filter(t => !t.done).length : 0); p.push(open ? '未完了の任務、' + open + '件。' : '任務、すべて完了。');
        const rc = window.fineriRaces && window.fineriRaces[0]; if (rc) p.push('次の重賞、' + rc.name + '。');
        if (reportOn()) p.push('相場の報告が届いている。宝石に触れよ。');
        p.push(h < 5 || h >= 23 ? '……眠れ、fineri。' : '以上だ。');
        return p.join('');
      }
      function speakNow(txt) { synth.cancel(); const u = new SpeechSynthesisUtterance(txt); u.lang = 'ja-JP'; const v = pickVoice(who); if (v) u.voice = v; Object.assign(u, VOICES[who]);
        u.onend = u.onerror = () => vb.classList.remove('on'); vb.classList.add('on'); synth.speak(u); }
      window.fineriSay = speakNow;
      function briefing() {
        if (who === 'low') return lowVoice();
        const n = jst(), h = n.getUTCHours(), m = n.getUTCMinutes();
        const hello = h < 5 ? 'まだ起きてるの？ fineri' : h < 11 ? 'おはよ、fineri' : h < 18 ? 'おかえり、fineri' : 'おつかれ、fineri';
        const parts = [hello + '。', '今、' + h + '時' + m + '分。'];
        if (wx.temp != null) parts.push('東京は' + wxJa(wx.code) + '、' + Math.round(wx.temp) + '度。');
        if (signal.btcPrice) parts.push('ビットコインは' + Math.round(signal.btcPrice).toLocaleString('ja-JP') + 'ドル、1時間で' + pctJa(signal.btc) + '。');
        if (signal.nkPrice) parts.push('日経平均は' + Math.round(signal.nkPrice).toLocaleString('ja-JP') + '円、' + pctJa(signal.nkPct || 0) + '。');
        const open = (typeof tasks !== 'undefined' ? tasks.filter(t => !t.done).length : 0); parts.push(open ? 'やることは' + open + '件残ってるよ。' : 'やることは全部終わってる。えらいじゃん。');
        const rc = window.fineriRaces && window.fineriRaces[0]; if (rc) parts.push('次の重賞は' + rc.name + '。');
        if (reportOn()) parts.push('あと、相場の報告が来てる。宝石を押して見てね。');
        parts.push(h < 5 || h >= 23 ? '……もう寝なよ。' : '以上、無名でした。');
        return parts.join('');
      }
      vb.addEventListener('click', () => {
        if (synth.speaking) { synth.cancel(); vb.classList.remove('on'); return; }
        speakNow(briefing());
      });
      synth.onvoiceschanged = () => {}; synth.getVoices();
    } }
  /* ---------- voice commands: say a word and the matching screen opens (browser speech recognition) ---------- */
  { const mb = $('micBtn'), SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!mb || !SR) { if (mb) mb.hidden = true; } else {
      const CMDS = [
        [/低い声/, () => { window.fineriSetVoice && window.fineriSetVoice('low'); say('……ここからは私が報告する。'); }],
        [/無名の声|むめいの声|ムメイの声|声.*戻/, () => { window.fineriSetVoice && window.fineriSetVoice('mumei'); say('無名だよ。また私がしゃべるね。'); }],
        [/閉じ|戻っ|もどっ|ホーム/, () => closeMod()],
        [/読み上げ|報告|ブリーフィング|状況|教えて/, () => $('voiceBtn') && $('voiceBtn').click()],
        [/トレード|取引|チャート/, 'market'], [/マーケット|相場|株|ビットコイン|日経/, 'market'],
        [/競馬|レース|けいば|重賞|レーシング/, 'keiba'], [/タスク|やること|予定/, 'tasks'],
        [/メモリー|記憶|メモ/, 'memory'], [/フォレスト|森/, 'forest'], [/むめい|無名|ムメイ|話/, 'talk'],
        [/データ/, 'data'], [/使い方|ヘルプ/, 'help'], [/ゲーム/, 'games'], [/更新|アップデート|履歴/, 'updates'],
        [/メモ帳|オブシディアン/, () => { location.href = 'obsidian://open'; }]];
      const say = txt => { if (window.fineriSay) window.fineriSay(txt); };
      let rec = null;
      mb.addEventListener('click', () => {
        if (rec) { rec.abort(); return; }
        rec = new SR(); rec.lang = 'ja-JP'; rec.interimResults = false; rec.maxAlternatives = 3;
        mb.classList.add('on');
        rec.onresult = e => { const alts = [...e.results[0]].map(a => a.transcript); const hit = CMDS.find(([re]) => alts.some(a => re.test(a)));
          if (!hit) { say('ごめん、聞き取れなかった。もう一回言って？'); return; }
          const act = hit[1]; if (typeof act === 'function') { act(); return; }
          closeMod(); const el = document.querySelector('.gbtn[data-open="' + act + '"]') || document.querySelector('[data-open="' + act + '"]'); if (el) setTimeout(() => el.click(), 120); };
        rec.onerror = e => { if (e.error === 'not-allowed' || e.error === 'service-not-allowed') say('マイクが使えないみたい。ブラウザの設定でマイクを許可してね。'); };
        rec.onend = () => { mb.classList.remove('on'); rec = null; };
        try { rec.start(); } catch (e) { mb.classList.remove('on'); rec = null; }
      });
    } }
  /* ---------- PC side columns: move the data panels out to the sides on big screens ---------- */
  { const mq = matchMedia('(min-width: 1100px) and (min-height: 601px), (orientation: landscape) and (max-height: 600px) and (min-width: 640px)'), L = document.querySelector('.pc-l'), Rr = document.querySelector('.pc-r');
    const plan = [['.dp-sys', L, 0], ['.dp-mkt', L, 1], ['.dp-race', L, 2], ['.dp-tel', Rr, 0], ['.dp-hex', Rr, 1]];
    const home = plan.map(([s]) => { const el = document.querySelector(s); return { el, parent: el.parentNode, next: el.nextSibling }; });
    const place = () => {
      if (mq.matches) plan.forEach(([, side, i], k) => { const el = home[k].el; side.insertBefore(el, side.children[i] || null); });
      else home.forEach(h => h.parent.insertBefore(h.el, h.next));
    };
    place(); mq.addEventListener('change', place);
    // phone held sideways: the clock goes to the top of the right console and the dock to the bottom of the left one,
    // so the gem can sit lower and the face's face shows
    const mqL = matchMedia('(orientation: landscape) and (max-height: 600px) and (min-width: 640px)');
    const moves = [['.info', Rr, 'start']].map(([s, side, at]) => { const el = document.querySelector(s); return { el, side, at, parent: el.parentNode, next: el.nextSibling }; });
    const placeL = () => moves.forEach(m => { if (mqL.matches || (m.at === 'start' && mq.matches)) { m.at === 'start' ? m.side.prepend(m.el) : m.side.append(m.el); } else if (m.el.parentNode !== m.parent) m.parent.insertBefore(m.el, m.next); });
    placeL(); mqL.addEventListener('change', placeL); mq.addEventListener('change', placeL);
    // decorative values for the PC-only panels
    const rnd = (a, b) => a + Math.random() * (b - a);
    const nb = $('xNetBars'), pb = $('xPowBars'); for (let i = 0; i < 24; i++) { nb.append(document.createElement('i')); pb.append(document.createElement('i')); }
    for (let i = 0; i < 60; i++) $('xHeat').append(document.createElement('i'));
    const sectors = ['NORTH GROVE', 'ELDER TREE', 'MOON LAKE', 'SPIRIT GATE', 'MIST VALLEY', 'CRYSTAL CAVE', 'OLD SHRINE', 'WIND RIDGE'];
    $('xScan').className = 'xscan'; $('xScan').innerHTML = sectors.map(s => '<div class="row"><b>' + s + '</b><span class="xmeter-bg"><i class="xmeter" style="width:0"></i></span><span class="xpct">0%</span></div>').join('');
    const words = ['SYNC', 'PING', 'SCAN', 'LINK', 'WARD', 'TRACE', 'BLOOM', 'ECHO'], log = $('xLog');
    const tick = () => { if (!mq.matches) return;
      $('xLat').textContent = rnd(8, 32).toFixed(1) + ' ms'; $('xPkt').textContent = Math.round(rnd(1200, 4800)) + ' /s'; $('xNode').textContent = Math.round(rnd(36, 42)) + ' / 42';
      $('xJit').textContent = rnd(.2, 3.8).toFixed(2) + ' ms'; $('xLoss').textContent = rnd(0, .4).toFixed(2) + ' %';
      $('xV').textContent = rnd(229, 241).toFixed(1) + ' V'; $('xF').textContent = rnd(59.9, 60.1).toFixed(2) + ' Hz';
      $('xHr').textContent = Math.round(rnd(64, 78)) + ' BPM'; $('xO2').textContent = Math.round(rnd(96, 99)) + ' %';
      $('xLa').textContent = (35.18 + rnd(-.002, .002)).toFixed(4) + ' N'; $('xLo').textContent = (136.97 + rnd(-.002, .002)).toFixed(4) + ' E';
      $('xAl').textContent = Math.round(rnd(48, 53)) + ' M'; $('xHd').textContent = String(Math.round(rnd(0, 359))).padStart(3, '0') + '°';
      $('xHeat').querySelectorAll('i').forEach(i => { if (Math.random() < .35) i.style.opacity = (.08 + Math.random() * .9).toFixed(2); });
      $('xMem').textContent = rnd(52, 71).toFixed(1) + ' %';
      $('xSec').textContent = 'S-' + String(Math.round(rnd(1, 12))).padStart(2, '0'); $('xWard').textContent = Math.round(rnd(94, 100)) + ' %';
      $('xPow').textContent = rnd(92, 99.9).toFixed(1) + ' %'; $('xTmp').textContent = rnd(31, 38).toFixed(1) + ' C'; $('xShd').textContent = rnd(80, 100).toFixed(0) + ' %';
      [nb, pb].forEach(b => b.querySelectorAll('i').forEach(i => i.style.height = rnd(3, 26) + 'px'));
      $('xScan').querySelectorAll('.row').forEach(r => { const v = Math.random() < .3 ? rnd(20, 100) : null; if (v === null) return; r.querySelector('.xmeter').style.width = v + '%'; r.querySelector('.xpct').textContent = Math.round(v) + '%'; });
      const n = jst(), ts = String(n.getUTCHours()).padStart(2, '0') + ':' + String(n.getUTCMinutes()).padStart(2, '0') + ':' + String(n.getUTCSeconds()).padStart(2, '0');
      const d = document.createElement('div'); d.textContent = ts + '  ' + words[Math.random() * words.length | 0] + ' ' + Math.floor(rnd(0, 65535)).toString(16).toUpperCase().padStart(4, '0') + '  OK';
      log.append(d); while (log.children.length > 40) log.firstChild.remove();
      while (log.scrollHeight > log.clientHeight + 2 && log.children.length > 1) log.firstChild.remove(); };
    for (let i = 0; i < 30; i++) tick(); setInterval(tick, 1200);
    // PC-only live visuals inside the console panels: oscilloscope, radar, gauges
    const mk = (sel, kind, before) => { const host = document.querySelector(sel); if (!host) return null; const c = document.createElement('canvas'); c.className = 'pc-only pc-viz v-' + kind;
      const ref = before ? host.querySelector(before) : null; host.insertBefore(c, ref); return { c, g: c.getContext('2d'), kind }; };
    const V = [mk('.dp-tel', 'wave'), mk('.dp-hex', 'radar', '#hexList'), mk('.dp-sys', 'orbit')].filter(Boolean);
    { const pw = $('xPowBars'); if (pw) { const c = document.createElement('canvas'); c.className = 'pc-only pc-viz v-gauge'; pw.parentNode.insertBefore(c, pw); V.push({ c, g: c.getContext('2d'), kind: 'gauge' }); } }
    { const nb2 = $('xNetBars'); if (nb2) { const c = document.createElement('canvas'); c.className = 'pc-only pc-viz v-wave2'; nb2.parentNode.insertBefore(c, nb2); V.push({ c, g: c.getContext('2d'), kind: 'wave' }); } }
    document.querySelectorAll('.v-ecg').forEach(c => V.push({ c, g: c.getContext('2d'), kind: 'ecg' }));
    const blips = Array.from({ length: 7 }, () => ({ a: Math.random() * TAU, r: .25 + Math.random() * .7, life: 0 }));
    const gv = [rnd(60, 95), rnd(40, 90), rnd(70, 99)];
    let lastViz = 0;
    function viz(t) { requestAnimationFrame(viz); if (eco || !mq.matches || t - lastViz < 50) return; lastViz = t;
      const C = getComputedStyle(document.body).getPropertyValue('--c').trim() || '#4fd8ff';
      V.forEach(v => { const c = v.c, w = c.clientWidth, h = c.clientHeight; if (!w || !h) return; const d = Math.min(2, devicePixelRatio || 1);
        if (c.width !== Math.round(w * d)) { c.width = Math.round(w * d); c.height = Math.round(h * d); }
        const g = v.g; g.setTransform(d, 0, 0, d, 0, 0); g.clearRect(0, 0, w, h); g.strokeStyle = C; g.fillStyle = C; g.lineWidth = 1;
        if (v.kind === 'wave') { g.globalAlpha = .18; for (let x = 0; x <= w; x += w / 12) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, h); g.stroke(); } for (let y = 0; y <= h; y += h / 4) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); }
          [[1, .9, 2.2], [.55, .5, 3.7], [.35, .3, 7.1]].forEach(([a, amp, f], k) => { g.globalAlpha = a; g.lineWidth = k ? 1 : 1.6; g.beginPath();
            for (let x = 0; x <= w; x += 2) { const p = x / w * TAU * f + t * .002 * (k + 1); const y = h / 2 + Math.sin(p) * Math.sin(p * .31 + t * .0007) * h * .42 * amp + (k === 2 ? (Math.random() - .5) * 3 : 0); x ? g.lineTo(x, y) : g.moveTo(x, y); } g.stroke(); });
        } else if (v.kind === 'radar') { const R = Math.min(w, h) / 2 - 2, cx0 = w / 2, cy0 = h / 2, sw = (t * .0012) % TAU; g.globalAlpha = .35;
          [1, .66, .33].forEach(k => { g.beginPath(); g.arc(cx0, cy0, R * k, 0, TAU); g.stroke(); }); g.beginPath(); g.moveTo(cx0 - R, cy0); g.lineTo(cx0 + R, cy0); g.moveTo(cx0, cy0 - R); g.lineTo(cx0, cy0 + R); g.stroke();
          for (let i = 0; i < 24; i++) { g.globalAlpha = .5 * (1 - i / 24); g.beginPath(); g.moveTo(cx0, cy0); g.arc(cx0, cy0, R, sw - (i + 1) * .045, sw - i * .045); g.closePath(); g.fill(); }
          blips.forEach(b => { const da = ((sw - b.a) % TAU + TAU) % TAU; if (da < .08) b.life = 1; b.life *= .985; if (Math.random() < .002) { b.a = Math.random() * TAU; b.r = .25 + Math.random() * .7; }
            g.globalAlpha = b.life; g.beginPath(); g.arc(cx0 + Math.cos(b.a) * R * b.r, cy0 + Math.sin(b.a) * R * b.r, 2.5, 0, TAU); g.fill(); });
        } else if (v.kind === 'gauge') { const n = 3, cw = w / n, R = Math.min(cw, h) / 2 - 6, labels = ['CORE', 'FLOW', 'GRID'];
          gv.forEach((val, i) => { gv[i] = Math.max(20, Math.min(100, val + (Math.random() - .5) * 2)); const cx0 = cw * i + cw / 2, cy0 = h / 2, a0 = Math.PI * .75, a1 = a0 + Math.PI * 1.5 * gv[i] / 100;
            g.globalAlpha = .2; g.lineWidth = 5; g.beginPath(); g.arc(cx0, cy0, R, a0, Math.PI * 2.25); g.stroke(); g.globalAlpha = .95; g.beginPath(); g.arc(cx0, cy0, R, a0, a1); g.stroke();
            g.lineWidth = 1; g.globalAlpha = .45; g.beginPath(); g.arc(cx0, cy0, R - 8, 0, TAU); g.stroke();
            g.globalAlpha = 1; g.font = '600 ' + Math.round(R * .45) + 'px ' + getComputedStyle(document.body).getPropertyValue('--font-tech'); g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(Math.round(gv[i]), cx0, cy0 - 1);
            g.globalAlpha = .6; g.font = '600 ' + Math.round(R * .22) + 'px sans-serif'; g.fillText(labels[i], cx0, cy0 + R * .55); });
        } else if (v.kind === 'ecg') { g.lineWidth = 1.5; g.beginPath(); const sp = w * .9;
          for (let x = 0; x <= w; x += 1.5) { const ph = ((x + t * .09) % sp) / sp; let y = 0;
            if (ph > .40 && ph < .44) y = -.15; else if (ph > .47 && ph < .49) y = .25; else if (ph >= .49 && ph < .52) y = -1; else if (ph >= .52 && ph < .55) y = .4; else if (ph > .65 && ph < .73) y = -.2 * Math.sin((ph - .65) / .08 * Math.PI);
            const yy = h / 2 + y * h * .42; x ? g.lineTo(x, yy) : g.moveTo(x, yy); } g.globalAlpha = .9; g.stroke();
        } else if (v.kind === 'orbit') { const cx0 = w / 2, cy0 = h / 2, R = Math.min(w, h) / 2 - 3; g.globalAlpha = .3; g.beginPath(); g.arc(cx0, cy0, R, 0, TAU); g.stroke(); g.beginPath(); g.ellipse(cx0, cy0, R, R * .35, -.4, 0, TAU); g.stroke(); g.beginPath(); g.ellipse(cx0, cy0, R * .35, R, .3, 0, TAU); g.stroke();
          g.globalAlpha = .9; g.beginPath(); g.arc(cx0, cy0, R * .22, 0, TAU); g.fill(); const p = t * .0009, q = t * .0013;
          g.beginPath(); g.arc(cx0 + Math.cos(p) * R * Math.cos(-.4) - Math.sin(p) * R * .35 * Math.sin(-.4), cy0 + Math.cos(p) * R * Math.sin(-.4) + Math.sin(p) * R * .35 * Math.cos(-.4), 3, 0, TAU); g.fill();
          g.beginPath(); g.arc(cx0 + Math.cos(q) * R * .35 * Math.cos(.3) - Math.sin(q) * R * Math.sin(.3), cy0 + Math.cos(q) * R * .35 * Math.sin(.3) + Math.sin(q) * R * Math.cos(.3), 2.5, 0, TAU); g.fill(); }
        g.globalAlpha = 1; });
    }
    if (!reduce) requestAnimationFrame(viz); else { lastViz = -1e9; viz(0); } }
  const bars = $('tBars'); for (let i = 0; i < 14; i++) bars.append(document.createElement('i'));
  const hexBox = $('hexList'), boot = Date.now(), hex = () => Math.floor(Math.random() * 0xffff).toString(16).toUpperCase().padStart(4, '0');
  for (let i = 0; i < 4; i++) { const r = document.createElement('div'); r.className = 'row'; hexBox.append(r); }
  function telemetry() {
    $('tFlux').textContent = (97 + Math.random() * 2.9).toFixed(2) + ' %';
    $('tSyn').textContent = (pulses.length * 3.7 + Math.random() * 4).toFixed(1) + ' Hz';
    const s = ((Date.now() - boot) / 1000) | 0; $('tUp').textContent = pad((s / 3600) | 0) + ':' + pad(((s / 60) | 0) % 60) + ':' + pad(s % 60);
    bars.querySelectorAll('i').forEach(b => b.style.height = (2 + Math.random() * 12) + 'px');
    const rows = hexBox.children; for (let i = rows.length - 1; i > 0; i--) rows[i].textContent = rows[i - 1].textContent;
    rows[0].textContent = hex() + ' ' + hex() + ' ' + hex();
  }
  telemetry(); setInterval(telemetry, reduce ? 5000 : 700);
  btc(); nikkei(); report(); setInterval(report, 10 * 60e3); setInterval(btc, 5 * 60e3); setInterval(nikkei, 5 * 60e3);

  /* ---------- boot ---------- */
  // graph.json is rebuilt from the vault on every push; re-layout only when the shape changed, else just update the green 作業中 dots
  let graphKey = '';
  function loadGraph() { fetch('graph.json?t=' + Date.now(), { cache: 'no-store' }).then(r => r.json()).then(g => {
    const key = g.n + ':' + JSON.stringify(g.e); ACTIVE = new Set(g.a || []);
    if (key !== graphKey) { graphKey = key; GRAPH = g; layout(); }
    $('stMem').textContent = g.n + 'N / ' + g.e.length + 'L' + (ACTIVE.size ? ' / ' + ACTIVE.size + 'ACT' : '');
    if (eco) requestAnimationFrame(t => drawAll(t)); }).catch(() => { if (!graphKey) $('stMem').textContent = '-'; }); }
  loadGraph(); setInterval(loadGraph, 3 * 60e3);
  tick(); setInterval(tick, 1000);
  // big screens run at ~30fps (every other frame) to keep the PC browser light
  let odd = false;
  function drawAll(t) { drawField(t); drawSky(t); drawEarth(t); drawWeather(t); drawCore(t); }
  function frame(t) { if (eco) return; if (!reduce) requestAnimationFrame(frame);
    if (!reduce && innerWidth * innerHeight > 1e6 && (odd = !odd)) return;
    drawAll(t); }
  function setEco(on) { eco = on; try { localStorage.setItem('fineri.eco', on ? '1' : '0'); } catch (e) {} document.body.classList.toggle('eco', on);
    if (on) requestAnimationFrame(t => drawAll(t)); else requestAnimationFrame(frame); }
  // tap on her forehead (where the synapses glow) toggles eco mode; buttons and panels on top keep their own taps
  document.addEventListener('click', e => {
    if (e.target.closest('button, a, input, textarea, .dp-btn, .sheet, .veil, .pc-side, .dock, .head, .info, .gbtn, .gem-btn')) return;
    const fr = faceEl.getBoundingClientRect(), cx0 = fr.left + fr.width * .5, cy0 = fr.top + fr.height * .245, rx = fr.width * .2, ry = fr.height * .11;
    if (((e.clientX - cx0) / rx) ** 2 + ((e.clientY - cy0) / ry) ** 2 <= 1) setEco(!eco);
    else if (earthHit && Math.hypot(e.clientX - earthHit.x, e.clientY - earthHit.y) <= earthHit.r) openMod('help', null); // secret: tap the earth for the how-to page
  });
  document.body.classList.toggle('eco', eco);
  if (eco) requestAnimationFrame(t => drawAll(t)); else requestAnimationFrame(frame);
  if (reduce) setInterval(() => frame(performance.now()), 30000);
  // v3.63: iPhone still let you drag the whole screen down and it sprang back (only the top layer moved).
  // Stop a one-finger drag unless it is inside something that really scrolls (page lists, text boxes).
  document.addEventListener('touchmove', e => {
    if (e.touches.length > 1) return;
    for (let el = e.target; el && el !== document.body; el = el.parentElement) {
      if (el.tagName === 'TEXTAREA' || el.tagName === 'INPUT') return;
      const cs = getComputedStyle(el);
      if (/(auto|scroll)/.test(cs.overflowY) && el.scrollHeight > el.clientHeight + 1) return;
      if (/(auto|scroll)/.test(cs.overflowX) && el.scrollWidth > el.clientWidth + 1) return;
    }
    e.preventDefault();
  }, { passive: false });
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
})();
