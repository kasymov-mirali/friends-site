// ============================================================
// Катюша: «Какао для друга». Кружка в 3D: цвет, рисунок, какао, а сверху
// зефирки, сливки, корица, пряник. Зефирки плавают и сталкиваются по-настоящему.
// Готовую кружку с пожеланием можно отправить ссылкой: друг откроет и выпьет.
//
// Настроить: GLAZE — кружки, DRINK — какао, TOP — добавки, WISH — пожелания.
// ============================================================
Games.add("katyusha", function (g) {
  "use strict";
  const { clamp, lerp, rand, irand, pick, snd } = g, PI = Math.PI, TAU = PI * 2;
  const cv = g.canvas({ cls: "kk-cv", gl: true, dpr: g.touch ? 1.75 : 1.5 }), wait = g.el("div", "g-load", "Грею молоко…");

  // [название, цвет кружки, цвет рисунка]
  const GLAZE = { cream: ["Сливочная", "#fff1df", "#c0483f"], rose: ["Розовая", "#f2a5b4", "#fff7f0"], red: ["Красная", "#c4263a", "#fff3e6"], mint: ["Мятная", "#94d2bd", "#ffffff"], blue: ["Синяя", "#33528f", "#f4f8ff"], sun: ["Жёлтая", "#f5c453", "#a3431f"], lav: ["Лавандовая", "#b3a0ea", "#ffffff"], night: ["Тёмная", "#3a3242", "#ffd98a"] };
  const ART = { name: "Имя", hearts: "Сердечки", snow: "Снежинки", knit: "Свитер", face: "Чихнёнок", dots: "Горошек", lines: "Полоски", none: "Без рисунка" };
  const SHAPE = { classic: "Классика", round: "Пузатая", cone: "Латте" };
  const DRINK = { milk: ["Молочное", "#7d4527", "#c08a63"], dark: ["Тёмное", "#3f1f14", "#7a4a34"], white: ["Белое", "#f0dcb8", "#fff8ea"], caramel: ["Карамельное", "#b3702f", "#eab876"], mint: ["Мятное", "#7dbd9f", "#d4f2e2"], rose: ["Розовое", "#e58499", "#ffd2da"], orange: ["Апельсиновое", "#a64a1c", "#ec9a52"], magic: ["Волшебное", "#8f6fe0", "#ff9ed2"] };
  const TOP = { marsh: "Зефирки", heart: "Сердечки", cream: "Сливки", cinn: "Корица", choco: "Шоколад", caramel: "Карамель", stars: "Звёздочки", cane: "Леденец", stick: "Палочки", man: "Пряник", cookie: "Печенье", orange: "Апельсин", berry: "Малина", chih: "Чихнёнок" }, TK = Object.keys(TOP);
  const TO = { vadim: "Вадиму", zukha: "Зухе", lili: "Лили", slava: "Славе", anton: "Антону", ira: "Ире", katya: "Кате", katyusha: "Катюше", lena: "Лене", lyokha: "Лёхе", vadik: "Вадику", lera: "Лере", mirali: "Мирали" }, WHO = Object.keys(TO);
  const WISH = {
    vadim: ["Пусть каждый кадр года будет удачным, а рендер — мгновенным.", "Смеха тебе столько, чтобы щёки болели. В хорошем смысле!", "Праздник начинается там, где ты. Спасибо за это!"],
    zukha: ["Пусть удача в новом году сама сделает додеп. На тебя.", "Блеска в глазах и изумрудов в карманах!", "Пусть 2027-й окупится уже в январе."],
    lili: ["Пусть вдохновение приходит без будильника.", "Красок, тепла и огромного стола для рисования!", "Ты раскрашиваешь всё вокруг. Спасибо тебе."],
    slava: ["Пусть в новом году будет только GG и ни одного лага.", "Сильной команды, тёплых вечеров и пинга в ноль!", "Ты наш главный тиммейт. Береги себя!"],
    anton: ["Пусть всё собирается с первого раза. Даже ёлка.", "Тихого прода и громких праздников!", "Пусть пятница будет просто пятницей."],
    ira: ["Пусть о тебе заботятся так же, как ты обо всех.", "Отдыхай почаще. Мир подождёт, а какао остынет!", "Сладкого года без единого подгоревшего коржа."],
    katya: ["Пусть каждый день будет днём хорошей причёски.", "Сияй! Ты умеешь это лучше гирлянды.", "Красоты вокруг и тепла внутри!"],
    katyusha: ["Самой доброй душе — самая большая кружка.", "Обнимаем тебя в ответ. Крепко-крепко!", "Пусть тепло, которое ты даришь, вернётся втройне."],
    lena: ["Смейся громче всех: без тебя мемы не те.", "Пусть год будет на 67 из 67.", "Хорошего настроения с доставкой на дом!"],
    lyokha: ["Пусть всё работает. Само. Всегда.", "Минимум тикетов, максимум выходных!", "Если загрустишь — выключи год и включи новый."],
    vadik: ["Зачёт по всем предметам и хит на всех площадках, йоу!", "Пусть кудри вьются, а сессия закрывается.", "Твой трек ещё будет играть у всех. Йоу!"],
    lera: ["Тёплого чата, стабильного интернета и вагон сердечек!", "Пусть в эфире и за кадром будет одинаково хорошо.", "Ты светишь ярче кольцевой лампы."],
    mirali: ["Спасибо за этот сайт и за всех нас вместе!", "Пусть серверы не падают, а друзья не теряются.", "Тёплого года без ночных дежурств!"]
  };
  const fresh = () => ({ m: "cream", a: "name", f: "classic", d: "milk", t: [], who: "lyokha", w: 0, from: "" });

  g.need("gl").then(() => g.need("sweets")).then(() => {
    if (!g.alive) return; wait.remove(); const R = window.GL3 && window.GL3(cv.el, { alpha: true, keep: true, shadow: g.touch ? 1024 : 2048, sky: SKY });
    if (R) return cafe(R); g.screen({ title: "3D не запустился", text: "Браузер не дал видеокарту. Попробуй открыть сайт в Chrome.", buttons: [] });
  }).catch((x) => { console.error(x); if (g.alive && !g.debug) g.el("div", "g-load", "Не загрузилось. Проверь интернет и открой ещё раз"); });

  function cafe(R) {
    const M = R.M, P = R.P, { swirl, plate, BUILD } = window.SWEETS(R, g), HM = 1.02, WALL = 0.046;
    let S = fresh(), tab = 0, mode = "menu", queue = [], qT = 0, last = "marsh", lv = 0, lvTo = 0, pour = 0, creamK = 0, creamTo = 0, spin = 0, gift = null, stirA = 0;
    const rgb = (c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16)), tint = (c, k) => { const q = rgb(c); return [Math.pow(q[0] / 255, 1), q[1] / 255, q[2] / 255, k || 0]; };
    const prof = (t) => (S.f === "round" ? 0.38 + 0.1 * t + 0.13 * Math.sin(PI * Math.pow(t, 0.92)) : S.f === "cone" ? 0.34 + 0.2 * t : 0.45 + 0.055 * t), Rin = (y) => prof(clamp(y / HM, 0, 1)) - WALL, LY = () => lerp(0.09, 0.86, lv);

    // ============================================================
    // Рисунок на кружке — сначала на обычном холсте, потом на глине
    // ============================================================
    const AW = 1024, AH = 340, art = document.createElement("canvas"), ax = art.getContext("2d"), tex = R.texture(); art.width = AW * 2; art.height = AH * 2; ax.scale(2, 2);
    const heart = (c, x, y, s) => { c.beginPath(); c.moveTo(x, y + s * 0.8); c.bezierCurveTo(x - s * 1.5, y - s * 0.3, x - s * 0.75, y - s * 1.15, x, y - s * 0.35); c.bezierCurveTo(x + s * 0.75, y - s * 1.15, x + s * 1.5, y - s * 0.3, x, y + s * 0.8); c.fill(); };
    const flake = (c, x, y, r) => { c.save(); c.translate(x, y); c.lineWidth = r * 0.17; for (let k = 0; k < 6; k++) { c.rotate(PI / 3); c.beginPath(); c.moveTo(0, 0); c.lineTo(0, -r); c.moveTo(-r * 0.3, -r * 0.86); c.lineTo(0, -r * 0.58); c.lineTo(r * 0.3, -r * 0.86); c.moveTo(-r * 0.2, -r * 0.5); c.lineTo(0, -r * 0.32); c.lineTo(r * 0.2, -r * 0.5); c.stroke(); } c.restore(); };
    const KNIT = ["x...x...x...x...", ".x.x.x.x.x.x.x.x", "..x...x...x...x.", "................", "....x...........", "...xxx.....x.x..", "..xxxxx...xxxxx.", "...xxx....xxxxx.", "..xxxxx....xxx..", ".xxxxxxx....x...", "....x...........", "................", "..x...x...x...x.", ".x.x.x.x.x.x.x.x", "x...x...x...x..."];
    function paint() {
      const base = GLAZE[S.m][1], ink = GLAZE[S.m][2], c = ax, A = S.a, W = AW, H = AH; c.fillStyle = base; c.fillRect(0, 0, W, H); c.fillStyle = c.strokeStyle = ink; c.lineCap = c.lineJoin = "round";
      if (A === "hearts") for (let r = 0; r < 4; r++) for (let k = 0; k < 12; k++) heart(c, (k + (r % 2) * 0.5) * (W / 12) + 20, 48 + r * 80, k % 3 === r % 3 ? 21 : 14);
      if (A === "snow") for (let r = 0; r < 3; r++) for (let k = 0; k < 9; k++) flake(c, (k + (r % 2) * 0.5) * (W / 9) + 30, 66 + r * 102, (k + r) % 2 ? 41 : 25);
      if (A === "dots") for (let r = 0; r < 5; r++) for (let k = 0; k < 16; k++) { c.beginPath(); c.arc((k + (r % 2) * 0.5) * 64 + 16, 36 + r * 66, 15, 0, 7); c.fill(); }
      if (A === "lines") [[24, 12], [52, 26], [96, 9], [232, 9], [258, 26], [302, 12]].forEach((l) => c.fillRect(0, l[0], W, l[1]));
      if (A === "knit") { const sw = 16, sh = 15, vv = (x, y, col) => { c.strokeStyle = col; c.lineWidth = 5.6; c.beginPath(); c.moveTo(x + 2.6, y + 2); c.lineTo(x + 8, y + 12); c.lineTo(x + 13.4, y + 2); c.stroke(); }, b = rgb(base), dk = "rgb(" + b.map((v) => Math.round(v * 0.82)).join(",") + ")", lt = "rgb(" + b.map((v) => Math.min(255, Math.round(v * 1.05 + 6))).join(",") + ")"; c.fillStyle = dk; c.fillRect(0, 0, W, H); for (let r = 0; r < 23; r++) for (let k = 0; k < W / sw; k++) { const on = r >= 4 && r < 4 + KNIT.length && KNIT[r - 4][k % 16] === "x"; vv(k * sw, r * sh, on ? ink : lt); } }
      if (A === "face") { const x = W / 2, y = 168; c.fillStyle = "#2a2028"; [-1, 1].forEach((s) => { c.beginPath(); c.ellipse(x + s * 58, y - 14, 19, 25, 0, 0, 7); c.fill(); }); c.fillStyle = "#fff"; [-1, 1].forEach((s) => { c.beginPath(); c.arc(x + s * 58 + 6, y - 24, 7.5, 0, 7); c.fill(); }); c.fillStyle = "#ff9fb2"; [-1, 1].forEach((s) => { c.beginPath(); c.ellipse(x + s * 98, y + 24, 23, 14, 0, 0, 7); c.fill(); }); c.fillStyle = "#2a2028"; c.beginPath(); c.ellipse(x, y + 17, 15, 11, 0, 0, 7); c.fill(); c.strokeStyle = "#2a2028"; c.lineWidth = 7; c.beginPath(); c.moveTo(x - 25, y + 37); c.quadraticCurveTo(x - 12, y + 56, x, y + 38); c.quadraticCurveTo(x + 12, y + 56, x + 25, y + 37); c.stroke(); c.strokeStyle = ink; c.lineWidth = 8; for (let k = -4; k <= 4; k++) { c.beginPath(); c.moveTo(x + k * 15, 30 + Math.abs(k) * 5); c.lineTo(x + k * 21, 66 + Math.abs(k) * 7); c.stroke(); } }
      if (A === "name") { const n = name(S.who); let f = 132; const font = () => { c.font = "800 " + f + "px 'Nunito', 'Montserrat', sans-serif"; }; font(); while (c.measureText(n).width > 330 && f > 40) { f -= 6; font(); } c.textAlign = "center"; c.textBaseline = "middle"; c.fillText(n, W / 2, 172); c.lineWidth = 7; c.beginPath(); c.moveTo(W / 2 - 92, 252); c.quadraticCurveTo(W / 2 - 40, 272, W / 2 - 24, 256); c.moveTo(W / 2 + 92, 252); c.quadraticCurveTo(W / 2 + 40, 272, W / 2 + 24, 256); c.stroke(); heart(c, W / 2, 258, 15); [1, 3, 5, 7, 9, 11, 13, 15].forEach((k) => { if (Math.abs(k - 8) > 3) heart(c, k * 64, k % 4 === 1 ? 92 : 238, 16); }); c.fillRect(0, 26, W, 9); c.fillRect(0, 305, W, 9); }
      tex.set(art);
    }
    const name = (s) => (s === "mirali" ? "Мирали" : window.FRIENDS.find((f) => f.slug === s).name);

    // ============================================================
    // Модели
    // ============================================================
    const one = (max, fn, o) => { const q = R.geo(); fn(q); return R.mesh(q, max, o); };
    let mug = null, rim = null, milk = null; const N1 = 96, N2 = 34;
    function buildMug() {
      paint(); const base = rgb(GLAZE[S.m][1]), wall = [], pr = [], q = R.geo(), top = prof(1); for (let k = 0; k <= N2; k++) { const t = k / N2, e = t < 0.07 ? 0.86 + 0.14 * Math.sqrt(1 - Math.pow((0.07 - t) / 0.07, 2)) : 1; wall.push([prof(t) * e, 0.012 + t * (HM - 0.035)]); }
      const w = R.geo(); w.add(P.lathe(wall, N1), { gloss: 0.55 }); q.add(P.disc(prof(0) * 0.86, 40), { at: [0, 0.012, 0], color: base });
      pr.push([top, HM - 0.06], [top, HM - 0.023]); for (let k = 1; k <= 6; k++) { const a = (k / 6) * PI; pr.push([top - WALL / 2 + Math.cos(a) * WALL / 2, HM - 0.023 + Math.sin(a) * 0.023]); } for (let k = 1; k <= 12; k++) { const y = (1 - k / 12) * (HM - 0.1) + 0.075; pr.push([prof(y / HM) - WALL, y]); } pr.push([prof(0) * 0.6, 0.066], [0, 0.066]);
      q.add(P.lathe(pr.slice(1), N1), { gloss: 0.55, color: (x, y) => (y > HM - 0.026 ? base.map((b) => Math.min(255, b * 1.02 + 4)) : [255, 249, 240]) });
      const a = prof(0.8) - 0.03, b = prof(0.2) - 0.03, m = Math.max(a, b), h = [[a, 0.8], [m + 0.13, 0.835], [m + 0.27, 0.79], [m + 0.345, 0.66], [m + 0.34, 0.5], [m + 0.26, 0.34], [m + 0.13, 0.235], [b, 0.2]], pts = []; for (let k = 0; k < h.length - 1; k++) for (let j = 0; j < 5; j++) { const t = j / 5, p = [Math.max(0, k - 1), k, k + 1, Math.min(h.length - 1, k + 2)].map((i) => h[i]); pts.push([0, 1].map((i) => 0.5 * (2 * p[1][i] + (p[2][i] - p[0][i]) * t + (2 * p[0][i] - 5 * p[1][i] + 4 * p[2][i] - p[3][i]) * t * t + (3 * p[1][i] - p[0][i] - 3 * p[2][i] + p[3][i]) * t * t * t)).concat([0])); } pts.push([b, 0.2, 0]);
      q.add(P.tube(pts, 0.052, 14), { color: S.a === "lines" || S.a === "dots" ? GLAZE[S.m][2] : base, gloss: 0.55 }); if (mug) { mug.free(); rim.free(); } mug = R.mesh(w, 1); mug.tex = { t: tex, y: 0.012, h: HM - 0.035 }; rim = R.mesh(q, 1);
    }
    function buildMilk() { // поверхность какао: завитки пенки
      const A = rgb(DRINK[S.d][1]), B = rgb(DRINK[S.d][2]), pr = []; for (let k = 26; k >= 0; k--) pr.push([k / 26, 0]); const q = R.geo(); q.add(P.lathe(pr, 90), { gloss: 0.5, color: (x, y, z) => { const r = Math.hypot(x, z), a = Math.atan2(z, x), w = Math.sin(a * 2 + r * 9 + Math.sin(a * 3) * 0.5) * 0.5 + 0.5, e = clamp((r - 0.88) / 0.1, 0, 1), k = clamp(Math.pow(w, 2.4) * 0.72 * clamp(1.15 - r, 0, 1) + e * (0.55 + 0.4 * Math.sin(a * 23) * Math.sin(a * 11)), 0, 1); return A.map((v, i) => lerp(v, S.d === "magic" && i === 2 ? 255 : B[i], k)); } }); milk = R.mesh(q, 1, { cast: false });
    }
    const hp = []; for (let k = 0; k < 40; k++) { const a = (k / 40) * TAU; hp.push([Math.pow(Math.sin(a), 3) * 0.105, (13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a)) * 0.0066 + 0.012]); } hp.reverse();
    const soft = [[0, -0.062], [0.05, -0.062], [0.066, -0.055], [0.074, -0.036], [0.076, 0], [0.074, 0.036], [0.066, 0.055], [0.05, 0.062], [0, 0.062]];
    const Bm = { marsh: one(90, (q) => q.add(P.lathe(soft, 20), { color: "#ffffff" })), heart: one(40, (q) => q.add(plate(hp, 0.034, 0.86), { color: "#ffffff" })), berry: one(40, (q) => { const t = R.geo(); BUILD.raspberry(t); q.p = t.p.map((v, i) => (i % 3 === 1 ? v - 0.085 : v)); q.n = t.n; q.c = t.c; q.i = t.i; }), chih: one(4, (q) => { BUILD.chih(q); for (let i = 1; i < q.p.length; i += 3) q.p[i] -= 0.255; }) };
    const cinnStick = (q) => { for (const s of [[0, 0, 0, 0], [0.052, 0.02, 0.03, 0.12]]) { const o = { p: [], n: [], i: [] }; void o; q.add(P.lathe([[0.03, 0], [0.034, 0.01], [0.034, 0.62], [0.03, 0.63], [0.018, 0.63], [0.018, 0.5], [0, 0.5]], 14), { at: [s[0], s[1], s[2]], rot: [s[3], 0, s[3]], color: (x, y, z) => { const n = Math.sin(y * 60 + Math.atan2(z - s[2], x - s[0]) * 5) * 0.12 + 1; return [148 * n, 84 * n, 44 * n]; } }); } };
    const St = { cane: one(4, BUILD.cane), stick: one(4, cinnStick), man: one(4, BUILD.man), cookie: one(4, BUILD.star), orange: one(4, BUILD.orange) };
    // добавка сбоку: [углы, радиус, высота, размер, наклон наружу, повёрнута лицом к нам]
    const LEAN = { cane: [[-2.15, -0.85, -1.5], 0.2, 0.2, 2.75, 0.24, 0], stick: [[-1.15, -2.6, -1.9], 0.22, 0.3, 1.7, 0.26, 0], man: [[-1.62, -0.62, -2.7], 0.24, 0.62, 1.55, 0, 1], cookie: [[-0.42, -2.35, -1.3], 0.4, 0.8, 1.35, 0, 1], orange: [[2.85, -0.2, -1.5], 0.44, 0.86, 1.5, 0, 1] };
    const cream = one(1, (q) => q.add(swirl(0.37, 0.5, 8, 3.6, 3.2), { color: (x, y) => { const k = clamp(y / 0.4, 0, 1); return [255, 246 + k * 7, 234 + k * 12]; } })), dust = one(900, (q) => q.add(P.flat(P.ball(1, 5, 3)), { color: "#ffffff" })), dot = one(500, (q) => q.add(P.ball(1, 9, 7), { color: "#ffffff", gloss: 0.6 })), tiny = one(120, (q) => q.add(P.star(1, 0.46, 5, 0.34), { color: "#ffffff", gloss: 0.4 })), jet = one(1, (q) => q.add(P.cyl(1, 1, 1, 18), { color: "#ffffff", gloss: 0.5 }), { cast: false }), flame = one(4, (q) => q.add(P.lathe([[0, 0], [0.013, 0.012], [0.017, 0.032], [0.01, 0.062], [0, 0.092]], 10), { color: (x, y) => [255, 150 + y * 900, 60 + y * 900], glow: 1 }), { cast: false });

    // стол и всё, что на нём
    const LIGHTS = [[-1.2, 0.72], [1.35, -0.42]], table = one(1, (q) => {
      const noise = (x, z) => { const n = Math.sin(x * 12.9898 + z * 78.233) * 43758.5453; return n - Math.floor(n); }; const RT = 2.12, gr0 = P.ground(2, g.touch ? 120 : 190, () => 0); for (let i = 0; i < gr0.p.length; i += 3) { const x = gr0.p[i], z = gr0.p[i + 2]; gr0.p[i] = x * Math.sqrt(1 - (z * z) / 2) * RT; gr0.p[i + 2] = z * Math.sqrt(1 - (x * x) / 2) * RT; } q.add(P.lathe([[RT - 0.12, -0.13], [RT + 0.02, -0.1], [RT + 0.035, -0.05], [RT + 0.02, -0.008], [RT - 0.004, 0.0005]], 120), { color: "#8a5535", gloss: 0.35 }); q.add(gr0, { gloss: 0.22, color: (x, y, z) => { const pl = Math.floor(x / 0.62 + 100), f = Math.abs(((x / 0.62 + 100) % 1) - 0.5), t = 0.86 + noise(pl, 3) * 0.26, gr = Math.sin(x * 34 + Math.sin(z * 1.4 + pl * 7) * 3.4 + z * 0.6) * 0.055 + Math.sin(z * 9 + x * 60) * 0.02, k = f > 0.475 ? 0.42 : t + gr; return [156 * k, 98 * k, 62 * k]; } });
      const lace = []; for (let k = 0; k < 160; k++) { const a = (k / 160) * TAU, r = 0.94 + Math.abs(Math.sin(a * 10)) * 0.09; lace.push([Math.cos(a) * r, Math.sin(a) * r]); } q.add(plate(lace, 0.006, 0.99), { at: [0, 0.006, 0], rot: [-PI / 2, 0, 0], color: "#fbeee0" }); for (let r = 0; r < 5; r++) for (let k = 0; k < 40; k++) { const a = ((k + (r % 2) * 0.5) / 40) * TAU; q.add(P.disc(0.019, 7), { at: [Math.cos(a) * (0.6 + r * 0.075), 0.0135, Math.sin(a) * (0.6 + r * 0.075)], color: "#c79a86" }); }
      const put = (name, m, s) => { const t = R.geo(); BUILD[name](t); let i = 0; q.add({ p: t.p, n: t.n.filter((_, k) => k % 4 < 3).map((v) => v / 127), i: t.i }, { m, scale: s, gloss: name === "cane" ? 0.8 : 0.1, color: () => { const c = [t.c[i * 4], t.c[i * 4 + 1], t.c[i * 4 + 2]]; i++; return c; } }); };
      put("twig", M.make([-1.36, 0.02, -0.72], [0, 0.85, 0]), 2.7); put("twig", M.make([1.35, 0.02, 0.5], [0, 2.2, 0]), 2.3); put("twig", M.make([0.8, 0.02, -1.42], [0, -0.3, 0]), 2.5); put("star", M.make([-0.95, 0.04, 0.95], [-PI / 2 + 0.05, 0, 0.5]), 1.35); put("man", M.make([1.2, 0.05, 0.98], [-PI / 2 + 0.03, 0, -0.5]), 1.1); put("cane", M.make([-1.62, 0.055, 0.55], [PI / 2, 0, 0.9]), 1.9);
      [[-1.05, 0.16, -1.15, 0.19], [-0.72, 0.15, -1.36, 0.17], [1.6, 0.17, -0.3, 0.18]].forEach((o, i) => { q.add(P.ball(o[3], 26, 18), { at: [o[0], o[3] * 0.92, o[2]], scale: [1, 0.9, 1], gloss: 0.42, color: (x, y, z) => { const n = noise(Math.round(x * 90), Math.round(z * 90 + y * 70)) * 0.12 + 0.92; return [250 * n, 132 * n, 28]; } }); q.add(P.cyl(0.012, 0.007, 0.05, 6), { at: [o[0], o[3] * 1.78, o[2]], color: "#5b7a34" }); if (i < 2) q.add(P.ball(1, 12, 8), { at: [o[0] + 0.075, o[3] * 1.86, o[2] + 0.02], scale: [0.095, 0.007, 0.042], rot: [0.1, 0.5 + i, 0.28], color: "#3d8c46", gloss: 0.4 }); });
      for (const s of [[-1.72, 0.09, 0], [-1.6, 0.05, 0.5]]) q.add(P.cyl(0.036, 0.036, 0.62, 12), { at: [s[0] + 0.1, 0.045, s[1]], rot: [PI / 2, 0, 0.25 + s[2] * 0.4], color: "#94552d" });
      LIGHTS.forEach((p) => { q.add(P.lathe([[0, 0], [0.15, 0], [0.17, 0.03], [0.18, 0.24], [0.18, 0.24], [0.16, 0.24], [0.155, 0.15], [0, 0.15]], 26), { at: [p[0] - 0.25, 0, p[1] - 0.6], color: "#d9563f", gloss: 0.9, glow: 0.24 }); });
    }), parts = R.particles(260);

    // ============================================================
    // Физика: зефирки падают, плавают, толкаются, скатываются через край
    // ============================================================
    const balls = [], grains = [], sticks = [], drops = [], RAD = { marsh: 0.071, heart: 0.085, berry: 0.07, chih: 0.15 };
    const turn = (b, x, y, z, dt) => { const l = Math.hypot(x, y, z), a = l * dt; if (a < 1e-5) return; x /= l; y /= l; z /= l; const c = Math.cos(a), s = Math.sin(a), t = 1 - c, m = [t * x * x + c, t * x * y + s * z, t * x * z - s * y, t * x * y - s * z, t * y * y + c, t * y * z + s * x, t * x * z + s * y, t * y * z - s * x, t * z * z + c], q = b.R, o = new Array(9); for (let k = 0; k < 3; k++) for (let r = 0; r < 3; r++) o[k * 3 + r] = m[r] * q[k * 3] + m[3 + r] * q[k * 3 + 1] + m[6 + r] * q[k * 3 + 2]; b.R = o; };
    const mat = (b, s) => new Float32Array([b.R[0] * s, b.R[1] * s, b.R[2] * s, 0, b.R[3] * s, b.R[4] * s, b.R[5] * s, 0, b.R[6] * s, b.R[7] * s, b.R[8] * s, 0, b.p[0], b.p[1], b.p[2], 1]);
    const domes = () => { const k = creamK, y = LY() - 0.02; return k > 0.05 ? [[y + 0.02 * k, 0.33 * k], [y + 0.2 * k, 0.21 * k], [y + 0.36 * k, 0.1 * k]] : []; };
    let plop = 0;
    function physics(dt) {
      const Ly = LY(), wet = lv > 0.03, D = domes(), n = balls.length, lip = prof(1) - WALL / 2; plop -= dt;
      for (const b of balls) {
        const v = b.v, p = b.p, r = b.r, rho = Math.hypot(p[0], p[2]), inside = rho < lip && p[1] < HM + 0.6; v[1] -= 5.6 * dt; let sub = 0;
        if (wet && inside && rho < lip && p[1] - r < Ly) { sub = clamp((Ly - p[1] + r) / (2 * r), 0, 1); v[1] += sub * 12.6 * dt; const k = Math.exp(-dt * 5.5 * sub); v[0] *= k; v[1] *= k; v[2] *= k; b.w = b.w.map((q) => q * Math.exp(-dt * 3 * sub)); if (!b.wet) { b.wet = true; if (plop <= 0) { snd.tone({ f: rand(380, 520), f2: 150, t: 0.09, v: 0.14 }); plop = 0.05; } for (let k2 = 0; k2 < 4 && drops.length < 80; k2++) { const a = rand(TAU); drops.push({ p: [p[0] + Math.cos(a) * r, Ly + 0.01, p[2] + Math.sin(a) * r], v: [Math.cos(a) * 0.3, rand(0.6, 1.2), Math.sin(a) * 0.3], t: 0 }); } } if (b.k === "marsh" || b.k === "heart") { v[0] += Math.sin(g.t * 1.1 + b.j) * 0.03 * dt; v[2] += Math.cos(g.t * 0.9 + b.j * 2) * 0.03 * dt; } }
        p[0] += v[0] * dt; p[1] += v[1] * dt; p[2] += v[2] * dt; const damp = Math.exp(-dt * 0.5); v[0] *= damp; v[2] *= damp;
      }
      for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) { const a = balls[i], b = balls[j], x = b.p[0] - a.p[0], y = b.p[1] - a.p[1], z = b.p[2] - a.p[2], m = (a.r + b.r) * 0.97, d2 = x * x + y * y + z * z; if (d2 >= m * m || d2 < 1e-9) continue; const d = Math.sqrt(d2), nx = x / d, ny = y / d, nz = z / d, q = (m - d) * 0.42, wa = b.r / (a.r + b.r), wb = 1 - wa; a.p[0] -= nx * q * wa * 2; a.p[1] -= ny * q * wa * 2; a.p[2] -= nz * q * wa * 2; b.p[0] += nx * q * wb * 2; b.p[1] += ny * q * wb * 2; b.p[2] += nz * q * wb * 2; const rv = (b.v[0] - a.v[0]) * nx + (b.v[1] - a.v[1]) * ny + (b.v[2] - a.v[2]) * nz; if (rv < 0) { const im = rv * 0.56; for (const [o, s] of [[a, wa * 2], [b, -wb * 2]]) { o.v[0] += nx * im * s; o.v[1] += ny * im * s; o.v[2] += nz * im * s; } } }
      for (const b of balls) {
        const p = b.p, v = b.v, r = b.r, hit = (nx, ny, nz, deep, bounce) => { p[0] += nx * deep; p[1] += ny * deep; p[2] += nz * deep; const s = v[0] * nx + v[1] * ny + v[2] * nz; if (s < 0) { v[0] -= nx * s * (1 + bounce); v[1] -= ny * s * (1 + bounce); v[2] -= nz * s * (1 + bounce); } const f = Math.exp(-dt * 3.4), wx = (ny * v[2] - nz * v[1]) / r, wy = (nz * v[0] - nx * v[2]) / r, wz = (nx * v[1] - ny * v[0]) / r; b.w[0] = lerp(b.w[0], wx, 0.2); b.w[1] = lerp(b.w[1], wy, 0.2); b.w[2] = lerp(b.w[2], wz, 0.2); v[0] *= f; v[2] *= f; };
        for (const d of D) { const x = p[0], y = p[1] - d[0], z = p[2], l = Math.hypot(x, y, z) || 1e-6; if (l < d[1] + r) hit(x / l, y / l, z / l, d[1] + r - l, 0.02); }
        let rho = Math.hypot(p[0], p[2]) || 1e-6; const cx = p[0] / rho, cz = p[2] / rho;
        if (p[1] < HM - 0.02) { if (rho < lip) { const lim = Rin(p[1]) - r * 0.96; if (rho > lim) hit(-cx, 0, -cz, rho - lim, 0.1); if (p[1] < 0.066 + r) hit(0, 1, 0, 0.066 + r - p[1], 0.2); } else { const lim = prof(clamp(p[1] / HM, 0, 1)) + r; if (rho < lim) hit(cx, 0, cz, lim - rho, 0.1); } }
        { const dx = rho - lip, dy = p[1] - (HM - 0.02), l = Math.hypot(dx, dy) || 1e-6, m = r + WALL / 2; if (l < m) hit((cx * dx) / l, dy / l, (cz * dx) / l, m - l, 0.15); }
        rho = Math.hypot(p[0], p[2]); if (rho > lip && p[1] < r) { hit(0, 1, 0, r - p[1], 0.3); v[0] *= Math.exp(-dt * 1.4); v[2] *= Math.exp(-dt * 1.4); }
        if (b.k === "chih") { const a = Math.atan2(p[0], p[2]) * 0; b.yaw += ((mode === "drink" ? 0 : Math.sin(g.t * 0.5 + b.j) * 0.35) + a - b.yaw) * Math.min(1, dt * 2); const tx = clamp(v[2] * 0.6, -0.4, 0.4) + Math.sin(g.t * 1.6 + b.j) * 0.05, tz = clamp(-v[0] * 0.6, -0.4, 0.4) + Math.cos(g.t * 1.3 + b.j) * 0.05, m = M.make([0, 0, 0], [tx, b.yaw + PI / 2 - cam.home, tz]); b.R = [m[0], m[1], m[2], m[4], m[5], m[6], m[8], m[9], m[10]]; } else { turn(b, b.w[0], b.w[1], b.w[2], dt); const k = Math.exp(-dt * 0.9); b.w[0] *= k; b.w[1] *= k; b.w[2] *= k; }
      }
      for (let i = balls.length - 1; i >= 0; i--) if (Math.hypot(balls[i].p[0], balls[i].p[2]) > 4 || balls[i].p[1] < -2) balls.splice(i, 1);
    }
    function topAt(x, z) { let y = LY(), b = null; const rho = Math.hypot(x, z), k = creamK; if (k > 0.05 && rho < 0.34 * k) y = Math.max(y, LY() - 0.02 + (1 - Math.pow(rho / (0.36 * k), 1.35)) * 0.47 * k); for (const q of balls) { const dx = x - q.p[0], dz = z - q.p[2], d = q.r * q.r * 0.86 - dx * dx - dz * dz; if (d > 0) { const t = q.p[1] + Math.sqrt(d) * 0.97; if (t > y && q.p[1] < HM + 0.6) { y = t; b = q; } } } return { y, b }; }

    // ---------- Положить добавку; n — номер порции, чтобы её можно было убрать ----------
    const POWDER = { cinn: [46, 0.0105, ["#8a4a22", "#a35c2c", "#6f3a1a"]], choco: [26, 0.021, ["#3b1b11", "#54291a", "#6d3c27"]], stars: [18, 0.026, ["#ffd24d", "#ff6f9c", "#7fd8ff", "#b79bff", "#8fe3a8"]] };
    function drop(k, n) {
      const Ry = Rin(LY()) - 0.05, spot = () => { const a = rand(TAU), r = Math.sqrt(rand()) * Ry; return [Math.cos(a) * r, Math.sin(a) * r]; };
      const ball = (kind, col, i) => { if (balls.length > 74) return; const s = spot(), r = RAD[kind]; balls.push({ k: kind, n, r, c: col, j: rand(9), p: [s[0] * 0.75, 1.75 + i * 0.13, s[1] * 0.75], v: [0, -0.4, 0], w: [rand(-6, 6), rand(-6, 6), rand(-6, 6)], R: [1, 0, 0, 0, 1, 0, 0, 0, 1], yaw: 0, wet: false }); turn(balls[balls.length - 1], rand(-3, 3), rand(-3, 3), rand(-3, 3), 1); };
      if (k === "marsh") for (let i = 0; i < 6; i++) ball("marsh", i % 3 === 2 ? "#ffc4d2" : "#fffaf3", i); if (k === "heart") for (let i = 0; i < 4; i++) ball("heart", pick(["#ff9fb6", "#ff7d9c", "#fff4ee"]), i); if (k === "berry") for (let i = 0; i < 4; i++) ball("berry", "#ffffff", i);
      if (k === "chih") { ball("chih", "#ffffff", 0); balls[balls.length - 1].p = [rand(-0.1, 0.1), 1.8, 0.1]; }
      if (k === "cream") { creamTo = Math.min(1.2, creamTo ? creamTo + 0.2 : 0.86); snd.noise({ f: 1800, f2: 900, t: 0.6, v: 0.07 }); }
      if (POWDER[k]) { const q = POWDER[k]; for (let i = 0; i < q[0] && grains.length < 880; i++) { const s = spot(); grains.push({ n, x: s[0], z: s[1], s: q[1] * rand(0.7, 1.25), c: tint(pick(q[2])), t: -i * 0.011, r: [rand(PI), rand(PI), rand(PI)], star: k === "stars", b: null, y: null }); } snd.noise({ f: 5200, t: 0.5, v: 0.03 }); }
      if (k === "caramel") { const c = tint("#d07a1e"), L = 150; for (let i = 0; i < L && grains.length < 880; i++) { const u = i / L, a = u * TAU * 5.4, r = Ry * 0.9 * (0.15 + 0.85 * Math.abs(Math.sin(u * PI * 3.3))); grains.push({ n, x: Math.cos(a) * r, z: Math.sin(a) * r * 0.92, s: 0.017, c, t: -u * 1.1, r: [0, 0, 0], syr: true, b: null, y: null }); } snd.tone({ f: 300, f2: 200, t: 0.8, v: 0.04 }); }
      if (LEAN[k]) { const same = sticks.filter((s) => s.k === k).length, L = LEAN[k]; if (same >= L[0].length) { g.toast("Больше не влезет. Кружка не резиновая!"); return false; } sticks.push({ k, n, a: L[0][same], t: 0, j: rand(9) }); }
      return true;
    }
    function add(k) { if (S.t.length >= 26) { g.toast("Кружка полна! Пора дарить"); snd.bad(); return; } if (k === "chih" && S.t.filter((x) => x === "chih").length > 2) { g.toast("Чихнятам уже тесно"); return; } last = k; const n = S.t.length; if (drop(k, n) === false) return; S.t.push(k); snd.pop(1.2); keep(); }
    function undo() { if (queue.length) return; const n = S.t.length - 1; if (n < 0) return; const k = S.t.pop(); [balls, grains, sticks].forEach((a) => { for (let i = a.length - 1; i >= 0; i--) if (a[i].n === n) a.splice(i, 1); }); if (k === "cream") { const c = S.t.filter((x) => x === "cream").length; creamTo = c ? Math.min(1.2, 0.86 + (c - 1) * 0.2) : 0; } snd.tick(0.8); keep(); }
    const wipe = () => { balls.length = grains.length = sticks.length = drops.length = queue.length = 0; creamTo = 0; }, replay = (fast) => { const t = S.t.slice(); wipe(); creamK = 0; queue = t.map((k, n) => [k, n]); qT = fast ? 0.1 : 1.2; }, keep = () => { if (mode === "make") g.save("mug", S); };
    function fill(again) { if (again) lv = 0; lvTo = 1; pour = 1; }
    function look() { return Object.assign(fresh(), { m: pick(Object.keys(GLAZE)), a: pick(["name", "hearts", "snow", "knit", "face", "dots"]), f: pick(Object.keys(SHAPE)), d: pick(Object.keys(DRINK)), who: S.who, w: S.w, from: S.from, t: pick([["marsh", "marsh", "cinn", "cane"], ["cream", "caramel", "stars", "cookie"], ["cream", "choco", "man", "berry"], ["chih", "marsh", "stick"], ["heart", "heart", "marsh", "cane", "stars"], ["cream", "cinn", "orange", "stick", "marsh"]]).slice() }); }

    // ============================================================
    // Панель
    // ============================================================
    const ui = g.el("div", "kk-ui"), side = g.el("div", "kk-side", "", ui), tabsEl = g.el("div", "kk-tabs", "", side), body = g.el("div", "kk-body", "", side), foot = g.el("div", "kk-foot", "", side), tools = g.el("div", "kk-tools", "", ui), card = g.el("div", "kk-card"); ui.hidden = card.hidden = true;
    ["Кружка", "Какао", "Сверху", "Кому"].forEach((t, i) => g.btn(t, () => { tab = i; snd.tick(); panel(); }, "", tabsEl));
    g.btn("Отменить", undo, "", tools); g.btn("Удиви меня", () => { S = look(); fresh3(); fill(true); replay(); snd.whoosh(); panel(); keep(); }, "", tools); g.btn("Новая кружка", () => { const o = S; S = fresh(); S.who = o.who; S.from = o.from; wipe(); fresh3(); fill(true); tab = 0; snd.whoosh(); panel(); keep(); }, "", tools);
    const next = g.btn("Дальше", () => { if (tab < 3) { tab++; snd.tick(1.2); panel(); } else send(); }, "main", foot), shot = g.btn("Открытка", () => photo(), "", foot);
    const fresh3 = () => { buildMug(); buildMilk(); }, ava = (s) => (s === "mirali" ? '<span class="kk-ava">' + g.chih({ mood: "cool", hat: "crown" }) + "</span>" : '<span class="kk-ava"><img src="friends/' + s + '/art.svg" alt=""></span>'), wish = () => (typeof S.w === "string" ? S.w : WISH[S.who][S.w % 3]), thumbs = {};
    function panel() {
      [...tabsEl.children].forEach((b, i) => b.classList.toggle("on", i === tab)); body.innerHTML = ""; next.textContent = tab < 3 ? "Дальше" : "Отправить другу"; shot.hidden = tab < 3;
      const sw = (list, key, set) => { const w = g.el("div", "kk-sw", "", body); Object.keys(list).forEach((k) => g.btn('<i style="background:radial-gradient(circle at 38% 34%,' + list[k][list === DRINK ? 2 : 1] + "," + list[k][1] + ' 62%)"></i>' + list[k][0], () => { S[key] = k; set(); snd.pop(1.1); panel(); keep(); }, S[key] === k ? "on" : "", w)); }, chips = (list, key, set) => { const w = g.el("div", "kk-chips", "", body); Object.keys(list).forEach((k) => g.btn(list[k], () => { S[key] = k; set(); snd.pop(1.1); panel(); keep(); }, S[key] === k ? "on" : "", w)); };
      if (tab === 0) { sw(GLAZE, "m", buildMug); g.el("h4", "", "Рисунок", body); chips(ART, "a", buildMug); g.el("h4", "", "Форма", body); chips(SHAPE, "f", () => { buildMug(); replay(true); }); }
      if (tab === 1) { sw(DRINK, "d", () => { buildMilk(); pour = 0.7; lvTo = 1; if (lv > 0.9) lv = 0.55; }); }
      if (tab === 2) { const w = g.el("div", "kk-items", "", body); TK.forEach((k) => { const b = g.btn("", () => add(k), "", w); if (thumbs[k]) b.appendChild(thumbs[k]); g.el("span", "", TOP[k], b); }); g.el("p", "", "Нажимай сколько хочешь. По кружке тоже можно: ляжет ещё порция.", body); }
      if (tab === 3) {
        const w = g.el("div", "kk-who", "", body); WHO.forEach((s) => g.btn(ava(s) + "<span>" + name(s) + "</span>", () => { S.who = s; if (typeof S.w !== "string") S.w = 0; if (S.a === "name") buildMug(); snd.pop(1.1); panel(); keep(); }, S.who === s ? "on" : "", w));
        g.el("h4", "", "Пожелание", body); const t = g.el("textarea", "kk-text", "", body); t.maxLength = 160; t.rows = 3; t.value = wish(); t.setAttribute("aria-label", "Пожелание"); g.on(t, "input", () => { S.w = t.value.trim() ? t.value : 0; keep(); }); const c = g.el("div", "kk-chips", "", body); g.btn("Другое пожелание", () => { S.w = typeof S.w === "string" ? 0 : (S.w + 1) % 3; snd.tick(); panel(); keep(); body.scrollTop = 1e4; }, "", c);
        const f = g.el("input", "kk-text", "", body); f.maxLength = 24; f.placeholder = "От кого (можно не писать)"; f.value = S.from; f.setAttribute("aria-label", "От кого"); g.on(f, "input", () => { S.from = f.value; keep(); });
      }
    }

    // ---------- Ссылка с кружкой: коротко и без сервера ----------
    const b64 = (s) => btoa(String.fromCharCode(...new TextEncoder().encode(s))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, ""), un64 = (s) => new TextDecoder().decode(Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0))), idx = (o, k) => Object.keys(o).indexOf(k), at = (o, i) => Object.keys(o)[i] || Object.keys(o)[0];
    const pack = () => b64(JSON.stringify([1, idx(GLAZE, S.m), idx(ART, S.a), idx(SHAPE, S.f), idx(DRINK, S.d), S.t.map((k) => TK.indexOf(k).toString(36)).join(""), S.who, S.w, S.from.trim()]));
    function unpack(s) { try { const a = JSON.parse(un64(s)); if (!Array.isArray(a) || a[0] !== 1) return null; return { m: at(GLAZE, a[1]), a: at(ART, a[2]), f: at(SHAPE, a[3]), d: at(DRINK, a[4]), t: String(a[5] || "").slice(0, 26).split("").map((c) => TK[parseInt(c, 36)]).filter(Boolean), who: TO[a[6]] ? a[6] : "lyokha", w: typeof a[7] === "string" ? a[7].slice(0, 160) : Math.abs(a[7] | 0) % 3, from: String(a[8] || "").slice(0, 24) }; } catch (e) { return null; } }
    async function send() { const r = await g.link("kakao", pack(), "Тебе какао! Открой, пока не остыло"); if (r === "no") return; snd.win(); g.party(undefined, undefined, 60, ["💛", "☕", "✨"]); g.toast(r === "copied" ? "Ссылка скопирована! Отправь её " + TO[S.who] : "Какао в пути!", 3.4); }
    function photo() { const s = Math.min(cv.el.width, cv.el.height), c = document.createElement("canvas"), q = c.getContext("2d"), was = cur, yaw = cam.yaw, pit = cam.pitch; c.width = 1080; c.height = 1500; solo = true; cur = null; cam.yaw = cam.home - 0.12; cam.pitch = 0.42; draw(0); q.fillStyle = "#fff7ee"; q.fillRect(0, 0, 1080, 1500); q.drawImage(cv.el, (cv.el.width - s) / 2, (cv.el.height - s) / 2, s, s, 40, 40, 1000, 1000); solo = false; cur = was; cam.yaw = yaw; cam.pitch = pit; draw(0); q.textAlign = "center"; q.fillStyle = "#9c3f4d"; q.font = "800 62px 'Nunito', sans-serif"; q.fillText("Какао " + TO[S.who], 540, 1132); q.fillStyle = "#5c4247"; q.font = "600 38px 'Nunito', sans-serif"; let y = 1200, l = ""; wish().split(/\s+/).forEach((w) => { if (q.measureText(l + " " + w).width > 900 && l) { q.fillText(l, 540, y); y += 50; l = w; } else l = l ? l + " " + w : w; }); q.fillText(l, 540, y); y += 56; if (S.from.trim()) { q.font = "italic 600 34px 'Nunito', sans-serif"; q.fillText("От кого: " + S.from.trim(), 540, y); } q.fillStyle = "#b79aa0"; q.font = "600 28px 'Nunito', sans-serif"; q.fillText("Какао от Катюши · Чихнята 2027", 540, 1456); snd.tick(1.4); g.picture(c, "kakao"); }

    // ---------- Подарок: открыли ссылку ----------
    function open(o) { gift = o; S = o; mode = "gift"; ui.hidden = true; g.closeScreen(); fresh3(); lv = 0; wipe(); cam.yaw = cam.home; const c = g.screen({ title: "Тебе какао!", text: "Ещё горячее. " + (o.from.trim() ? "Передаёт " + g.esc(o.from.trim()) + "." : "От кого-то очень доброго."), buttons: [["Открыть", () => { fill(true); replay(); snd.chord([523, 659, 784], { step: 0.1, t: 0.5, v: 0.12 }); g.after(1.6 + o.t.length * 0.42, () => note()); }, "main"]] }); c.classList.add("kk-low"); }
    function note() { card.hidden = false; card.innerHTML = ""; const o = S; const h = g.el("div", "", "", card); h.innerHTML = ava(o.who); const p = g.el("p", "", "", h); g.el("b", "", "", p).textContent = name(o.who) + ", это тебе!"; g.el("span", "", "", p).textContent = wish(); if (o.from.trim()) g.el("i", "", "", p).textContent = "От кого: " + o.from.trim(); const r = g.el("div", "kk-row", "", card); g.btn("Выпить", sip, "main", r); g.btn("Сделать в ответ", () => { card.hidden = true; S = fresh(); const f = WHO.find((s) => name(s).toLowerCase() === o.from.trim().toLowerCase()); if (f) S.who = f; free(true); }, "", r); snd.win(); g.party(undefined, undefined, 40, ["💛", "✨"]); }
    let sips = 0; function sip() { if (lvTo < lv - 0.02) return; mode = "drink"; sips++; lvTo = Math.max(0, lvTo - 0.25); nod = 1; snd.noise({ f: 700, f2: 2600, t: 0.42, v: 0.16, q: 1.4 }); g.after(0.5, () => snd.tone({ f: 320, f2: 200, t: 0.1, v: 0.12 })); if (lvTo <= 0.01) g.after(0.9, () => { snd.win(); g.party(undefined, undefined, 80, ["💛", "🧡", "🤗"]); g.toast(pick(["Тепло разливается. Это называется дружба", "Выпито до дна! Стало теплее", "Усы из какао тебе к лицу"]), 3.2); card.querySelector(".main").textContent = "Налить ещё"; card.querySelector(".main").onclick = null; }); }
    let nod = 0; g.on(card, "click", (e) => { if (e.target.closest(".main") && e.target.textContent === "Налить ещё") { e.stopPropagation(); sips = 0; fill(true); replay(); e.target.textContent = "Выпить"; } }, true);
    function free(clean) { g.closeScreen(); mode = "make"; gift = null; card.hidden = true; ui.hidden = false; const o = clean ? null : g.load("mug", null); if (o && GLAZE[o.m]) S = Object.assign(fresh(), o); tab = 0; fresh3(); fill(true); replay(); panel(); cam.yaw = cam.home; }
    function menu() { mode = "menu"; ui.hidden = card.hidden = true; S = Object.assign(fresh(), { m: "red", a: "knit", d: "milk", t: ["cream", "cane", "chih", "marsh", "cinn", "man"] }); fresh3(); lv = lvTo = 1; replay(true); g.screen({ title: "Какао для друга", text: "Собери кружку, выбери, кому она, и отправь тепло по ссылке.", buttons: [["Сварить какао", () => { free(); }, "main"]] }).classList.add("kk-low"); }

    // ============================================================
    // Камера и пальцы
    // ============================================================
    const cam = { home: PI / 2, yaw: PI / 2, pitch: 0.43, zoom: 1, v: 0 }, FOV = 0.55; let cur = null, solo = false, pw = 0, ph = 0, drag = null, pinch = 0, E = [0, 1, 4], swing = 0; const fingers = new Map();
    const measure = () => { pw = ui.hidden || g.phone ? 0 : side.offsetWidth + 14; ph = !g.phone ? 0 : ui.hidden ? (card.hidden ? 0 : card.offsetHeight + 10) : side.offsetHeight + 44; };
    function camera(dt) {
      const t = Math.tan(FOV / 2), W = cv.w, H = cv.h, top = g.phone && !solo ? 46 : 0, vw = solo ? Math.min(W, H) : W - pw, vh = solo ? Math.min(W, H) : H - ph - top, tall = creamK > 0.3 || sticks.length ? 0.16 : 0, need = Math.max((0.76 + tall * 0.7) / (t * (vh / H)), (solo ? 0.8 : g.phone ? 0.9 : 0.95) / (t * (vw / H))) + 0.35, v = { d: need * cam.zoom, y: 0.56 + tall * 0.6, sx: solo ? 0 : pw / W, sy: solo ? 0 : (ph - top) / H }, k = dt ? 1 - Math.exp(-dt * 5) : 1; if (!cur) cur = Object.assign({}, v); Object.keys(v).forEach((q) => { cur[q] += (v[q] - cur[q]) * k; });
      const p = cam.pitch + Math.sin(nod * PI) * 0.16, c = Math.cos(p); E = [Math.cos(cam.yaw) * c * cur.d, cur.y + Math.sin(p) * cur.d, Math.sin(cam.yaw) * c * cur.d]; const pr = M.persp(FOV, W / H, 0.3, 40); pr[8] = cur.sx; pr[9] = -cur.sy; return { view: M.look(E, [0, cur.y, 0]), proj: pr };
    }
    g.pointer(cv.el, {
      down(p) { fingers.set(p.id, p); if (fingers.size === 2) { const [a, b] = [...fingers.values()]; pinch = Math.hypot(a.x - b.x, a.y - b.y); drag = null; return; } drag = { far: 0 }; cam.v = 0; },
      move(p) { fingers.set(p.id, p); if (fingers.size === 2) { const [a, b] = [...fingers.values()], d = Math.hypot(a.x - b.x, a.y - b.y); if (pinch) cam.zoom = clamp((cam.zoom * pinch) / d, 0.55, 1.35); pinch = d; return; } if (!drag) return; drag.far += Math.hypot(p.dx, p.dy); if (drag.far > 7) { cam.yaw += p.dx * 0.008; cam.v = p.dx * 0.008; cam.pitch = clamp(cam.pitch + p.dy * 0.005, 0.12, 1.25); } },
      up(p) { fingers.delete(p.id); pinch = 0; if (drag && drag.far <= 7) { if (mode === "make") { if (tab === 2) add(last); else { swing = 1; snd.tone({ f: 1250, f2: 1180, t: 0.25, v: 0.06 }); } } else if (!card.hidden) sip(); } drag = null; }
    });
    g.on(cv.el, "wheel", (e) => { if (!g.full && !e.ctrlKey) return; e.preventDefault(); cam.zoom = clamp(cam.zoom * (1 + Math.sign(e.deltaY) * 0.08), 0.55, 1.35); }, { passive: false });
    g.keys((e, down) => { if (!down || mode !== "make") return false; if ((e.ctrlKey || e.metaKey) && e.code === "KeyZ") { undo(); return true; } if (e.code === "ArrowLeft") { cam.yaw -= 0.16; return true; } if (e.code === "ArrowRight") { cam.yaw += 0.16; return true; } return false; });

    // ============================================================
    // Кадр
    // ============================================================
    const all = [table, dust, dot, tiny, cream, jet, flame].concat(Object.values(Bm), Object.values(St)), steam = []; for (let i = 0; i < 22; i++) steam.push({ t: i / 22, a: i * 2.4, s: rand(0.8, 1.2) }); let T0 = 0;
    function draw(dt) {
      const C = camera(dt), t = T0, Ly = LY(), sw = Math.sin(swing * PI * 4) * swing * 0.05, wob = M.make([0, 0, 0], [sw * 0.6, 0, sw]); all.forEach((m) => m.clear()); parts.clear(); mug.clear(); rim.clear(); rim.put(wob); milk.clear(); table.put(M.make([0, 0, 0])); mug.put(wob);
      if (lv > 0.02) milk.put(M.mul(wob, M.make([0, Ly, 0], [0, -stirA, 0], [Rin(Ly) + 0.004, 1, Rin(Ly) + 0.004])));
      if (creamK > 0.02) cream.put(M.mul(wob, M.make([0, Ly - 0.02, 0], [0, 0.4 - stirA * 0.2, 0], [creamK, creamK * (1 + Math.sin(t * 9) * 0.004), creamK])));
      balls.forEach((b) => { const m = Bm[b.k], s = b.k === "chih" ? 0.7 : 1; m.put(mat(b, s), b.k === "marsh" || b.k === "heart" ? tint(b.c) : undefined); });
      sticks.forEach((s) => { const L = LEAN[s.k], u = clamp(s.t, 0, 1), e = u < 1 ? (1 - g.ease(u)) * 1.1 : 0, b = u >= 1 ? Math.sin(Math.min(1, s.t - 1) * PI * 3) * Math.max(0, 1 - (s.t - 1)) * 0.06 : 0, k = Rin(HM) / 0.46; St[s.k].put(M.mul(wob, L[5] ? M.make([Math.cos(s.a) * L[1] * k, L[2] + e + Math.sin(t * 1.3 + s.j) * 0.004, Math.sin(s.a) * L[1] * k], [-0.12 + b, PI / 2 - cam.home + (s.k === "orange" ? 0.12 : -Math.cos(s.a) * 0.35), b + (s.k === "man" ? 0.06 : 0)], L[3]) : M.make([Math.cos(s.a) * L[1], L[2] + e, Math.sin(s.a) * L[1]], [0, -s.a, -L[4] * k + b], L[3]))); });
      grains.forEach((q) => { if (q.t < 0) return; const u = clamp(q.t / 0.32, 0, 1); let p; if (q.y === null) { const h = topAt(q.x, q.z); q.to = h; if (u >= 1) { q.y = h.y; if (h.b) { q.b = h.b; const d = [q.x - h.b.p[0], h.y - h.b.p[1], q.z - h.b.p[2]], r = h.b.R; q.l = [0, 1, 2].map((k) => d[0] * r[k * 3] + d[1] * r[k * 3 + 1] + d[2] * r[k * 3 + 2]); } else if (creamK > 0.05 && h.y > Ly + 0.004) q.up = (h.y - Ly) / creamK; } p = [q.x, lerp(h.y + 0.95, h.y, u * u), q.z]; } else if (q.b) { const r = q.b.R, l = q.l, o = q.b.p; p = [0, 1, 2].map((k) => o[k] + r[k] * l[0] + r[3 + k] * l[1] + r[6 + k] * l[2]); } else p = [q.x, Ly + (q.up ? q.up * creamK : 0.002), q.z]; const m = M.make(p, q.r, q.syr ? [q.s, q.s * 0.7, q.s] : q.star ? q.s : [q.s, q.s * 0.45, q.s]); (q.star ? tiny : q.syr ? dot : dust).put(m, q.c); });
      const dc = tint(DRINK[S.d][1]); drops.forEach((d) => dot.put(M.make(d.p, null, 0.013 * (1 - d.t)), dc)); if (pour > 0 && lv < lvTo) { const w = 0.05 + Math.sin(t * 21) * 0.004; jet.put(M.make([0, Ly - 0.02, -0.06], [0, 0, 0], [w, 2.6, w]), dc); }
      if (lv > 0.4 && mode !== "x") steam.forEach((s) => { const u = (s.t + t * 0.085 * s.s) % 1, r = 0.12 + u * 0.24; parts.put(Math.cos(s.a + t * 0.3 + u * 3) * r, Ly + 0.14 + u * 1.05 + creamK * 0.2, Math.sin(s.a + u * 3.4) * r, 0.2 + u * 0.36, 1, 0.97, 0.93, 0.085 * Math.sin(u * PI) * lv); });
      const lights = LIGHTS.map((p, i) => { const f = 1 + Math.sin(t * 11 + i * 4) * 0.08 + Math.sin(t * 23 + i) * 0.05, q = [p[0] - 0.25, 0.17, p[1] - 0.6]; flame.put(M.make(q, null, [1.6, f * 1.5, 1.6])); parts.put(q[0], q[1] + 0.09, q[2], 0.8, 1, 0.5, 0.2, -0.45); return { p: [q[0], 0.55, q[2]], c: [2.3 * f, 1.15, 0.5], r: 2.6 }; });
      const y = cam.yaw + 0.9, sun = [Math.cos(y) * 0.7, 0.95, Math.sin(y) * 0.7]; cv.el.style.cursor = drag && drag.far > 7 ? "grabbing" : mode === "make" && tab === 2 ? "pointer" : "grab";
      R.render({ eye: E, view: C.view, proj: C.proj, sunDir: sun, sunColor: [1.72, 1.42, 1.16], sky: [0.62, 0.56, 0.62], ground: [0.42, 0.28, 0.22], fog: [0.16, 0.1, 0.1], fogK: 0.075, expo: 0.82, wrap: 0.3, area: 2.2, center: [0, 0.4, 0], sunDist: 8, items: [table, mug, rim, cream, dust, dot, tiny, jet, flame].concat(lv > 0.02 ? [milk] : [], Object.values(Bm), Object.values(St)), parts, lights, t, shift: [cur.sx, cur.sy] });
    }
    // картинки добавок для панели
    (function () {
      const w = cv.el.width, h = cv.el.height, c0 = [0, 0, 0, 0]; cv.el.width = cv.el.height = 132; const list = all.slice(1);
      const heap = (k) => { const q = POWDER[k] || [40, 0.02, ["#d07a1e"]]; for (let i = 0; i < 70; i++) { const a = i * 2.4, r = Math.sqrt(i / 70) * 0.15, m = M.make([Math.cos(a) * r, 0.02 + (0.15 - r) * 0.5 + rand(0.01), Math.sin(a) * r], [rand(3), rand(3), rand(3)], q[1] * (k === "stars" ? 1.5 : 1.6)); (k === "stars" ? tiny : k === "caramel" ? dot : dust).put(m, tint(pick(q[2]))); } };
      TK.forEach((k) => { list.forEach((m) => m.clear()); let size = 0.2, cy = 0.05, use = list; if (POWDER[k]) heap(k); else if (k === "caramel") { size = 0.2; for (let i = 0; i < 90; i++) { const a = i * 0.21, r = 0.03 + i * 0.0015; dot.put(M.make([Math.cos(a) * r, 0.02, Math.sin(a) * r], null, 0.02), tint("#d07a1e")); } } else if (k === "cream") { cream.put(M.make([0, 0, 0], null, 0.5)); size = 0.2; cy = 0.1; } else if (Bm[k]) { size = k === "chih" ? 0.34 : 0.2; cy = 0; (k === "chih" ? [[0, 0, 0]] : [[-0.07, -0.03, 0.02], [0.075, -0.03, 0.03], [0, 0.07, -0.02]]).forEach((p, i) => { const m = k === "chih" ? M.make([0, 0.03, 0], [0, 0.15, 0]) : M.make(p, [k === "heart" ? 0.1 : 1.1 + i, 0.4 * i, i * 0.7 - 0.5]); Bm[k].put(m, k === "marsh" ? tint(i === 1 ? "#ffc4d2" : "#fffaf3") : k === "heart" ? tint(["#ff9fb6", "#fff4ee", "#ff7d9c"][i]) : undefined); }); } else { const big = { cane: 0.27, stick: 0.36, man: 0.27, cookie: 0.21, orange: 0.19 }[k]; size = big; cy = { cane: 0.22, stick: 0.31, man: 0.21, cookie: 0.13, orange: 0.13 }[k]; St[k].put(M.make([0, 0, 0], [0, k === "cane" || k === "stick" ? 0.5 : 0.15, k === "stick" ? 0.3 : 0])); }
        const e = [0.3, cy + 0.62, 1.5]; R.render({ eye: e, view: M.look(e, [0, cy, 0]), proj: M.ortho(size, size, 0.1, 6), sunDir: [0.5, 0.9, 0.7], sunColor: [1.9, 1.7, 1.5], sky: [0.95, 0.88, 0.88], ground: [0.55, 0.42, 0.4], expo: 0.85, wrap: 0.3, area: 1, items: use, nosky: true, clear: c0 }); const c = document.createElement("canvas"); c.width = c.height = 132; c.getContext("2d").drawImage(cv.el, 0, 0); thumbs[k] = c; });
      cv.el.width = w; cv.el.height = h;
    })();

    g.loop((dt, t) => {
      T0 = t; if (!drag) { cam.yaw += cam.v; cam.v *= Math.pow(0.02, dt); if (mode !== "make") cam.yaw += (cam.home + Math.sin(t * 0.35) * 0.35 - cam.yaw) * Math.min(1, dt * 0.8); } swing = Math.max(0, swing - dt * 1.6); nod = Math.max(0, nod - dt * 1.3); stirA += dt * (0.05 + (pour > 0 ? 1.1 : 0));
      if (lv < lvTo) { lv = Math.min(lvTo, lv + dt * (pour > 0 ? 0.62 : 0.4)); if (pour > 0 && Math.random() < dt * 9) { snd.noise({ f: 420 + lv * 700, f2: 600 + lv * 900, t: 0.16, v: 0.1, q: 1.2 }); if (drops.length < 60) { const a = rand(TAU); drops.push({ p: [Math.cos(a) * 0.08, LY() + 0.02, Math.sin(a) * 0.08 - 0.06], v: [Math.cos(a) * 0.5, rand(0.7, 1.4), Math.sin(a) * 0.5], t: 0 }); } } if (lv >= lvTo) { pour = 0; snd.tone({ f: 880, t: 0.3, v: 0.06 }); } } else if (lv > lvTo) lv = Math.max(lvTo, lv - dt * 0.42);
      creamK += (creamTo - creamK) * Math.min(1, dt * 4.5); if (creamTo === 0 && creamK < 0.03) creamK = 0;
      if (queue.length && (qT -= dt) <= 0 && lv > 0.75) { const q = queue.shift(); drop(q[0], q[1]); qT = mode === "menu" ? 0.12 : mode === "gift" ? 0.42 : 0.24; }
      for (let i = drops.length - 1; i >= 0; i--) { const d = drops[i]; d.t += dt * 1.4; d.v[1] -= 5 * dt; for (let k = 0; k < 3; k++) d.p[k] += d.v[k] * dt; if (d.t > 0.95 || (d.v[1] < 0 && d.p[1] < LY())) drops.splice(i, 1); } grains.forEach((q) => { if (q.y === null) q.t += dt; }); sticks.forEach((s) => { const was = s.t; s.t += dt * 2.6; if (was < 1 && s.t >= 1) snd.tone({ f: 900, f2: 700, t: 0.06, v: 0.1, type: "triangle" }); });
      const st = Math.min(0.034, dt) / 2; physics(st); physics(st); measure(); if (cv.w > 20 && mug) draw(dt);
    });
    g.stop = () => R.free();
    g.debug = { get S() { return S; }, set(o) { Object.assign(S, o); fresh3(); panel(); }, add, undo, free, menu, open, pack, unpack, sip, note, photo, send, look() { S = look(); fresh3(); fill(true); replay(); panel(); }, tab(i) { tab = i; panel(); }, cam, get info() { return { mode, lv, balls: balls.length, inside: balls.filter((b) => Math.hypot(b.p[0], b.p[2]) < 0.5).length, grains: grains.length, sticks: sticks.length, creamK, speed: Math.max(0, ...balls.map((b) => Math.hypot(...b.v))) }; } };
    (document.fonts && document.fonts.load ? document.fonts.load("800 100px 'Nunito'", "Лёха") : Promise.resolve()).catch(() => 0).then(() => { if (g.alive && S.a === "name") buildMug(); });
    const got = g.fromLink("kakao"), o = got && unpack(got); if (o) open(o); else menu();
  }
});

// Фон: тёплая комната, окно, снегопад и гирлянда
var SKY = `uniform vec2 sft;float h1(float n){return fract(sin(n)*43758.5453);}float h2(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float bx(vec2 p,vec2 b,float r){vec2 d=abs(p)-b+r;return length(max(d,0.))+min(max(d.x,d.y),0.)-r;}
void main(){vec2 s=gl_FragCoord.xy/(q*.5+.5);float as=s.x/s.y;vec2 p=vec2((q.x+sft.x)*as,q.y-sft.y);
vec3 c=mix(vec3(.40,.235,.18),vec3(.17,.095,.085),smoothstep(-.3,1.3,abs(p.x)*.55+p.y*.4));c*=.9+.1*smoothstep(.02,.06,abs(fract(p.x*2.4+.5)-.5));
vec2 w=p-vec2(0.,.52);float wd=min(1.05,as*.92);vec2 B=vec2(wd,.62);float d=bx(w,B,.05);
if(d<.02){vec3 n=mix(vec3(.36,.42,.70),vec3(.05,.085,.23),smoothstep(-.5,.62,w.y));float m=length(w-vec2(wd*.55,.3));n+=vec3(1.,.93,.74)*(smoothstep(.068,.052,m)*.6+exp(-m*5.)*.24);
n+=step(.97,h2(floor(w*26.)))*smoothstep(.2,.02,length(fract(w*26.)-.5))*.7*smoothstep(-.05,.3,w.y)*(.6+.4*sin(T*2.+floor(w.x*26.)*3.));
float h=-.2+.07*sin(w.x*3.1+1.)+.03*sin(w.x*8.);float tr=0.;for(float i=0.;i<9.;i++){float x=(h1(i*4.7)-.5)*2.2*wd,y0=-.24+.07*sin(x*3.1+1.),H=.2+h1(i*2.3)*.2;vec2 t=w-vec2(x,y0);tr=max(tr,smoothstep(.02,-.01,abs(t.x)-(H-t.y)*.36*(.75+.25*fract(t.y*11.)))*step(-.05,t.y)*step(t.y,H));}
n=mix(n,vec3(.10,.19,.27),tr*.95);n=mix(n,mix(vec3(.80,.86,1.),vec3(.50,.58,.84),smoothstep(-.1,-.6,w.y)),smoothstep(h+.02,h-.02,w.y));
vec2 k=w-vec2(-wd*.52,-.23);float hs=smoothstep(.012,-.012,bx(k,vec2(.13,.09),.01)),rf=smoothstep(.015,-.01,abs(k.x)*.75+k.y-.2)*step(.08,k.y);n=mix(n,vec3(.23,.15,.16),hs);n=mix(n,vec3(.88,.92,1.),rf);n=mix(n,vec3(1.,.80,.36),smoothstep(.01,-.008,min(bx(k-vec2(-.05,-.005),vec2(.03,.034),.004),bx(k-vec2(.05,-.005),vec2(.03,.034),.004))));
for(float i=0.;i<4.;i++){float z=5.+i*3.6;vec2 g=w*z;g.y+=T*(1.1+i*.22);g.x+=sin(T*.45+i*2.+g.y*.35)*.35;vec2 id=floor(g),f=fract(g)-.5;vec2 o=(vec2(h2(id+i),h2(id+7.+i))-.5)*.6;n+=smoothstep(.17-i*.02,.03,length(f-o))*step(.45,h2(id+3.+i))*(.62-i*.09);}
c=mix(c,n,smoothstep(.012,-.012,d));}
float fr=smoothstep(-.012,.004,d)*smoothstep(.1,.085,d);fr=max(fr,step(d,0.)*max(smoothstep(.034,.022,abs(w.x)),smoothstep(.03,.018,abs(w.y-.1))));vec3 fc=vec3(.80,.66,.55)*(.72+.35*smoothstep(-.7,.7,w.y))*(1.-.25*smoothstep(.02,.09,d));c=mix(c,fc,fr);
vec2 e=w-vec2(0.,-.70);float sl=smoothstep(.012,-.006,bx(e,vec2(wd+.17,.045),.02));c=mix(c,vec3(.72,.56,.45),sl);float sn=smoothstep(.015,-.01,bx(w-vec2(0.,-.575),vec2(wd-.02,.03+.018*sin(w.x*7.)),.03));c=mix(c,vec3(.90,.94,1.),sn*step(d,0.));
for(float i=0.;i<17.;i++){float u=(i+.5)/17.*2.-1.;float x=u*(wd+.2);vec2 b=vec2(x,.60-.12*abs(sin(u*4.712)));float r=length(w-b);vec3 l=mod(i,4.)<1.?vec3(1.,.36,.30):mod(i,4.)<2.?vec3(1.,.78,.30):mod(i,4.)<3.?vec3(.40,.85,.60):vec3(.45,.68,1.);float a=.72+.28*sin(T*1.7+i*2.4);c+=l*(smoothstep(.036,.018,r)*.95+exp(-r*13.)*.42)*a;}
c*=1.-.22*dot(q,q)*.5;o=vec4(pow(c,vec3(.92)),1.);}`;
