// ============================================================
// Лили: раскраска по номерам.
// Картины нарисованы кодом (games/lili-art.js). При открытии картина
// режется на области, для каждой ищется самое широкое место под номер.
// Краска растекается от кисточки, готовая картина оживает.
// Прогресс хранится в браузере, работу можно сохранить картинкой.
// ============================================================
Games.add("lili", function (g) {
  "use strict";
  const { clamp, lerp, snd } = g;
  const IW = 1600, IH = 1200, N = IW * IH, K = IW / 1200; // размер картины внутри
  const mk = (w, h) => { const q = document.createElement("canvas"); q.width = w; q.height = h; return q; };

  const cv = g.canvas({ cls: "li-cv" }), c = cv.ctx;
  const top = g.el("div", "li-top"), pal = g.el("div", "li-pal");
  g.btn("Картины", () => gallery(), "li-gal", top);
  const prog = g.el("div", "li-prog", "<i></i><b></b>", top);
  const tools = g.el("div", "li-tools");
  g.btn("+", () => zoomAt(1.5), "li-z", tools); g.btn("−", () => zoomAt(1 / 1.5), "li-z", tools);
  const bHint = g.btn('<svg viewBox="0 0 24 24"><circle cx="10.5" cy="10.5" r="6.5"/><path d="M15.5 15.5L21 21"/></svg>', () => hint(), "li-z", tools);
  bHint.title = "Найти, где ещё красить"; bHint.setAttribute("aria-label", bHint.title);
  const brush = g.el("div", "li-brush", '<svg viewBox="0 0 60 150"><path d="M22 58L26 8Q30 0 34 8L38 58Z" fill="#a8663a"/><path d="M26 8Q30 0 34 8L36 34L24 34Z" fill="#d99a5b"/><path d="M21 56h18l2 26h-22Z" fill="#c9ced8"/><path d="M21 62h18M20 70h20" stroke="#8a92a3" stroke-width="2"/><path class="tip" d="M19 81h22Q46 104 38 120Q32 132 30 146Q28 132 22 120Q14 104 19 81Z"/><path d="M25 86Q22 104 27 118" fill="none" stroke="#fff" stroke-width="3" opacity=".45"/></svg>');

  let arts = [], P = null, cur = 0, dirty = true, busy = false, fin = 0, combo = 0, comboT = 0, saveT = 0;
  const view = { z: 1, x: IW / 2, y: IH / 2, tz: 1, tx: IW / 2, ty: IH / 2, s: 1 }, area = { x: 0, y: 0, w: 1, h: 1 };
  const anims = [], pings = [];

  // ---------- Картина → области ----------
  function draw(x, art, k, lines) {
    const path = art.paths || (art.paths = art.list.map((s) => new Path2D(s.d)));
    if (!art.kids) { art.kids = {}; art.list.forEach((s, i) => { if (s.on >= 0) (art.kids[s.on] = art.kids[s.on] || []).push(i); }); }
    const one = (i) => {
      if (lines) { x.strokeStyle = "#a8988a"; x.lineWidth = 2.6; x.lineJoin = "round"; x.stroke(path[i]); x.fillStyle = "#fffdf7"; }
      else x.fillStyle = art.pal[art.list[i].c];
      x.fill(path[i]);
    };
    x.save(); x.setTransform(k, 0, 0, k, 0, 0);
    art.list.forEach((s, i) => { if (s.on >= 0) return; one(i); if (art.kids[i]) { x.save(); x.clip(path[i]); art.kids[i].forEach(one); x.restore(); } });
    x.restore();
  }
  const hex2 = (n) => n.toString(16).padStart(2, "0"), pause = () => new Promise((ok) => setTimeout(ok, 0));

  async function prepare(art) {
    const q = mk(IW, IH), x = q.getContext("2d", { willReadFrequently: true }), n = art.list.length;
    // каждая фигура рисуется своим «номерным» цветом без сглаживания: по пикселям видно, чья это область
    const read = async (over) => {
      const s = '<svg xmlns="http://www.w3.org/2000/svg" width="' + IW + '" height="' + IH + '" viewBox="0 0 1200 900" shape-rendering="crispEdges">' +
        art.list.map((v, i) => ((v.on >= 0) === over ? '<path fill="#' + hex2((i + 1) & 255) + hex2((i + 1) >> 8) + '80" d="' + v.d + '"/>' : "")).join("") + "</svg>";
      const im = await g.image("data:image/svg+xml;charset=utf-8," + encodeURIComponent(s));
      x.clearRect(0, 0, IW, IH); x.drawImage(im, 0, 0, IW, IH);
      return x.getImageData(0, 0, IW, IH).data;
    };
    const id = new Uint16Array(N), num = (d, j) => (d[j + 3] > 200 && Math.abs(d[j + 2] - 128) < 3 ? d[j] | (d[j + 1] << 8) : 0);
    let d = await read(false), prev = 1;
    for (let i = 0, j = 0; i < N; i++, j += 4) { const v = num(d, j); if (v && v <= n) prev = v; id[i] = prev; }
    d = await read(true);
    for (let i = 0, j = 0; i < N; i++, j += 4) { const v = num(d, j); if (v && v <= n && art.list[v - 1].on === id[i] - 1) id[i] = v; }
    await pause();

    // связные области
    const reg = new Uint16Array(N), st = new Int32Array(N), R = [null];
    for (let i = 0; i < N; i++) {
      if (reg[i]) continue;
      const v = id[i], r = R.length;
      let sp = 0, cnt = 0, x0 = IW, x1 = 0, y0 = IH, y1 = 0, sx = 0, sy = 0;
      st[sp++] = i; reg[i] = r;
      while (sp) {
        const p = st[--sp], px = p % IW, py = (p / IW) | 0;
        cnt++; sx += px; sy += py;
        if (px < x0) x0 = px; if (px > x1) x1 = px; if (py < y0) y0 = py; if (py > y1) y1 = py;
        if (px > 0 && !reg[p - 1] && id[p - 1] === v) { reg[p - 1] = r; st[sp++] = p - 1; }
        if (px < IW - 1 && !reg[p + 1] && id[p + 1] === v) { reg[p + 1] = r; st[sp++] = p + 1; }
        if (py > 0 && !reg[p - IW] && id[p - IW] === v) { reg[p - IW] = r; st[sp++] = p - IW; }
        if (py < IH - 1 && !reg[p + IW] && id[p + IW] === v) { reg[p + IW] = r; st[sp++] = p + IW; }
      }
      R.push({ i: r, c: art.list[v - 1].c, n: cnt, x0, y0, x1, y1, mx: sx / cnt, my: sy / cnt, rad: 0, lx: 0, ly: 0, kids: [], tiny: false, done: false });
    }
    await pause();

    // расстояние до края области: где шире всего, там и номер
    const D = new Uint16Array(N);
    for (let y = 0, p = 0; y < IH; y++) for (let X = 0; X < IW; X++, p++) {
      const r = reg[p]; let m = 3;
      if (X && y && X < IW - 1) m = Math.min(reg[p - 1] === r ? D[p - 1] + 3 : 3, reg[p - IW] === r ? D[p - IW] + 3 : 3, reg[p - IW - 1] === r ? D[p - IW - 1] + 4 : 3, reg[p - IW + 1] === r ? D[p - IW + 1] + 4 : 3);
      D[p] = m;
    }
    for (let y = IH - 1, p = N - 1; y >= 0; y--) for (let X = IW - 1; X >= 0; X--, p--) {
      const r = reg[p]; let m = 3;
      if (X && y < IH - 1 && X < IW - 1) m = Math.min(D[p], reg[p + 1] === r ? D[p + 1] + 3 : 3, reg[p + IW] === r ? D[p + IW] + 3 : 3, reg[p + IW + 1] === r ? D[p + IW + 1] + 4 : 3, reg[p + IW - 1] === r ? D[p + IW - 1] + 4 : 3);
      D[p] = m;
      const o = R[r]; if (m > o.rad) o.rad = m;
    }
    const near = new Float32Array(R.length).fill(1e12);
    for (let p = 0; p < N; p++) {
      const r = reg[p], o = R[r]; if (D[p] < o.rad * 0.9) continue;
      const X = p % IW, y = (p / IW) | 0, e = (X - o.mx) * (X - o.mx) + (y - o.my) * (y - o.my);
      if (e < near[r]) { near[r] = e; o.lx = X; o.ly = y; }
    }
    R.forEach((o) => { if (o) { o.rad /= 3; o.tiny = o.rad < 9.5; } });

    // мелочь (блики, усы, полоски) красится вместе с соседом, с которым у неё самая длинная граница
    const touch = new Map(), meet = (a, b) => {
      if (R[a].tiny) { const k = a * 65536 + b; touch.set(k, (touch.get(k) || 0) + 1); }
      if (R[b].tiny) { const k = b * 65536 + a; touch.set(k, (touch.get(k) || 0) + 1); }
    };
    for (let y = 0, p = 0; y < IH; y++) for (let X = 0; X < IW; X++, p++) {
      if (X < IW - 1 && reg[p] !== reg[p + 1]) meet(reg[p], reg[p + 1]);
      if (y < IH - 1 && reg[p] !== reg[p + IW]) meet(reg[p], reg[p + IW]);
    }
    const best = {};
    touch.forEach((v, k) => { const a = Math.floor(k / 65536), b = k % 65536, w = v * (R[b].tiny ? 0.02 : 1); if (!best[a] || w > best[a][1]) best[a] = [b, w]; });
    const left = [];
    R.forEach((o) => { if (!o || !o.tiny) return; let t = o.i, s = 0; while (R[t].tiny && best[t] && s++ < 6) t = best[t][0]; if (R[t].tiny) left.push(o); else R[t].kids.push(o); });
    await pause();

    // «живая» краска: гуще у края, мазки и зерно бумаги
    x.clearRect(0, 0, IW, IH); draw(x, art, K);
    const im = x.getImageData(0, 0, IW, IH), C = im.data, tx = grain(), ed = new Float32Array(64);
    for (let i = 0; i < 64; i++) ed[i] = 1 - 0.17 * Math.exp(-i / 9);
    for (let p = 0, j = 0; p < N; p++, j += 4) { const k = ed[D[p] > 63 ? 63 : D[p]] * tx[(((p / IW) | 0) & 255) * 256 + (p % IW & 255)]; C[j] *= k; C[j + 1] *= k; C[j + 2] *= k; }
    const paper = mk(IW, IH); draw(paper.getContext("2d"), art, K, true);
    const ink = mk(IW, IH), glow = mk(IW, IH);
    return { art, reg, R, im, paper, ink, ix: ink.getContext("2d"), glow, gx: glow.getContext("2d"), list: R.filter((o) => o && !o.tiny), extra: left };
  }
  let grainT = null;
  function grain() { // бесшовная плитка 256×256: крупные разводы, мазки и зерно
    if (grainT) return grainT;
    const T = (grainT = new Float32Array(65536));
    const lay = (nx, ny, amp) => {
      const L = Array.from({ length: nx * ny }, () => Math.random() - 0.5), q = (i, j) => L[(j % ny) * nx + (i % nx)];
      for (let y = 0; y < 256; y++) for (let x = 0; x < 256; x++) {
        const u = (x / 256) * nx, v = (y / 256) * ny, a = Math.floor(u), b = Math.floor(v), fu = g.ease(u - a), fv = g.ease(v - b);
        T[y * 256 + x] += amp * lerp(lerp(q(a, b), q(a + 1, b), fu), lerp(q(a, b + 1), q(a + 1, b + 1), fu), fv);
      }
    };
    lay(4, 4, 0.09); lay(9, 40, 0.07); lay(16, 96, 0.05); lay(128, 128, 0.045);
    for (let i = 0; i < 65536; i++) T[i] += 1.012;
    return T;
  }
  // вырезать из готовой картины одну область
  function piece(q) {
    const w = q.x1 - q.x0 + 1, h = q.y1 - q.y0 + 1, t = mk(w, h), x = t.getContext("2d"), o = x.createImageData(w, h);
    const s = new Uint32Array(P.im.data.buffer), d = new Uint32Array(o.data.buffer);
    for (let y = 0; y < h; y++) for (let X = 0, p = (y + q.y0) * IW + q.x0, e = y * w; X < w; X++, p++, e++) if (P.reg[p] === q.i) d[e] = s[p];
    x.putImageData(o, 0, 0);
    return t;
  }

  // ---------- Открыть картину ----------
  const key = (a) => "art:" + a.id;
  const saved = (a) => { const s = g.load(key(a), null); return s && s.n ? s : { n: 0, all: 0, set: "" }; };
  const ready = (a) => { const s = saved(a); return s.n > 0 && s.n === s.all; };

  async function openArt(i) {
    if (busy) return;
    busy = true; fin = 0; anims.length = pings.length = 0; g.closeScreen();
    g.stage.querySelectorAll(".li-end").forEach((e) => e.remove());
    const wait = g.el("div", "g-load", "Натягиваю холст…");
    P = null; dirty = true; pal.innerHTML = ""; g.stage.classList.remove("done");
    await new Promise((ok) => setTimeout(ok, 60));
    if (!g.alive) return;
    const p = await prepare(arts[i]);
    wait.remove();
    if (!g.alive) return;
    P = p; P.i = i; busy = false; g.save("last", i);
    const s = saved(P.art), on = {};
    if (s.all === P.list.length) s.set.split(",").forEach((v) => { if (v) on[parseInt(v, 36)] = 1; });
    P.list.forEach((q, k) => { q.k = k; if (on[k]) q.done = true; });
    // уже раскрашенное возвращаем одним махом
    const show = new Uint8Array(P.R.length);
    P.list.forEach((q) => { if (q.done) { show[q.i] = 1; q.kids.forEach((t) => (show[t.i] = 1)); } });
    P.extra.forEach((q) => (show[q.i] = 1));
    const o = P.ix.createImageData(IW, IH), a = new Uint32Array(P.im.data.buffer), b = new Uint32Array(o.data.buffer);
    for (let q = 0; q < N; q++) if (show[P.reg[q]]) b[q] = a[q];
    P.ix.putImageData(o, 0, 0);
    Object.assign(view, { z: 1, tz: 1, x: IW / 2, y: IH / 2, tx: IW / 2, ty: IH / 2 });
    pots(); layout(); update();
    if (P.list.every((q) => q.done)) { finish(true); return; }
    choose(P.pots.findIndex((t) => t.left));
    if (!g.load("seen", 0)) { g.save("seen", 1); g.toast(g.touch ? "Выбери краску и веди пальцем по её номерам" : "Выбери краску и веди кисточкой по её номерам", 5); }
  }
  function pots() {
    pal.innerHTML = "";
    P.pots = P.art.pal.map((col, i) => ({ col, i, all: 0, left: 0 }));
    P.list.forEach((q) => { const t = P.pots[q.c]; t.all++; if (!q.done) t.left++; });
    P.pots = P.pots.filter((t) => t.all);
    P.of = {}; P.pots.forEach((t, i) => { t.n = i + 1; P.of[t.i] = i; });
    P.pots.forEach((t, i) => {
      const lum = [1, 3, 5].reduce((s, k, j) => s + parseInt(t.col.slice(k, k + 2), 16) * [0.3, 0.59, 0.11][j], 0);
      t.el = g.el("button", "li-pot" + (lum > 150 ? " lt" : ""), "<i></i><b>" + t.n + "</b>", pal);
      t.el.style.setProperty("--c", t.col); t.el.setAttribute("aria-label", "Краска " + t.n);
      g.on(t.el, "click", () => { choose(i); snd.click(); });
    });
  }
  function choose(i) {
    if (i < 0 || !P.pots[i]) return;
    cur = i; P.pots.forEach((t, k) => t.el.classList.toggle("on", k === i));
    brush.style.setProperty("--c", P.pots[i].col); mark(); dirty = true;
    const e = P.pots[i].el;
    if (pal.scrollWidth > pal.clientWidth + 4) pal.scrollTo({ left: e.offsetLeft - pal.clientWidth / 2 + 24, behavior: "smooth" });
  }
  // подсветить области выбранной краски штриховкой
  function mark() {
    const t = P.pots[cur], x = P.gx, col = [1, 3, 5].map((k) => parseInt(t.col.slice(k, k + 2), 16));
    x.clearRect(0, 0, IW, IH);
    const o = x.createImageData(IW, IH), d = new Uint32Array(o.data.buffer), rgb = (col[2] << 16) | (col[1] << 8) | col[0], a = ((120 << 24) | rgb) >>> 0, b = ((38 << 24) | rgb) >>> 0;
    P.list.forEach((q) => { if (q.done || q.c !== t.i) return; for (let y = q.y0; y <= q.y1; y++) for (let X = q.x0, p = y * IW + X; X <= q.x1; X++, p++) if (P.reg[p] === q.i) d[p] = (X + y) % 18 < 7 ? a : b; });
    x.putImageData(o, 0, 0);
  }
  function update() {
    const all = P.list.length, n = P.list.filter((q) => q.done).length;
    prog.querySelector("i").style.width = (n / all) * 100 + "%"; prog.querySelector("b").textContent = n === all ? "100%" : Math.floor((n / all) * 100) + "%";
    P.pots.forEach((t) => { t.el.style.setProperty("--p", (1 - t.left / t.all) * 360 + "deg"); t.el.classList.toggle("full", !t.left); });
  }

  // ---------- Красим ----------
  const SC = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24];
  let markT = 0;
  function paint(q, x, y) {
    if (q.done) return;
    q.done = true;
    const t = P.pots[P.of[q.c]]; t.left--;
    const far = Math.max(Math.hypot(x - q.x0, y - q.y0), Math.hypot(x - q.x1, y - q.y0), Math.hypot(x - q.x0, y - q.y1), Math.hypot(x - q.x1, y - q.y1));
    [q].concat(q.kids).forEach((s, i) => anims.push({ q: s, cv: piece(s), x, y, t: i ? -0.12 : 0, far: far + (i ? 60 : 0), d: clamp(0.26 + far / 1500, 0.3, 1), w: g.rand(6) }));
    const f = 294 * Math.pow(2, SC[Math.min(SC.length - 1, combo)] / 12); combo++; comboT = 1.1;
    snd.tone({ f, t: 0.5, v: 0.13, type: "triangle" }); snd.tone({ f: f * 2, t: 0.7, v: 0.05 }); snd.noise({ f: 900, f2: 400, t: 0.12, v: 0.05 });
    if (!t.left) {
      snd.chord([587, 740, 880, 1175], { t: 0.5, v: 0.09, type: "triangle", step: 0.05, at: 0.1 }); t.el.classList.add("yay");
      const a = P.pots.findIndex((p, i) => i > cur && p.left), n = a < 0 ? P.pots.findIndex((p) => p.left) : a;
      if (n >= 0) g.after(0.5, () => { if (P && !P.pots[cur].left) choose(n); }); else g.after(1.3, () => finish());
    }
    saveT = 0.6; markT = 0.25; update(); dirty = true;
  }
  function store() { const on = P.list.filter((q) => q.done); g.save(key(P.art), { all: P.list.length, n: on.length, set: on.map((q) => q.k.toString(36)).join(",") }); }
  // что под точкой; если чуть промахнулись — ближайшая область нужной краски
  function hit(sx, sy, r) {
    const p = toPic(sx, sy), x = p.x | 0, y = p.y | 0, col = P.pots[cur].i, at = (X, Y) => (X < 0 || Y < 0 || X >= IW || Y >= IH ? null : P.R[P.reg[Y * IW + X]]);
    let q = at(x, y); if (!q) return null;
    if (q.tiny) q = P.list.find((l) => l.kids.indexOf(q) > -1) || q;
    if (q.c === col && !q.done && !q.tiny) return { q, x, y, ok: true };
    const R = r / view.s;
    for (let d = 0.34; d <= 1; d += 0.33) for (let i = 0; i < 12; i++) { const X = (x + Math.cos(i * 0.5236) * R * d) | 0, Y = (y + Math.sin(i * 0.5236) * R * d) | 0, t = at(X, Y); if (t && !t.tiny && !t.done && t.c === col) return { q: t, x: X, y: Y, ok: true }; }
    return { q, x, y, ok: false };
  }

  // ---------- Мышь и пальцы ----------
  const pts = {}; let mode = "", pinch = null, wrong = 0, engaged = false, moved = 0, start = null;
  g.pointer(cv.el, {
    down(p) {
      if (!P || busy) return false;
      engaged = true; pts[p.id] = p;
      const ids = Object.keys(pts);
      if (ids.length === 2) { const a = pts[ids[0]], b = pts[ids[1]]; mode = "pinch"; pinch = { d: Math.hypot(a.x - b.x, a.y - b.y) || 1, z: view.z, m: toPic((a.x + b.x) / 2, (a.y + b.y) / 2) }; return true; }
      if (fin) { mode = "pan"; moved = 0; return true; }
      const h = hit(p.x, p.y, p.touch ? 17 : 9); mode = h && h.ok ? "paint" : "pan"; moved = 0; start = h;
      if (h && h.ok) paint(h.q, h.x, h.y);
      moveBrush(p, true);
      return true;
    },
    move(p) {
      pts[p.id] = p;
      const ids = Object.keys(pts);
      if (mode === "pinch" && ids.length >= 2) {
        const a = pts[ids[0]], b = pts[ids[1]], mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2, z = clamp(pinch.z * (Math.hypot(a.x - b.x, a.y - b.y) / pinch.d), 1, 7), s = fit() * z;
        setView(z, pinch.m.x - (mx - area.x - area.w / 2) / s, pinch.m.y - (my - area.y - area.h / 2) / s, true); return;
      }
      if (mode === "paint") { const n = Math.max(1, Math.ceil(Math.hypot(p.dx, p.dy) / 7)); for (let i = 1; i <= n; i++) { const h = hit(p.x - p.dx * (1 - i / n), p.y - p.dy * (1 - i / n), p.touch ? 12 : 6); if (h && h.ok) paint(h.q, h.x, h.y); } }
      else if (mode === "pan") { moved += Math.hypot(p.dx, p.dy); if (moved > 5) setView(view.z, view.x - p.dx / view.s, view.y - p.dy / view.s, true); }
      moveBrush(p, mode === "paint");
    },
    up(p) {
      delete pts[p.id];
      // ткнули в чужой номер: показать, какая краска нужна
      if (mode === "pan" && moved < 6 && start && !fin && !start.ok && start.q && !start.q.done && !start.q.tiny && g.t - wrong > 0.25) {
        const q = start.q, t = P.pots[P.of[q.c]]; wrong = g.t; pings.push({ x: q.lx, y: q.ly, t: 0, r: Math.max(16, q.rad), c: t.col, n: t.n });
        t.el.classList.remove("nudge"); void t.el.offsetWidth; t.el.classList.add("nudge"); snd.tone({ f: 260, f2: 210, t: 0.12, v: 0.1, type: "triangle" }); dirty = true;
      }
      mode = Object.keys(pts).length ? "wait" : ""; moveBrush(p, false);
    },
    hover(p) { moveBrush(p, false); },
    leave() { engaged = false; brush.classList.remove("on"); }
  });
  function moveBrush(p, down) {
    if (p.touch || !P || fin) { brush.classList.remove("on"); return; }
    brush.classList.add("on"); brush.classList.toggle("dip", !!down); brush.style.transform = "translate(" + p.x + "px," + p.y + "px)";
  }
  // колесо увеличивает, только если картину уже трогали: иначе оно листает страницу
  g.on(cv.el, "wheel", (e) => {
    if (!P || !(engaged || g.full || e.ctrlKey)) return;
    e.preventDefault(); const r = cv.el.getBoundingClientRect(); zoomAt(Math.exp(-clamp(e.deltaY, -160, 160) * 0.0024), e.clientX - r.left, e.clientY - r.top, true);
  }, { passive: false });
  const fit = () => Math.min(area.w / IW, area.h / IH);
  const toPic = (x, y) => ({ x: (x - area.x - area.w / 2) / view.s + view.x, y: (y - area.y - area.h / 2) / view.s + view.y });
  function setView(z, x, y, now) {
    z = clamp(z, 1, 7); const s = fit() * z, mx = Math.max(0, (IW * s - area.w) / 2 / s), my = Math.max(0, (IH * s - area.h) / 2 / s);
    view.tz = z; view.tx = clamp(x, IW / 2 - mx, IW / 2 + mx); view.ty = clamp(y, IH / 2 - my, IH / 2 + my);
    if (now) { view.z = view.tz; view.x = view.tx; view.y = view.ty; }
    dirty = true;
  }
  function zoomAt(k, sx, sy, now) {
    if (!P) return;
    if (sx === undefined) { sx = area.x + area.w / 2; sy = area.y + area.h / 2; }
    const p = toPic(sx, sy), z = clamp(view.tz * k, 1, 7), s = fit() * z;
    setView(z, p.x - (sx - area.x - area.w / 2) / s, p.y - (sy - area.y - area.h / 2) / s, now);
  }
  function hint() {
    if (!P || fin) return;
    let l = P.list.filter((q) => !q.done && q.c === P.pots[cur].i); if (!l.length) l = P.list.filter((q) => !q.done);
    if (!l.length) return;
    l.sort((a, b) => Math.hypot(a.lx - view.x, a.ly - view.y) - Math.hypot(b.lx - view.x, b.ly - view.y));
    const q = l[0]; setView(Math.max(view.z, 15 / (q.rad * fit())), q.lx, q.ly);
    pings.push({ x: q.lx, y: q.ly, t: -0.25, r: Math.max(20, q.rad), c: P.pots[P.of[q.c]].col, long: 1 }); snd.pop(1.4);
  }
  g.keys((e, down) => {
    if (!P || !down || fin) return false;
    const m = /^Digit(\d)$/.exec(e.code); if (m) { choose((+m[1] || 10) - 1); return true; }
    if (e.code === "KeyH") { hint(); return true; }
    return false;
  });

  // ---------- Готово ----------
  function finish(quiet) {
    if (fin) return;
    fin = 0.001; brush.classList.remove("on"); setView(1, IW / 2, IH / 2); g.stage.classList.add("done"); store();
    if (!quiet) { snd.win(); g.party(undefined, undefined, 110, ["🎨", "🍁", "✨"]); }
    const all = arts.every(ready), nx = arts.findIndex((a) => !ready(a));
    const box = g.el("div", "li-end", "<h3>«" + P.art.name + "»</h3><p>" + (all && !quiet ? "Все картины готовы. Лили бы гордилась: ты легенда." : quiet ? "Эта картина уже готова." : "Готово! Картина ожила.") + "</p>"), row = g.el("div", "g-row", "", box);
    if (nx >= 0) g.btn("Следующая", () => openArt(nx), "main", row);
    g.btn("Сохранить", () => savePic(), "", row); g.btn("Картины", () => gallery(), "", row);
    g.btn("Раскрасить заново", () => { g.save(key(P.art), null); openArt(P.i); }, "", row);
  }
  function savePic() {
    const o = mk(IW + 120, IH + 190), x = o.getContext("2d");
    x.fillStyle = "#fffaf0"; x.fillRect(0, 0, o.width, o.height); x.drawImage(P.ink, 60, 60); x.strokeStyle = "#b98a4a"; x.lineWidth = 4; x.strokeRect(52, 52, IW + 16, IH + 16);
    x.fillStyle = "#5a3a22"; x.font = "700 50px Lora, serif"; x.textBaseline = "middle"; x.fillText(P.art.name, 62, IH + 124);
    x.textAlign = "right"; x.font = "600 34px Montserrat, sans-serif"; x.fillStyle = "#a5774a"; x.fillText("мастерская Лили · Чихнята 2027", IW + 58, IH + 126);
    g.picture(o, "raskraska-" + P.art.id);
  }

  // ---------- Все картины ----------
  function gallery() {
    if (busy) return;
    if (P) store();
    g.stage.querySelectorAll(".li-end").forEach((e) => e.remove());
    const s = g.screen({ title: "Мастерская Лили", text: "Выбери картину. Сделанное сохраняется само.", html: '<div class="li-grid"></div>', buttons: P ? [["Вернуться", () => { if (fin) { fin = 0; finish(true); } }]] : [] });
    s.classList.add("li-shelf");
    const grid = s.querySelector(".li-grid");
    arts.forEach((a, i) => {
      const v = saved(a), k = v.all ? v.n / v.all : 0, b = g.el("button", "li-card" + (k === 1 ? " ok" : ""), "", grid), t = mk(400, 300), x = t.getContext("2d");
      draw(x, a, 1 / 3, k < 1);
      if (k < 1) { x.globalAlpha = 0.16 + k * 0.6; const u = mk(400, 300); draw(u.getContext("2d"), a, 1 / 3); x.drawImage(u, 0, 0); }
      b.appendChild(t); g.el("span", "", a.name, b); g.el("small", "", k === 1 ? "готова" : k ? Math.floor(k * 100) + "%" : "не начата", b);
      g.on(b, "click", () => { snd.click(); openArt(i); });
    });
  }

  // ---------- Рисуем кадр ----------
  function layout() {
    const w = g.W, h = g.H; if (!w) return;
    if (g.phone || h > w) { const b = pal.offsetHeight + 8; Object.assign(area, { x: 8, y: 60, w: w - 16, h: h - 60 - b - 8 }); }
    else { const b = pal.offsetWidth + 14; Object.assign(area, { x: 64, y: 12, w: w - b - 76, h: h - 24 }); }
    view.s = fit() * view.z; setView(view.z, view.x, view.y, true); dirty = true;
  }
  g.onResize(layout);
  g.loop((dt, t) => {
    if (comboT > 0 && (comboT -= dt) <= 0) combo = 0;
    if (saveT > 0 && (saveT -= dt) <= 0 && P) store();
    if (markT > 0 && (markT -= dt) <= 0 && P) { mark(); dirty = true; }
    const k = 1 - Math.exp(-dt * 9), far = Math.abs(view.tz - view.z) + Math.abs(view.tx - view.x) / 400 + Math.abs(view.ty - view.y) / 400;
    if (far > 0.002) { view.z += (view.tz - view.z) * k; view.x += (view.tx - view.x) * k; view.y += (view.ty - view.y) * k; dirty = true; }
    if (fin) { fin += dt; dirty = true; }
    if (anims.length || pings.length) dirty = true;
    if (!dirty) return;
    dirty = false;
    const s = (view.s = fit() * view.z);
    c.clearRect(0, 0, cv.w, cv.h);
    if (!P) return;
    const X = area.x + area.w / 2 - view.x * s, Y = area.y + area.h / 2 - view.y * s, w = IW * s, h = IH * s;
    const x0 = Math.max(X, area.x), y0 = Math.max(Y, area.y), x1 = Math.min(X + w, area.x + area.w), y1 = Math.min(Y + h, area.y + area.h);
    c.fillStyle = "rgba(0,0,0,.16)"; for (let i = 1; i < 5; i++) c.fillRect(x0 - i * 2, y0 + i * 2, x1 - x0 + i * 4, y1 - y0 + i * 2.4);
    if (fin) { // золотая рама
      const f = 9 * g.ease(Math.min(1, fin)); c.fillStyle = "#7a4c22"; c.fillRect(x0 - f - 2, y0 - f - 2, x1 - x0 + f * 2 + 4, y1 - y0 + f * 2 + 4);
      const q = c.createLinearGradient(x0, y0, x1, y1); ["#ffe9ad", "#c98f35", "#fff3c9", "#b67a24", "#ffdf8e"].forEach((v, i) => q.addColorStop(i / 4, v)); c.fillStyle = q; c.fillRect(x0 - f, y0 - f, x1 - x0 + f * 2, y1 - y0 + f * 2);
    }
    c.save(); c.beginPath(); c.rect(x0, y0, x1 - x0, y1 - y0); c.clip(); c.imageSmoothingQuality = "high";
    c.drawImage(P.paper, X, Y, w, h); if (!fin) c.drawImage(P.glow, X, Y, w, h); c.drawImage(P.ink, X, Y, w, h);
    // растекающаяся краска
    for (let i = anims.length - 1; i >= 0; i--) {
      const a = anims[i]; a.t += dt; if (a.t < 0) continue;
      const u = Math.min(1, a.t / a.d), R = a.far * 1.16 * (1 - Math.pow(1 - u, 2.2)) + 8, put = () => c.drawImage(a.cv, X + a.q.x0 * s, Y + a.q.y0 * s, a.cv.width * s, a.cv.height * s);
      if (u >= 1) { P.ix.drawImage(a.cv, a.q.x0, a.q.y0); anims.splice(i, 1); put(); dirty = true; continue; }
      [[1, 0.35], [0.92, 0.5], [0.83, 1]].forEach((l) => {
        c.save(); c.beginPath();
        for (let n = 0; n <= 40; n++) { const q = (n / 40) * 6.2832, r = R * l[0] * (1 + 0.07 * Math.sin(q * 5 + a.w) + 0.04 * Math.sin(q * 9 + a.w * 2)) * s; c.lineTo(X + a.x * s + Math.cos(q) * r, Y + a.y * s + Math.sin(q) * r); }
        c.clip(); c.globalAlpha = l[1]; put(); c.restore();
      });
    }
    if (!fin) { // номера
      const col = P.pots[cur] ? P.pots[cur].i : -1; c.textAlign = "center"; c.textBaseline = "middle";
      P.list.forEach((q) => {
        if (q.done) return;
        const r = q.rad * s; if (r < 3.6) return;
        const x = X + q.lx * s, y = Y + q.ly * s; if (x < x0 - 9 || x > x1 + 9 || y < y0 - 9 || y > y1 + 9) return;
        const n = P.pots[P.of[q.c]].n, f = Math.round(clamp(r * (n > 9 ? 0.98 : 1.22), 6, 19));
        c.font = (q.c === col ? "800 " : "600 ") + f + "px Montserrat, sans-serif"; c.fillStyle = q.c === col ? "#2f1d12" : "#93826f"; c.fillText(n, x, y + f * 0.05);
      });
    } else {
      const k2 = g.ease(clamp((fin - 0.5) / 1.4, 0, 1));
      if (k2 > 0) { c.save(); c.globalAlpha = k2; c.translate(X, Y); c.scale(s * K, s * K); P.art.live(c, t); c.restore(); }
      if (fin < 1.6) { const u = fin / 1.6, q = c.createLinearGradient(x0 + (x1 - x0) * (u * 1.6 - 0.5), y0, x0 + (x1 - x0) * (u * 1.6 - 0.2), y1); q.addColorStop(0, "rgba(255,255,255,0)"); q.addColorStop(0.5, "rgba(255,255,255,.55)"); q.addColorStop(1, "rgba(255,255,255,0)"); c.fillStyle = q; c.fillRect(x0, y0, x1 - x0, y1 - y0); }
    }
    for (let i = pings.length - 1; i >= 0; i--) { // подсказки: «вот здесь» и «тут другой номер»
      const p = pings[i]; p.t += dt;
      if (p.t > (p.long ? 2.2 : 0.9)) { pings.splice(i, 1); dirty = true; continue; }
      if (p.t < 0) continue;
      const u = (p.t * 1.2) % 1, x = X + p.x * s, y = Y + p.y * s;
      c.strokeStyle = p.c; c.lineWidth = 4; c.globalAlpha = 1 - u; c.beginPath(); c.arc(x, y, p.r * s + 6 + u * 26, 0, 7); c.stroke(); c.globalAlpha = 1;
      if (p.n) { c.fillStyle = "#fffdf7"; c.beginPath(); c.arc(x, y, 15, 0, 7); c.fill(); c.strokeStyle = p.c; c.lineWidth = 3; c.stroke(); c.fillStyle = "#2f1d12"; c.textAlign = "center"; c.textBaseline = "middle"; c.font = "800 15px Montserrat, sans-serif"; c.fillText(p.n, x, y + 1); }
    }
    c.restore();
  });
  g.stop = () => { if (P && !busy) store(); };
  g.need("lili-art").then(() => {
    arts = window.LiliArt.map((f) => f());
    const l = g.load("last", -1), s = l >= 0 && arts[l] ? saved(arts[l]) : null;
    if (s && s.n && s.n < s.all) openArt(l); else gallery();
  }).catch(() => g.toast("Картины не загрузились, проверь интернет", 6));
  g.debug = { get P() { return P; }, view, area, openArt, paint, choose, hint, gallery, finish, setView, fillAll(k) { P.list.slice(0, Math.floor(P.list.length * k)).forEach((q) => paint(q, q.lx, q.ly)); }, get cur() { return cur; } };
});
