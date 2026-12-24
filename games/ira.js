// ============================================================
// Ира: «Кондитерская». Торт в 3D: коржи, крем, глазурь, посыпка,
// украшения кликом, надпись кремом. Можно для себя или на заказ друзьям,
// готовый торт можно сфотографировать, разрезать и съесть.
//
// Настроить: SPONGE, COAT, DRIP — вкусы и цвета, ITEMS — украшения, ORDERS — заказы.
// ============================================================
Games.add("ira", function (g) {
  "use strict";
  const { clamp, lerp, rand, irand, pick, snd } = g, PI = Math.PI, TAU = PI * 2;
  const cv = g.canvas({ cls: "ir-cv", gl: true, dpr: g.touch ? 1.75 : 1.5 }), wait = g.el("div", "g-load", "Разогреваю духовку…");

  // [название, цвет, цвет прослойки]
  const SPONGE = { vanilla: ["Ваниль", "#f0cd84", "#fff6e2"], choco: ["Шоколад", "#59301f", "#f3dfc4"], velvet: ["Красный бархат", "#a01c2b", "#fff6ef"], pistachio: ["Фисташка", "#a5bd5c", "#fffae6"], berry: ["Черника", "#8a80c8", "#fbeeff"], honey: ["Медовик", "#c5873a", "#fff3d8"] };
  const COAT = { white: ["Сливки", "#fff4ea"], pink: ["Клубника", "#ffadc4"], red: ["Красный", "#bb1f36"], mint: ["Изумруд", "#22a878"], lav: ["Лаванда", "#bfabf2"], blue: ["Голубика", "#9ccdf5"], choco: ["Шоколад", "#6d3c27"], black: ["Чёрный", "#2e272e"], mango: ["Манго", "#ffc95e"] };
  const STYLE = { smooth: "Гладкий", waves: "Волны", folds: "Складки", ombre: "Омбре", naked: "Голый торт" };
  const DRIP = { none: ["Без глазури", ""], choco: ["Тёмный шоколад", "#3b1b11"], white: ["Белый шоколад", "#fff8ea"], pink: ["Клубничная", "#ff6c98"], caramel: ["Карамель", "#d6842a"], red: ["Вишнёвая", "#b10f2c"], gold: ["Золотая", "#e0a02c"], blue: ["Черничная", "#4f7ff0"], green: ["Лаймовая", "#4fd36a"] };
  const EDGE = { none: "Без каймы", roses: "Розочки", pearls: "Жемчуг" }, EDGEC = { white: "#fff8f0", pink: "#ff9dbb", choco: "#6d3c27", gold: "#f0c052" };
  const DUST = { none: "Без посыпки", confetti: "Конфетти", pearls: "Жемчужины", snow: "Кокосовый снег", gold: "Золото" };
  const TEXTC = { choco: "#4a2415", white: "#ffffff", red: "#d3193c", gold: "#f0bd45", green: "#1c9a62", blue: "#2c5fc4" };
  const SIZE = { 1: [[1.05, 0.88]], 2: [[1.14, 0.74], [0.75, 0.66]], 3: [[1.18, 0.66], [0.84, 0.58], [0.51, 0.52]] };
  const ITEMS = { strawberry: ["Клубника", 0.25], raspberry: ["Малина", 0.17], blueberry: ["Черника", 0.13], cherry: ["Вишня", 0.19], orange: ["Апельсин", 0.3], macaron: ["Макарун", 0.27], meringue: ["Меренга", 0.24], truffle: ["Трюфель", 0.2], cane: ["Леденец", 0.2], star: ["Звезда", 0.32], man: ["Человечек", 0.34], twig: ["Веточка", 0.36], candle: ["Свеча", 0.13], spark: ["Бенгалка", 0.2], year: ["2027", 0.9], chih: ["Чихнёнок", 0.55] };

  // Заказы: w — что проверяем
  const many = (k) => (s) => s.i.filter((q) => q.k === k).length, is = (f, v) => (s) => s[f] === v, kinds = (s) => new Set(s.i.map((q) => q.k)).size;
  const ORDERS = [
    { who: "zukha", say: "Дорого-богато! Изумрудный, в два яруса и с золотом. Ставлю всё на этот торт.", w: [["Два яруса", is("t", 2)], ["Изумрудный крем", is("c", "mint")], ["Золото: глазурь или посыпка", (s) => s.d === "gold" || s.p === "gold"]], ok: "Джекпот! Даже додеп не нужен.", no: "Это не изумруд, это огурец." },
    { who: "vadim", say: "Чёрно-белый, как хороший монтаж. И красная вишня вместо носа!", w: [["Чёрный крем", is("c", "black")], ["Белая глазурь", is("d", "white")], ["Вишня", (s) => many("cherry")(s) >= 1]], ok: "Снято! Идёт в монтаж без единой склейки.", no: "Нужен ещё один дубль." },
    { who: "lili", say: "Хочу осень: медовик, карамель и апельсины. Чтобы пахло какао и листьями.", w: [["Коржи «Медовик»", is("s", "honey")], ["Карамельная глазурь", is("d", "caramel")], ["Апельсин, хотя бы 3", (s) => many("orange")(s) >= 3]], ok: "Легенда! Сначала нарисую, потом съем.", no: "Красок не хватает…" },
    { who: "slava", say: "Торт на победу! Красный, три яруса и свечи. Хедшот по калориям.", w: [["Три яруса", is("t", 3)], ["Красный крем", is("c", "red")], ["Свечи, хотя бы 4", (s) => many("candle")(s) >= 4]], ok: "GG WP. Торт — имба.", no: "Потрачено. Реванш!" },
    { who: "anton", say: "Тёмная тема: чёрный крем, зелёная глазурь. И надпись, любая, лишь бы без багов.", w: [["Чёрный крем", is("c", "black")], ["Лаймовая глазурь", is("d", "green")], ["Любая надпись", (s) => s.x.trim().length > 0]], ok: "Задеплоено прямо в желудок.", no: "Не прошло код-ревью." },
    { who: "katya", say: "Розовый, с розочками и блеском. Чтобы на фото было вау!", w: [["Клубничный крем", is("c", "pink")], ["Кайма из розочек", is("b", "roses")], ["Жемчужины", is("p", "pearls")]], ok: "Торт с укладкой! Беру на фотосессию.", no: "Ему бы к нам в салон…" },
    { who: "katyusha", say: "Нежный и уютный: ваниль, меренги и веточка ёлки. И по кусочку каждому.", w: [["Ванильные коржи", is("s", "vanilla")], ["Меренга, хотя бы 4", (s) => many("meringue")(s) >= 4], ["Веточка ёлки", (s) => many("twig")(s) >= 1]], ok: "Обнимаю этот торт. И всю кухню.", no: "Всё равно вкусно, правда-правда." },
    { who: "lena", say: "Конфетти, надпись «67» и побольше безумия!", w: [["Посыпка «Конфетти»", is("p", "confetti")], ["Надпись с «67»", (s) => /6\s*7/.test(s.x)], ["4 разных украшения", (s) => kinds(s) >= 4]], ok: "СИКС СЕВЕН! Ору!", no: "Мем не засчитан." },
    { who: "lyokha", say: "Синий, как экран… ну вы поняли. С пряничным человечком и звездой.", w: [["Голубой крем", is("c", "blue")], ["Пряничный человечек", (s) => many("man")(s) >= 1], ["Пряничная звезда", (s) => many("star")(s) >= 1]], ok: "Работает! Тикет закрыт.", no: "А вы пробовали выключить и включить духовку?" },
    { who: "vadik", say: "Йоу! Всё шоколадное, а сверху леденцы, как микрофоны.", w: [["Шоколадные коржи", is("s", "choco")], ["Шоколадный крем", is("c", "choco")], ["Леденцы, хотя бы 3", (s) => many("cane")(s) >= 3]], ok: "Бит сладкий, флоу кремовый. Йоу!", no: "Не попал в ритм, йоу." },
    { who: "lera", say: "Лавандовый, с макарунами и бенгальским огнём. Чат очень просит!", w: [["Лавандовый крем", is("c", "lav")], ["Макаруны, хотя бы 3", (s) => many("macaron")(s) >= 3], ["Бенгальский огонь", (s) => many("spark")(s) >= 1]], ok: "Чат в сердечках, донат на второй торт!", no: "Чат ставит грустный смайл." },
    { who: "mirali", say: "Торт на всю компанию: три яруса, «2027» и Чихнёнок наверху.", w: [["Три яруса", is("t", 3)], ["Топпер «2027»", (s) => many("year")(s) >= 1], ["Чихнёнок", (s) => many("chih")(s) >= 1]], ok: "Огонь! Заливаю на сайт.", no: "Исправь, закоммить и запушь." }
  ];
  const NAMES = ["Мамми рекомендует", "Диета с понедельника", "Калории не считаются", "Оливье завидует", "Третий кусок", "Не торт? Торт!", "Без маникюра не трогать", "Ещё чуть-чуть", "Для своих", "После курантов"];
  const YUM = ["Ням!", "М-м-м…", "Крошки не считаются", "Диета с понедельника", "Кто съел розочку?!", "Ещё кусочек, и всё", "Чай остыл, а торт нет", "Остановись. Или нет"];
  const clean = () => ({ t: 1, s: "vanilla", c: "white", y: "smooth", d: "none", b: "none", bc: "white", p: "none", x: "", xc: "choco", i: [] });

  g.need("gl").then(() => g.need("sweets")).then(() => {
    if (!g.alive) return; wait.remove(); if (window.GL3) { const R = window.GL3(cv.el, { alpha: true, keep: true, shadow: g.touch ? 1024 : 2048, sky: SKY }); if (R) return kitchen(R); }
    g.screen({ title: "3D не запустился", text: "Браузер не дал видеокарту. Попробуй открыть сайт в Chrome.", buttons: [] });
  }).catch((x) => { console.error(x); if (g.alive && !g.debug) g.el("div", "g-load", "Не загрузилось. Проверь интернет и открой ещё раз"); });

  function kitchen(R) {
    const M = R.M, P = R.P, TABLE = -0.62, W1 = TAU / 9;
    let S = clean(), hist = [], tab = 0, tool = "strawberry", ring = false, order = null, mode = "menu", seedN = 1;

    // ============================================================
    // Формы
    // ============================================================
    const { skin, swirl, plate, along, fib, starPts, BUILD } = window.SWEETS(R, g); void starPts; // формы сладостей — в sweets.js
    const crumb = (c, k) => { const n = [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16)); return () => { const d = 1 + rand(-k, k); return [n[0] * d, n[1] * d, n[2] * d]; }; };
    const rgb = (c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));
    const one = (max, fn, o) => { const q = R.geo(); fn(q); return R.mesh(q, max, o); };
    const macaron = (c) => (q) => { const pr = [[0, 0], [0.09, 0.004], [0.122, 0.022], [0.128, 0.045], [0.126, 0.052]]; [["", 0], ["t", 0.158]].forEach((s, i) => { const m = M.make([0, s[1], 0], [i ? PI : 0, 0, 0]); q.add(P.lathe(pr, 26), { m, color: c, gloss: 0.3 }); q.add(skin(66, 5, (u, v) => { const a = u * TAU, r = 0.126 + Math.sin(v * PI) * (0.008 + 0.004 * Math.cos(a * 22)); return [Math.cos(a) * r, 0.05 + v * 0.017, Math.sin(a) * r]; }), { m, color: c }); }); q.add(P.lathe([[0.1, 0.06], [0.119, 0.072], [0.119, 0.086], [0.1, 0.098]], 24), { color: "#fff6ea" }); };
    const MACS = ["#ff8fb0", "#8fd8b4", "#c4a8f5", "#ffd07a"], B = { macaron: MACS.map((c) => one(60, macaron(c))) };
    Object.keys(BUILD).forEach((k) => { B[k] = one(k === "chih" || k === "year" ? 6 : 90, BUILD[k]); });
    const bit = { rose: one(130, (q) => q.add(swirl(0.108, 0.155, 7, 3, 2.2), { color: "#ffffff" })), pearl: one(1500, (q) => q.add(P.ball(1, 9, 7), { color: "#ffffff", gloss: 0.85 })), rod: one(900, (q) => q.add(P.box(0.052, 0.014, 0.014, 0.006, 2), { color: "#ffffff", gloss: 0.4 })), flake: one(900, (q) => q.add(P.flat(P.ball(1, 5, 3)), { color: "#ffffff" })), dot: one(1500, (q) => q.add(P.ball(1, 9, 6), { color: "#ffffff", gloss: 0.4 })), flame: one(100, (q) => q.add(P.lathe([[0, 0], [0.013, 0.012], [0.017, 0.032], [0.01, 0.062], [0, 0.092]], 10), { color: (x, y) => [255, 150 + y * 900, 60 + y * 900], glow: 1 }), { cast: false }) };

    // стол, подставка и мелочи вокруг
    const deco = one(1, (q) => {
      q.add(P.lathe([[2.5, -0.3], [2.72, -0.22], [2.74, -0.1], [2.7, 0], [2.7, 0], [2, 0], [1.4, 0], [0.7, 0], [0, 0]], 90), { at: [0, TABLE, 0], color: "#651a2e", gloss: 0.1 });
      const lace = []; for (let k = 0; k < 144; k++) { const a = (k / 144) * TAU, r = 1.72 + Math.abs(Math.sin(a * 12)) * 0.12; lace.push([Math.cos(a) * r, Math.sin(a) * r]); } q.add(plate(lace, 0.004, 0.995), { at: [0, TABLE + 0.006, 0], rot: [-PI / 2, 0, 0], color: "#fff3ea" }); for (let k = 0; k < 24; k++) { const a = ((k + 0.5) / 24) * TAU; q.add(P.disc(0.045, 10), { at: [Math.cos(a) * 1.68, TABLE + 0.013, Math.sin(a) * 1.68], color: "#651a2e" }); q.add(P.disc(0.022, 8), { at: [Math.cos(a + 0.13) * 1.6, TABLE + 0.013, Math.sin(a + 0.13) * 1.6], color: "#651a2e" }); }
      q.add(P.lathe([[0.62, 0], [0.64, 0.03], [0.5, 0.08], [0.2, 0.16], [0.14, 0.26], [0.17, 0.38], [0.4, 0.5], [1.3, 0.555], [1.42, 0.6], [1.42, 0.62], [1.36, 0.62], [0, 0.62]], 84), { at: [0, TABLE, 0], color: "#fff6f0", gloss: 0.8 }); q.add(P.torus(1.425, 0.017, 96, 8), { at: [0, -0.008, 0], color: "#eebc55", gloss: 1 });
      const tw = R.geo(); BUILD.twig(tw); const cp = (o) => ({ p: o.p, n: o.n.filter((_, i) => i % 4 < 3).map((v) => v / 127), i: o.i }); const T = cp(tw), tc = tw.c; [[0.5, 2.25, 0.4], [2.7, 2.2, 2.2], [4.6, 2.3, 4.4], [3.6, 2.12, 0.9], [5.7, 2.2, 1.9]].forEach((s) => { let i = 0; q.add(T, { at: [Math.cos(s[0]) * s[1], TABLE + 0.02, Math.sin(s[0]) * s[1]], rot: [0, s[2], 0], scale: 2, color: () => { const c = [tc[i * 4], tc[i * 4 + 1], tc[i * 4 + 2]]; i++; return c; } }); });
      [[1.1, 2.3], [3.2, 2.35], [5.2, 2.25]].forEach((s) => q.add(P.lathe([[0, 0], [0.13, 0], [0.15, 0.03], [0.16, 0.2], [0.16, 0.2], [0.14, 0.2], [0.14, 0.1], [0, 0.1]], 22), { at: [Math.cos(s[0]) * s[1], TABLE, Math.sin(s[0]) * s[1]], color: "#ff4c5e", gloss: 0.9, glow: 0.18 }));
    });
    const TEA = [[1.1, 2.3], [3.2, 2.35], [5.2, 2.25]].map((s) => [Math.cos(s[0]) * s[1], TABLE + 0.12, Math.sin(s[0]) * s[1]]);
    const dish = one(1, (q) => { q.add(P.lathe([[0.2, 0], [0.42, 0.025], [0.5, 0.05], [0.5, 0.06], [0.4, 0.04], [0, 0.03]], 48), { color: "#fff6f0", gloss: 0.8 }); q.add(P.torus(0.5, 0.01, 50, 6), { at: [0, 0.055, 0], color: "#eebc55", gloss: 1 }); }, { at: false });
    const parts = R.particles(700), sparks = [], smoke = [];

    // ============================================================
    // Торт из рецепта S
    // ============================================================
    const TALL = { chih: 0.76, year: 0.5, spark: 0.62, candle: 0.36, cane: 0.44, man: 0.42, star: 0.3, cherry: 0.33, orange: 0.28 }; let crown = 0;
    let body = null, sliceM = null, inst = [], lay = [], gap = 0, cutFrom = 0, sl = null, bounce = 0, lit = true, textA = PI / 2;
    const layers = () => { let y = 0; return SIZE[S.t].map((q, i) => { const o = { i, R: q[0], H: q[1], y0: y }; y += q[1]; return o; }); };
    const nextR = (i) => (lay[i + 1] ? lay[i + 1].R : 0), total = () => lay.reduce((a, q) => a + q.H, 0);
    const zone = (a) => { if (!gap && !sl) return 0; const d = (((a - cutFrom) % TAU) + TAU) % TAU; return d < gap ? 2 : sl && d < gap + W1 ? 1 : 0; };
    const srnd = (s) => { let v = s * 7919 + 17; return () => (v = (v * 16807) % 2147483647) / 2147483647; };

    function shell(q, l, a0, a1) { // бока и верх одного яруса
      const { R: r, H, y0 } = l, sp = rgb(SPONGE[S.s][1]), cr = rgb(SPONGE[S.s][2]), co = rgb(COAT[S.c][1]), wh = [255, 246, 238], naked = S.y === "naked", seg = Math.max(6, Math.round((a1 - a0) / TAU * (S.y === "folds" ? 252 : 110))), pr = [], n = S.y === "waves" ? 44 : naked ? 34 : 12;
      const bandAt = (y) => { const t = y / H; return Math.abs(t - 0.35) < 0.045 || Math.abs(t - 0.68) < 0.045 || t > 0.965; };
      for (let k = 0; k <= n; k++) { const y = (k / n) * (H - 0.06); pr.push([naked ? r - 0.03 + (bandAt(y) ? 0.016 : 0) : r, y]); } if (naked) pr.push([r - 0.035, H - 0.02], [r - 0.07, H]); else for (let k = 1; k <= 4; k++) { const b = (k / 4) * PI / 2; pr.push([r - 0.06 + Math.cos(b) * 0.06, H - 0.06 + Math.sin(b) * 0.06]); } [0.8, 0.5, 0.2, 0].forEach((k) => pr.push([r * k, H]));
      const mod = (a, y, rr) => { if (rr < r - 0.05 || naked) return 0; const e = clamp((H - y) / 0.09, 0, 1); return S.y === "waves" ? Math.sin((y / 0.105) * TAU) * 0.016 * e : S.y === "folds" ? Math.cos(a * 30) * 0.021 * e : Math.sin(a * 5 + y * 8) * 0.0025; };
      const pt = (j, a) => { const s = pr[clamp(j, 0, pr.length - 1)], k = s[0] + mod(a, s[1], s[0]); return [Math.cos(a) * k, s[1] + y0, Math.sin(a) * k]; }, o = { p: [], n: [], i: [] }, L = pr.length;
      for (let s = 0; s <= seg; s++) { const a = lerp(a0, a1, s / seg); for (let j = 0; j < L; j++) { const p = pt(j, a), u = pt(j + 1, a), d = pt(j - 1, a), x = pt(j, a + 0.01), y = pt(j, a - 0.01), V = [u[0] - d[0], u[1] - d[1], u[2] - d[2]], U = [x[0] - y[0], x[1] - y[1], x[2] - y[2]]; let nn = [V[1] * U[2] - V[2] * U[1], V[2] * U[0] - V[0] * U[2], V[0] * U[1] - V[1] * U[0]]; const z = Math.hypot(nn[0], nn[1], nn[2]); nn = z > 1e-9 && j < L - 3 ? nn.map((v) => v / z) : [0, 1, 0]; o.p.push(p[0], p[1], p[2]); o.n.push(nn[0], nn[1], nn[2]); } }
      for (let s = 0; s < seg; s++) for (let j = 0; j < L - 1; j++) { const a = s * L + j, b = a + 1, c = a + L, e = c + 1; o.i.push(a, b, e, a, e, c); }
      q.add(o, { gloss: S.y === "naked" ? 0.05 : 0.22, color: (x, y) => { const Y = y - y0; if (naked) { if (Y > H - 0.03 || bandAt(Y)) return cr; const d = 1 + rand(-0.1, 0.1), e = rand() < 0.35 ? 0.35 : 0; return sp.map((v, i) => lerp(v * d, cr[i], e)); } if (S.y === "ombre") { const k = clamp((y / total()) * 1.15 - 0.05, 0, 1); return co.map((v, i) => lerp(v, wh[i], k)); } return co; } });
    }
    function face(q, l, a, side) { // разрез: слои видны
      const { R: r, H, y0 } = l, sp = rgb(SPONGE[S.s][1]), cr = rgb(SPONGE[S.s][2]), co = S.y === "naked" ? cr : rgb(COAT[S.c][1]), dr = S.d !== "none" ? rgb(DRIP[S.d][1]) : co, nr = 26, ny = 40, o = { p: [], n: [], i: [] }, c = Math.cos(a), s = Math.sin(a), rr = r - (S.y === "naked" ? 0.03 : 0);
      for (let i = 0; i <= nr; i++) for (let j = 0; j <= ny; j++) { const x = (i / nr) * rr, y = (j / ny) * H; o.p.push(c * x, y + y0, s * x); o.n.push(side * -s, 0, side * c); }
      for (let i = 0; i < nr; i++) for (let j = 0; j < ny; j++) { const A = i * (ny + 1) + j, b = A + 1, d = A + ny + 1, e = d + 1; side < 0 ? o.i.push(A, b, e, A, e, d) : o.i.push(A, e, b, A, d, e); }
      q.add(o, { color: (x, y, z) => { const t = (y - y0) / H, d = Math.hypot(x, z); if (t > 0.975 && l.i === lay.length - 1) return dr; if (S.y !== "naked" && (d > r - 0.055 || t > 0.95)) return co; if (Math.abs(t - 0.35) < 0.04 || Math.abs(t - 0.68) < 0.04) return cr; const k = 1 + rand(-0.13, 0.11); return sp.map((v) => v * k); } });
    }
    function glaze(q, l, a0, a1) { // шапка глазури с подтёками
      const { R: r, H, y0 } = l, c = DRIP[S.d][1], gl = S.d === "gold" ? 1 : 0.88, rnd = srnd(l.i * 31 + 5), e = S.y === "folds" ? 0.026 : 0.018, n = Math.round(r * 24), seg = Math.max(5, Math.round((a1 - a0) / TAU * 96)), w = a1 - a0;
      q.add(P.lathe([[r + e - 0.012, H - 0.085], [r + e + 0.012, H - 0.06], [r + e + 0.012, H - 0.03], [r - 0.012, H + 0.018], [r - 0.07, H + 0.024], [r * 0.6, H + 0.024], [0, H + 0.024]], seg, w), { m: M.make([0, y0, 0], [0, -a0, 0]), color: c, gloss: gl });
      for (let k = 0; k < n; k++) { const a = (k / n) * TAU + (rnd() - 0.5) * 0.1, len = 0.05 + Math.pow(rnd(), 1.4) * 0.36 * H + 0.05, rad = 0.032 + rnd() * 0.016; if (zone2(a, a0, a1)) { const R1 = r + e - 0.006, y1 = y0 + H - 0.05, x = Math.cos(a), z = Math.sin(a), pts = []; for (let j = 0; j <= 6; j++) pts.push([x * R1, y1 - (j / 6) * len, z * R1]); q.add(P.tube(pts, (u) => rad * (0.86 + 0.24 * u * u), 10), { color: c, gloss: gl }); q.add(P.ball(rad * 1.1, 12, 9), { at: [x * R1, y1 - len, z * R1], scale: [1, 1.12, 1], color: c, gloss: gl }); } }
    }
    const zone2 = (a, a0, a1) => (((a - a0) % TAU) + TAU) % TAU < a1 - a0;
    function solid(a0, a1) { const q = R.geo(), cut = a1 - a0 < TAU - 0.001; lay.forEach((l) => { shell(q, l, a0, a1); if (S.d !== "none") glaze(q, l, a0, a1); if (cut) { face(q, l, a0, -1); face(q, l, a1, 1); } }); return R.mesh(q, 1, { at: false }); }

    // места мелочей: a — угол (для разреза), m — матрица, t — цвет
    function build() {
      lay = layers(); if (body) body.free(); if (sliceM) { sliceM.free(); sliceM = null; } body = null; inst = []; const rest = TAU - gap - (sl ? W1 : 0);
      if (rest > 0.02) body = solid(cutFrom + gap + (sl ? W1 : 0), cutFrom + TAU); if (sl) sliceM = solid(cutFrom + gap, cutFrom + gap + W1);
      const add = (mesh, a, m, t) => inst.push({ mesh, a, m, t, z: zone(a) }), tint = (c) => rgb(c).map((v) => v / 255);
      lay.forEach((l) => {
        const rn = srnd(l.i * 97 + 3), eg = tint(EDGEC[S.bc]);
        if (S.b === "roses") { const r = l.R - 0.115, n = Math.floor((TAU * r) / 0.225); for (let k = 0; k < n; k++) { const a = (k / n) * TAU; add(bit.rose, a, M.make([Math.cos(a) * r, l.y0 + l.H + (S.d !== "none" ? 0.012 : -0.006), Math.sin(a) * r], [0, k, 0], 1), eg); } }
        if (S.b !== "none") { const r = l.R + 0.022, n = Math.floor((TAU * r) / 0.078); for (let k = 0; k < n; k++) { const a = (k / n) * TAU; add(bit.pearl, a, M.make([Math.cos(a) * r, l.y0 + 0.034, Math.sin(a) * r], null, 0.04), eg); } }
        if (S.b === "pearls") { const r = l.R - 0.05, n = Math.floor((TAU * r) / 0.082); for (let k = 0; k < n; k++) { const a = (k / n) * TAU; add(bit.pearl, a, M.make([Math.cos(a) * r, l.y0 + l.H + 0.03, Math.sin(a) * r], null, 0.041), eg); } }
        if (S.p !== "none") { // посыпка: сверху ровно, на боках гуще внизу
          const N = Math.round(l.R * (S.p === "pearls" ? 95 : 185)), top = l.y0 + l.H + (S.d !== "none" ? 0.026 : 0.004), C = { confetti: ["#ff3d6e", "#ffd24d", "#36c5ff", "#5fd86b", "#ffffff", "#a86bff"], pearls: ["#fff6ea", "#ffffff", "#f3cf86"], snow: ["#ffffff", "#f3f8ff"], gold: ["#ffcb45", "#ffe08a", "#e8a92a"] }[S.p];
          for (let k = 0; k < N; k++) { const a = rn() * TAU, up = k < N * 0.45, c = tint(C[Math.floor(rn() * C.length)]); let p, rot; if (up) { const r0 = nextR(l.i) + 0.03, r = Math.sqrt(lerp(r0 * r0, Math.pow(l.R - 0.06, 2), rn())); p = [Math.cos(a) * r, top, Math.sin(a) * r]; rot = [0, rn() * 6, 0]; } else { const y = Math.pow(rn(), 2.2) * l.H * 0.62 + 0.03, r = l.R + (S.y === "naked" ? -0.02 : 0.006); p = [Math.cos(a) * r, l.y0 + y, Math.sin(a) * r]; rot = [rn() * 6, PI / 2 - a, rn() * 6]; } if (S.p === "confetti") add(bit.rod, a, M.make(p, up ? rot : [0, PI / 2 - a, rn() * 6], 1), c); else if (S.p === "pearls") add(bit.pearl, a, M.make(p, null, 0.014 + rn() * 0.016), c); else { const s = S.p === "snow" ? 0.016 : 0.021; add(bit.flake, a, M.make(p, rot, up ? [s * 1.6, s * 0.35, s] : [s * 1.5, s, s * 0.35]), c); } }
        }
      });
      if (S.x.trim()) { const l = lay[0], d = dots(S.x.trim()), k = Math.min(0.0052, (2.35 * l.R) / d.w), r = l.R + (S.y === "folds" ? 0.034 : S.y === "naked" ? -0.012 : 0.014), c = tint(TEXTC[S.xc]); d.p.forEach((q) => { const a = textA - (q[0] * k) / l.R; add(bit.dot, a, M.make([Math.cos(a) * r, l.H * 0.36 + q[1] * k, Math.sin(a) * r], null, Math.max(0.0115, k * 3.9)), c); }); }
      crown = 0; S.i.forEach((q, j) => { const w = place(q); if (w) crown = Math.max(crown, w.p[1] + (TALL[q.k] || 0.2) - total()); if (w) inst.push({ mesh: q.k === "macaron" ? B.macaron[q.n % 4] : B[q.k], a: q.a, m: w.m, z: Math.hypot(w.p[0], w.p[2]) < 0.14 ? (gap + (sl ? W1 : 0) > TAU * 0.72 ? 2 : 0) : zone(q.a), item: q, j }); });
    }
    // место украшения: сверху яруса или на боку
    function place(q) {
      const l = lay[q.l]; if (!l) return null; const flat = q.k === "star" || q.k === "man" || q.k === "year" || q.k === "chih", w = ITEMS[q.k][1] / 2, sc = q.k === "year" ? clamp(l.R * 0.95, 0.62, 1) : q.k === "chih" ? 1.12 : 1; let p, rot;
      if (q.s) { const r = l.R + (S.y === "naked" ? -0.03 : S.y === "folds" ? 0.02 : 0.005), n = [Math.cos(q.a), 0, Math.sin(q.a)], y = l.y0 + clamp(q.v, 0.12, 0.9) * l.H; if (flat) { p = [n[0] * (r + 0.024), y - 0.14, n[2] * (r + 0.024)]; rot = [0, PI / 2 - q.a, 0]; } else { p = [n[0] * r, y, n[2] * r]; const m = M.mul(M.make(p, [PI / 2, PI / 2 - q.a, 0]), M.make([0, -0.012, 0], [0, q.o, 0])); return { m, p, l }; } }
      else { const inner = nextR(q.l), r = inner ? clamp(q.v * l.R, Math.min(inner + w * 0.8, l.R - 0.06), l.R - w * 0.5) : Math.min(q.v * l.R, l.R - Math.min(w, 0.1) * 0.5), up = S.b === "roses" && r > l.R - 0.24 && r > 0.15 ? 0.1 : S.b === "pearls" && r > l.R - 0.13 ? 0.03 : 0; p = [Math.cos(q.a) * r, l.y0 + l.H + (S.d !== "none" ? 0.02 : -0.004) + up, Math.sin(q.a) * r]; rot = [0, flat ? (r < 0.12 ? PI / 2 - textA : PI / 2 - q.a) : q.o, 0]; }
      return { m: M.make(p, rot, sc), p, l };
    }

    // надпись кремом: рисуем шрифтом, оставляем «скелет» букв, по нему кладём капли
    const memo = {};
    function dots(str) {
      if (memo[str]) return memo[str]; const c = document.createElement("canvas"), q = c.getContext("2d", { willReadFrequently: true }), F = "600 54px 'Montserrat Alternates', 'Montserrat', sans-serif"; q.font = F; const w = Math.ceil(q.measureText(str).width) + 10, h = 84; c.width = w; c.height = h; q.font = F; q.textBaseline = "middle"; q.fillText(str, 5, h / 2);
      const d = q.getImageData(0, 0, w, h).data, a = new Uint8Array(w * h); for (let i = 0; i < a.length; i++) a[i] = d[i * 4 + 3] > 110 ? 1 : 0;
      for (let go = true; go;) { go = false; for (const st of [0, 1]) { const del = []; for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) { const i = y * w + x; if (!a[i]) continue; const n = [a[i - w], a[i - w + 1], a[i + 1], a[i + w + 1], a[i + w], a[i + w - 1], a[i - 1], a[i - w - 1]]; let s = 0, t = 0; for (let k = 0; k < 8; k++) { s += n[k]; if (!n[k] && n[(k + 1) % 8]) t++; } if (s < 2 || s > 6 || t !== 1) continue; if (st ? n[0] * n[2] * n[6] || n[0] * n[4] * n[6] : n[0] * n[2] * n[4] || n[2] * n[4] * n[6]) continue; del.push(i); } if (del.length) { go = true; del.forEach((i) => (a[i] = 0)); } } }
      const p = []; for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (a[y * w + x] && !p.some((s) => Math.abs(s[2] - x) < 2.1 && Math.abs(s[3] - y) < 2.1)) p.push([x - w / 2, h / 2 - y, x, y]); return (memo[str] = { p: p.slice(0, 1450), w });
    }

    // ============================================================
    // Изменения рецепта
    // ============================================================
    const snap = () => JSON.stringify(S);
    function change(fn, quiet) { if (gap || sl) whole(); hist.push(snap()); if (hist.length > 60) hist.shift(); fn(); S.i = S.i.filter((q) => q.l < S.t); build(); if (!quiet) { bounce = 1; snd.pop(); } save(); panel(); check(); }
    function undo() { if (!hist.length) return; if (gap || sl) whole(); S = JSON.parse(hist.pop()); build(); snd.tick(0.8); save(); panel(); check(); }
    const save = () => { if (!order && mode === "make") g.save("cake", S); };
    const whole = () => { gap = 0; sl = null; lay.length && build(); cutBtn(); };
    const item = (k, l, s, a, v, o) => ({ k, l, s: s ? 1 : 0, a: (a % TAU + TAU) % TAU, v, o: o === undefined ? rand(TAU) : o, n: seedN++ });
    const circle = (k, l, s, v, n, off) => { const o = []; for (let i = 0; i < n; i++) o.push(item(k, l, s, (i / n) * TAU + (off || 0), v)); return o; };

    // готовые красивые торты: для меню и кнопки «Удиви меня»
    const LOOKS = [
      () => ({ t: 2, s: "velvet", c: "white", y: "smooth", d: "red", b: "roses", bc: "white", p: "pearls", x: "С Новым годом!", xc: "red", i: circle("strawberry", 0, 0, 0.86, 14).concat(circle("raspberry", 1, 0, 0.8, 11), [item("year", 1, 0, PI / 2, 0)]) }),
      () => ({ t: 2, s: "pistachio", c: "mint", y: "folds", d: "gold", b: "pearls", bc: "gold", p: "gold", x: "", xc: "gold", i: circle("truffle", 0, 0, 0.84, 12).concat(circle("spark", 1, 0, 0.5, 3, 0.5), [item("chih", 1, 0, PI / 2, 0)]) }),
      () => ({ t: 3, s: "berry", c: "pink", y: "waves", d: "white", b: "roses", bc: "pink", p: "confetti", x: "Чихнята", xc: "red", i: circle("macaron", 0, 0, 0.86, 12).concat(circle("raspberry", 1, 0, 0.82, 14), [item("chih", 2, 0, PI / 2, 0)]) }),
      () => ({ t: 1, s: "choco", c: "white", y: "naked", d: "choco", b: "none", bc: "white", p: "snow", x: "", xc: "white", i: circle("twig", 0, 0, 0.74, 7).concat(circle("raspberry", 0, 0, 0.5, 9), circle("candle", 0, 0, 0.22, 4, 0.4), [item("star", 0, 0, PI / 2, 0.62), item("man", 0, 0, PI / 2 + 0.7, 0.6), item("cane", 0, 0, PI / 2 - 0.6, 0.58)]) }),
      () => ({ t: 2, s: "vanilla", c: "blue", y: "ombre", d: "white", b: "pearls", bc: "white", p: "snow", x: "Зима близко", xc: "blue", i: circle("meringue", 0, 0, 0.84, 14).concat(circle("blueberry", 1, 0, 0.8, 18), circle("cane", 1, 0, 0.42, 5), [item("star", 1, 0, PI / 2, 0.05)]) }),
      () => ({ t: 2, s: "choco", c: "choco", y: "smooth", d: "caramel", b: "roses", bc: "white", p: "none", x: pick(["Ой, всё", "Чихнята", "Ещё кусочек"]), xc: "white", i: circle("cherry", 0, 0, 0.88, 18).concat(circle("truffle", 1, 0, 0.72, 8), circle("candle", 1, 0, 0.36, 5)) }),
      () => ({ t: 3, s: "honey", c: "lav", y: "folds", d: "white", b: "pearls", bc: "white", p: "pearls", x: "", xc: "white", i: circle("macaron", 0, 0, 0.85, 11).concat(circle("meringue", 1, 0, 0.82, 11), circle("spark", 2, 0, 0.55, 4), [item("year", 2, 0, PI / 2, 0)]) })
    ];
    let lastLook = -1; const look = () => { let k; do k = irand(LOOKS.length); while (k === lastLook); lastLook = k; return LOOKS[k](); };

    // ============================================================
    // Панель
    // ============================================================
    const ui = g.el("div", "ir-ui", ""), side = g.el("div", "ir-side", "", ui), tabsEl = g.el("div", "ir-tabs", "", side), bodyEl = g.el("div", "ir-body", "", side), ordEl = g.el("div", "ir-order", "", ui), tools = g.el("div", "ir-tools", "", ui);
    const TABS = ["Коржи", "Крем", "Глазурь", "Посыпка", "Украшения", "Надпись"]; ui.hidden = true; ordEl.hidden = true;
    TABS.forEach((t, i) => g.btn(t, () => { tab = i; snd.tick(); panel(); }, "", tabsEl));
    const bUndo = g.btn("Отменить", undo, "", tools), bWow = g.btn("Удиви меня", () => change(() => { S = look(); }), "", tools); g.btn("Новый торт", () => change(() => { S = clean(); }), "", tools); const bCut = g.btn("Отрезать кусочек", cut, "", tools), bBlow = g.btn("Задуть свечи", blow, "", tools), bPhoto = g.btn("Сфоткать", photo, "", tools), bOut = g.btn("Меню", menu, "", tools); void bUndo; void bOut;
    function cutBtn() { bCut.textContent = sl ? "Съесть" : gap ? "Ещё кусочек" : "Отрезать кусочек"; }
    const sw = (parent, list, cur, set, col) => { const w = g.el("div", "ir-sw", "", parent); Object.keys(list).forEach((k) => { const v = list[k], c = col ? col(k) : v[1], b = g.btn('<i style="background:' + (c || "none") + '"' + (c ? "" : ' class="no"') + "></i><span>" + (typeof v === "string" ? v : v[0]) + "</span>", () => change(() => set(k)), cur === k ? "on" : "", w); b.setAttribute("aria-pressed", cur === k); }); return w; }, chips = (parent, list, cur, set) => { const w = g.el("div", "ir-chips", "", parent); Object.keys(list).forEach((k) => { const b = g.btn(list[k], () => change(() => set(k)), String(cur) === k ? "on" : "", w); b.setAttribute("aria-pressed", String(cur) === k); }); return w; }, head = (t) => g.el("h4", "", t, bodyEl);
    function panel() {
      [...tabsEl.children].forEach((b, i) => b.classList.toggle("on", i === tab)); { const b = tabsEl.children[tab]; tabsEl.scrollLeft = b.offsetLeft - tabsEl.clientWidth / 2 + b.offsetWidth / 2; } const keep = bodyEl.dataset.tab === String(tab) ? bodyEl.scrollTop : 0; bodyEl.dataset.tab = tab; g.after(0, () => { bodyEl.scrollTop = keep; }); bodyEl.innerHTML = ""; const q = bodyEl;
      if (tab === 0) { head("Ярусы"); chips(q, { 1: "Один", 2: "Два", 3: "Три" }, S.t, (k) => { S.t = +k; }); head("Вкус коржей"); sw(q, SPONGE, S.s, (k) => { S.s = k; }, (k) => "linear-gradient(" + SPONGE[k][1] + " 32%," + SPONGE[k][2] + " 32% 46%," + SPONGE[k][1] + " 46% 72%," + SPONGE[k][2] + " 72% 84%," + SPONGE[k][1] + " 84%)"); g.el("p", "", S.y === "naked" ? "" : "Коржи видно на «голом» торте и когда отрежешь кусочек.", q); }
      if (tab === 1) { head("Крем"); sw(q, COAT, S.c, (k) => { S.c = k; if (S.y === "naked") S.y = "smooth"; }); head("Как намазать"); chips(q, STYLE, S.y, (k) => { S.y = k; }); }
      if (tab === 2) { head("Глазурь"); sw(q, DRIP, S.d, (k) => { S.d = k; }); head("Кайма"); chips(q, EDGE, S.b, (k) => { S.b = k; }); if (S.b !== "none") sw(q, { white: ["Белая"], pink: ["Розовая"], choco: ["Шоколад"], gold: ["Золото"] }, S.bc, (k) => { S.bc = k; }, (k) => EDGEC[k]); }
      if (tab === 3) { head("Посыпка"); sw(q, DUST, S.p, (k) => { S.p = k; }, (k) => ({ none: "", confetti: "conic-gradient(#ff3d6e 0 20%,#ffd24d 0 40%,#36c5ff 0 60%,#5fd86b 0 80%,#a86bff 0)", pearls: "radial-gradient(circle at 35% 30%,#fff,#e9d3b0 75%)", snow: "radial-gradient(circle at 40% 30%,#fff,#cfe2f8)", gold: "linear-gradient(135deg,#ffe99a,#e0a11f)" })[k]); }
      if (tab === 4) {
        const r = g.el("div", "ir-chips", "", q); [["По одной", () => { ring = false; if (tool === "del") tool = "strawberry"; }, !ring && tool !== "del"], ["По кругу", () => { ring = true; if (tool === "del") tool = "strawberry"; }, ring && tool !== "del"], ["Убрать", () => { tool = "del"; }, tool === "del"]].forEach((x) => g.btn(x[0], () => { x[1](); snd.tick(); panel(); }, x[2] ? "on" : "", r));
        const w = g.el("div", "ir-items", "", q); Object.keys(ITEMS).forEach((k) => { const b = g.btn("", () => { tool = k; snd.tick(); panel(); }, tool === k ? "on" : "", w); if (thumbs[k]) b.appendChild(thumbs[k]); g.el("span", "", ITEMS[k][0], b); });
        g.el("p", "ir-tip", "", q).textContent = tool === "del" ? "Нажми на украшение, чтобы убрать." : ring ? "Нажми на торт: ляжет ровным кругом." : "Нажми на торт, чтобы украсить. Потяни — повернётся.";
      }
      if (tab === 5) { head("Надпись кремом"); const i = g.el("input", "ir-text", "", q); i.maxLength = 18; i.placeholder = "Например: Чихнята"; i.value = S.x; i.setAttribute("aria-label", "Надпись на торте"); g.on(i, "input", () => { if (gap || sl) whole(); S.x = i.value; build(); save(); check(); }); const w = g.el("div", "ir-chips", "", q); ["С Новым годом!", "2027", "67", "Ой, всё", "Чихнята", "Мамми лучшая"].forEach((t) => g.btn(t, () => change(() => { S.x = t; }), "", w)); head("Цвет"); sw(q, { choco: ["Шоколад"], white: ["Белый"], red: ["Красный"], gold: ["Золотой"], green: ["Зелёный"], blue: ["Синий"] }, S.xc, (k) => { S.xc = k; }, (k) => TEXTC[k]); }
      bBlow.hidden = !S.i.some((k) => k.k === "candle"); bBlow.textContent = lit ? "Задуть свечи" : "Зажечь свечи"; bWow.hidden = !!order;
    }

    // ---------- Заказы ----------
    const who = (s) => (s === "mirali" ? { slug: s, name: "Мирали" } : window.FRIENDS.find((f) => f.slug === s)), ava = (s) => (s === "mirali" ? '<span class="ir-ava">' + g.chih({ mood: "cool", hat: "crown" }) + "</span>" : '<span class="ir-ava"><img src="friends/' + s + '/art.svg" alt=""></span>'), stars = (n) => '<span class="ir-stars">' + [1, 2, 3, 4, 5].map((i) => '<i class="' + (i <= n ? "on" : "") + '">★</i>').join("") + "</span>";
    function check() { if (!order) return 0; let n = 0; ordEl.querySelectorAll("li").forEach((li, i) => { const ok = !!order.w[i][1](S); if (ok && !li.classList.contains("ok") && mode === "make") snd.coin(); li.classList.toggle("ok", ok); n += ok; }); const b = ordEl.querySelector("button"); if (b) b.classList.toggle("main", n === order.w.length); return n; }
    function take(o) { g.closeScreen(); order = o; S = clean(); hist = []; whole(); mode = "make"; tab = 0; ui.hidden = false; ordEl.hidden = false; ordEl.innerHTML = "<div>" + ava(o.who) + "<p><b>" + who(o.who).name + "</b>«" + o.say + "»</p></div><ul>" + o.w.map((x) => "<li>" + x[0] + "</li>").join("") + "</ul>"; g.btn("Отдать заказ", serve, "", ordEl); build(); panel(); check(); cam.yaw = PI / 2; snd.ok(); }
    function serve() {
      const n = check(), all = n === order.w.length, nice = (S.i.length >= 8 ? 1 : 0) + (kinds(S) + (S.x.trim() ? 1 : 0) + (S.p !== "none" ? 1 : 0) + (S.d !== "none" ? 1 : 0) >= 5 ? 1 : 0), st = all ? 3 + nice : Math.max(1, n), o = order; mode = "show"; ui.hidden = true; spin = 1.5; snd.whoosh(); const best = g.load("stars", {}); best[o.who] = Math.max(best[o.who] || 0, st); g.save("stars", best);
      g.after(1.7, () => { if (all) { snd.win(); g.party(undefined, undefined, st > 4 ? 90 : 45, ["🍰", "⭐", "🍓"]); } else snd.bad(); const s = g.screen({ title: st > 4 ? "Шедевр!" : all ? "Заказ принят!" : "Ну почти…", html: '<div class="ir-say">' + ava(o.who) + "<p>«" + (all ? o.ok : o.no) + "»</p></div>" + stars(st) + (all && st < 5 ? '<p class="ir-hint">Для пяти звёзд: больше украшений, глазурь, посыпка или надпись.</p>' : ""), buttons: [[all ? "Следующий заказ" : "Доделать", all ? orders : () => { mode = "make"; ui.hidden = false; }, "main"], ["Сфоткать", photo, "", "keep"], ["Все заказы", orders]] }); s.classList.add("ir-low"); });
    }
    function orders() { order = null; ordEl.hidden = true; ui.hidden = true; mode = "menu"; const b = g.load("stars", {}), done = ORDERS.filter((o) => b[o.who] >= 3).length, s = g.screen({ title: "Заказы друзей", text: "Выполнено " + done + " из " + ORDERS.length, html: '<div class="ir-list"></div>', buttons: [["Назад", menu]] }), l = s.querySelector(".ir-list"); ORDERS.forEach((o) => g.btn(ava(o.who) + "<b>" + who(o.who).name + "</b>" + (b[o.who] ? stars(b[o.who]) : "<small>новый</small>"), () => take(o), "", l)); }
    function free() { order = null; ordEl.hidden = true; mode = "make"; ui.hidden = false; S = Object.assign(clean(), g.load("cake", null) || {}); hist = []; whole(); build(); panel(); }
    function menu() { order = null; ordEl.hidden = true; ui.hidden = true; mode = "menu"; S = look(); lit = true; whole(); build(); g.screen({ title: "Кондитерская Иры", text: "Торт или не торт? Здесь только торт.", buttons: [["Свой торт", free, "main"], ["Заказы друзей", orders]] }); }

    // ---------- Разрезать, съесть, задуть, сфоткать ----------
    function cut() {
      if (sl) { if (sl.t < 1) return; sl.eat = 0.001; snd.noise({ f: 900, f2: 300, t: 0.2, v: 0.3 }); return; }
      if (!gap) cutFrom = cam.yaw - 0.28 - W1; if (gap > TAU - W1 * 0.5) { change(() => { S = clean(); }); g.toast("Торт съеден. Печём новый!"); return; }
      sl = { t: 0, a: cutFrom + gap + W1 / 2, eat: 0, dir: cam.yaw - 0.4 }; build(); cutBtn(); snd.noise({ f: 2600, f2: 700, t: 0.3, v: 0.22 }); spin = 0;
    }
    function eaten() { gap += W1; sl = null; build(); cutBtn(); snd.coin(); const left = Math.round((TAU - gap) / W1); g.toast(left < 1 ? "Весь торт?! Уважаю" : pick(YUM), 1.8); if (left < 1) { snd.win(); g.party(undefined, undefined, 60, ["🍰", "🍴"]); } }
    function blow() { lit = !lit; if (!lit) { snd.noise({ f: 700, f2: 300, t: 0.7, v: 0.3 }); inst.forEach((q) => { if (q.item && q.item.k === "candle") { const p = M.point(q.m, [0, 0.31, 0]); for (let k = 0; k < 7; k++) smoke.push({ p: p.slice(), t: -k * 0.09, s: rand(6) }); } }); g.toast("Загадай желание!"); } else snd.chord([660, 880], { t: 0.2, v: 0.1 }); panel(); }
    function photo() {
      const s = Math.min(cv.el.width, cv.el.height), c = document.createElement("canvas"), q = c.getContext("2d"); c.width = 1080; c.height = 1260; const was = cur; solo = true; cur = null; draw(0); q.fillStyle = "#fffaf5"; q.fillRect(0, 0, 1080, 1260); const cx = cv.el.width * 0.5, cy = cv.el.height * 0.5; q.drawImage(cv.el, cx - s / 2, cy - s / 2, s, s, 40, 40, 1000, 1000); solo = false; cur = was; draw(0);
      const n = "«" + pick(NAMES) + "»"; q.textAlign = "center"; q.fillStyle = "#7a1230"; q.font = "800 58px 'Montserrat Alternates', sans-serif"; q.fillText(n, 540, 1130); q.fillStyle = "#a8798a"; q.font = "600 29px 'Montserrat', sans-serif"; q.fillText("Кондитерская Иры · Чихнята 2027", 540, 1190); snd.tick(1.4); flash.classList.remove("on"); void flash.offsetWidth; flash.classList.add("on"); g.picture(c, "tort-iry");
    }
    const flash = g.el("div", "ir-flash");

    // ============================================================
    // Камера, пальцы и клики по торту
    // ============================================================
    const cam = { yaw: PI / 2, pitch: 0.34, zoom: 1, v: 0, h: 1, d: 5, x: 0, y: 0 }; let spin = 0, drag = null, hover = null, idle = 0; const fingers = new Map(); let pinch = 0;
    const FOV = 0.56, sideW = () => (ui.hidden ? 0 : g.phone ? 0 : side.offsetWidth + 14), sideH = () => (ui.hidden || !g.phone ? 0 : side.offsetHeight);
    let pw = 0, ph = 0, ot = 0, ol = 0, solo = false; const measure = () => { pw = sideW(); ph = sideH(); const o = order && !ui.hidden; ot = o && g.phone ? ordEl.offsetHeight + 50 : g.phone && !ui.hidden ? 50 : 0; ol = o && !g.phone ? ordEl.offsetWidth * 0.62 : 0; };
    function view() { if (solo) { const t = Math.tan(FOV / 2) * Math.min(1, cv.w / cv.h), h = total() + crown * 0.9; return { T: [0, h * 0.5 - 0.06, 0], d: Math.max((h * 0.5 + 0.5) / t, 1.55 / t) + 0.5, sx: 0, sy: 0 }; } const W = cv.w, H = cv.h, low = ph ? ph + 52 : 0, vw = Math.max(60, W - pw - ol), vh = Math.max(60, H - low - ot), t = Math.tan(FOV / 2), h = lay.length ? total() + crown * 0.9 : 1, need = Math.max((h * 0.5 + (g.phone ? 0.4 : 0.62)) / (t * (vh / H)), 1.62 / (t * (vw / H))) + 0.5; const T = [0, h * 0.5 - 0.02, 0]; if (sl) T[1] -= 0.42; const d = need * cam.zoom * (sl ? 1.26 : 1); return { T, d, sx: (pw - ol) / W, sy: (low - ot) / H }; }
    let E = [0, 0, 5], cur = null;
    function camera(dt) { const v = view(), k = dt ? 1 - Math.exp(-dt * 6) : 1; if (!cur) cur = { d: v.d, y: v.T[1], sx: v.sx, sy: v.sy }; cur.d += (v.d - cur.d) * k; cur.y += (v.T[1] - cur.y) * k; cur.sx += (v.sx - cur.sx) * k; cur.sy += (v.sy - cur.sy) * k; const c = Math.cos(cam.pitch); E = [Math.cos(cam.yaw) * c * cur.d, cur.y + Math.sin(cam.pitch) * cur.d, Math.sin(cam.yaw) * c * cur.d]; const pr = M.persp(FOV, cv.w / cv.h, 0.3, 30); pr[8] = cur.sx; pr[9] = -cur.sy; return { view: M.look(E, [0, cur.y, 0]), proj: pr }; }
    function rayAt(x, y) { const m = R.inv4(R.vp), u = (x / cv.w) * 2 - 1, v = 1 - (y / cv.h) * 2, f = (z) => { const o = [0, 1, 2, 3].map((i) => m[i] * u + m[i + 4] * v + m[i + 8] * z + m[i + 12]); return [o[0] / o[3], o[1] / o[3], o[2] / o[3]]; }, a = f(-1), b = f(1), d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], l = Math.hypot(...d); return { o: a, d: d.map((q) => q / l) }; }
    function hit(x, y) { // куда попали: ярус, верх или бок
      const { o, d } = rayAt(x, y); let best = null; lay.forEach((l) => { const top = l.y0 + l.H; if (d[1] < 0) { const t = (top - o[1]) / d[1], X = o[0] + d[0] * t, Z = o[2] + d[2] * t, r = Math.hypot(X, Z); if (t > 0 && r <= l.R && r >= nextR(l.i) - 0.02 && (!best || t < best.t)) best = { t, l: l.i, s: 0, a: Math.atan2(Z, X), v: r / l.R, p: [X, top, Z], r }; } const A = d[0] * d[0] + d[2] * d[2], Bq = o[0] * d[0] + o[2] * d[2], C = o[0] * o[0] + o[2] * o[2] - l.R * l.R, D = Bq * Bq - A * C; if (D > 0) { const t = (-Bq - Math.sqrt(D)) / A, Y = o[1] + d[1] * t; if (t > 0 && Y > l.y0 && Y < top && (!best || t < best.t)) { const X = o[0] + d[0] * t, Z = o[2] + d[2] * t; best = { t, l: l.i, s: 1, a: Math.atan2(Z, X), v: (Y - l.y0) / l.H, p: [X, Y, Z], r: l.R }; } } });
      let it = null, bt = 1e9; inst.forEach((q) => { if (!q.item) return; const c = M.point(q.m, [0, q.item.k === "chih" ? 0.28 : q.item.k === "year" ? 0.3 : 0.1, 0]), w = [c[0] - o[0], c[1] - o[1], c[2] - o[2]], t = w[0] * d[0] + w[1] * d[1] + w[2] * d[2], z = Math.hypot(w[0] - d[0] * t, w[1] - d[1] * t, w[2] - d[2] * t); if (z < Math.max(0.09, ITEMS[q.item.k][1] * 0.5) && t < bt && (!best || t < best.t + 0.25)) { bt = t; it = q; } }); return { spot: best, item: it };
    }
    function put(x, y) {
      if (mode !== "make") return; const h = hit(x, y);
      if (tab !== 4) { if (h.spot) { bounce = 1; snd.pop(0.7); } return; }
      if (tool === "del") { if (h.item) change(() => { S.i.splice(S.i.indexOf(h.item.item), 1); }); return; }
      if (!h.spot) return; if (gap || sl) whole(); const q = h.spot, w = ITEMS[tool][1], big = tool === "chih" || tool === "year"; let list;
      if (ring && !big) { const r = q.s ? q.r : Math.max(q.r, nextR(q.l) + w * 0.4); list = r < w * 0.8 ? [item(tool, q.l, q.s, q.a, q.v)] : circle(tool, q.l, q.s, q.v, clamp(Math.floor((TAU * r) / (w * 1.12)), 3, 30), q.a); } else list = [item(tool, q.l, big ? 0 : q.s, q.a, big && !nextR(q.l) ? 0 : q.v)];
      if (S.i.length + list.length > 150) { g.toast("Больше не поместится: торт сейчас рухнет"); snd.bad(); return; }
      change(() => { if (big) S.i = S.i.filter((s) => s.k !== tool); S.i.push(...list); }, true); list.forEach((s, i) => { s.born = undefined; const o = inst.find((k) => k.item === s); if (o) o.pop = -i * 0.03; }); snd.pop(1.2); list.forEach((_, i) => { if (i && i < 9) g.after(i * 0.035, () => snd.tick(1 + i * 0.06)); });
    }
    g.pointer(cv.el, {
      down(p) { fingers.set(p.id, p); idle = 0; if (fingers.size === 2) { const [a, b] = [...fingers.values()]; pinch = Math.hypot(a.x - b.x, a.y - b.y); drag = null; return; } drag = { x: p.x, y: p.y, far: 0 }; cam.v = 0; },
      move(p) { fingers.set(p.id, p); idle = 0; if (fingers.size === 2) { const [a, b] = [...fingers.values()], d = Math.hypot(a.x - b.x, a.y - b.y); if (pinch) cam.zoom = clamp(cam.zoom * (pinch / d), 0.45, 1.3); pinch = d; return; } if (!drag) return; drag.far += Math.hypot(p.dx, p.dy); if (drag.far > 7) { cam.yaw += p.dx * 0.0082; cam.v = p.dx * 0.0082; cam.pitch = clamp(cam.pitch + p.dy * 0.0055, 0.03, 1.2); } },
      up(p) { fingers.delete(p.id); pinch = 0; if (drag && drag.far <= 7) put(p.x, p.y); drag = null; },
      hover(p) { hover = p; idle = 0; }, leave() { hover = null; }
    });
    g.on(cv.el, "wheel", (e) => { if (!g.full && !e.ctrlKey) return; e.preventDefault(); cam.zoom = clamp(cam.zoom * (1 + Math.sign(e.deltaY) * 0.08), 0.45, 1.3); }, { passive: false });
    g.keys((e, down) => { if (mode !== "make" || !down) return false; if ((e.ctrlKey || e.metaKey) && e.code === "KeyZ") { undo(); return true; } if (e.code === "ArrowLeft") { cam.yaw -= 0.16; return true; } if (e.code === "ArrowRight") { cam.yaw += 0.16; return true; } return false; });
    g.onResize(() => measure());

    // ============================================================
    // Кадр
    // ============================================================
    const meshes = Object.values(B).flat().concat(Object.values(bit)); let T0 = 0;
    function draw(dt) {
      const C = camera(dt), t = T0, lights = []; meshes.forEach((m) => m.clear()); parts.clear();
      const b = bounce > 0 ? Math.sin(bounce * PI * 3) * bounce * 0.05 : 0, cake = M.make([0, 0, 0], null, [1 - b * 0.5, 1 + b, 1 - b * 0.5]); if (body) { body.clear(); body.put(cake); }
      let slice = null; dish.clear(); if (sl) { const u = g.ease(clamp(sl.t, 0, 1)), v = clamp(sl.t * 1.6 - 0.6, 0, 1), px = Math.cos(sl.dir) * 1.98, pz = Math.sin(sl.dir) * 1.98, mx = -Math.cos(sl.a) * 0.62, mz = -Math.sin(sl.a) * 0.62, k = 1 - clamp(sl.eat, 0, 1); const go = [lerp(0, px + mx, u), Math.sin(u * PI) * 0.35 + (TABLE + 0.04) * u, lerp(0, pz + mz, u)]; dish.put(M.make([px, TABLE + 0.012, pz], null, clamp(sl.t * 3, 0, 1) || 0.01)); slice = k < 1 ? M.mul(M.make([px, TABLE + 0.05, pz], [0, 0, 0], [k, k, k]), M.make([mx, 0, mz])) : M.make(go); if (sliceM) { sliceM.clear(); if (k > 0.02) sliceM.put(slice); } void v; }
      let fl = 0; inst.forEach((q) => {
        if (q.z === 2 || (q.z === 1 && (!slice || sl.eat > 0.98))) return; let m = M.mul(q.z === 1 ? slice : cake, q.m); if (q.pop !== undefined) { q.pop += dt * 3.2; const u = clamp(q.pop, 0, 1); if (u >= 1) q.pop = undefined; const s = u <= 0 ? 0.001 : 1 + Math.sin(u * PI * 1.5) * (1 - u) * 0.8 - Math.pow(1 - u, 3); m = M.mul(m, M.make([0, (1 - u) * 0.5, 0], null, Math.max(0.001, s))); } q.mesh.put(m, q.t);
        if (q.item && q.item.k === "candle" && lit) { const p = M.point(m, [0, 0.292, 0]), f = 1 + Math.sin(t * 17 + q.j * 5) * 0.1 + Math.sin(t * 29 + q.j) * 0.06; bit.flame.put(M.make(p, [Math.sin(t * 5 + q.j) * 0.08, 0, Math.cos(t * 4 + q.j) * 0.08], [1, f, 1])); parts.put(p[0], p[1] + 0.04, p[2], 0.5, 1, 0.6, 0.22, -0.42); if (fl++ < 4) lights.push({ p: [p[0], p[1] + 0.08, p[2]], c: [1.5 * f, 0.85, 0.35], r: 1.7 }); }
        if (q.item && q.item.k === "spark") { const p = M.point(m, [0, 0.6 - ((t * 0.012 + q.j * 0.1) % 0.3), 0]); parts.put(p[0], p[1], p[2], 0.6, 1, 0.85, 0.5, -0.7); if (dt && sparks.length < 260) for (let k = 0; k < 3; k++) { const n = fib(97, irand(97)), v = rand(0.5, 1.9); sparks.push({ p: p.slice(), v: [n[0] * v, n[1] * v + 0.3, n[2] * v], t: 0, l: rand(0.18, 0.5) }); } if (lights.length < 6) lights.push({ p, c: [1.7, 1.4, 0.9], r: 2.2 }); }
      });
      TEA.forEach((p, i) => { const f = 1 + Math.sin(t * 13 + i * 3) * 0.1; bit.flame.put(M.make(p, null, [1.1, f * 1.1, 1.1])); parts.put(p[0], p[1] + 0.06, p[2], 0.75, 1, 0.45, 0.2, -0.42); lights.push({ p: [p[0], p[1] + 0.25, p[2]], c: [1.4 * f, 0.55, 0.28], r: 1.9 }); });
      for (let i = sparks.length - 1; i >= 0; i--) { const q = sparks[i]; q.t += dt; if (q.t > q.l) { sparks.splice(i, 1); continue; } q.v[1] -= 2.4 * dt; for (let k = 0; k < 3; k++) q.p[k] += q.v[k] * dt; const u = 1 - q.t / q.l; parts.put(q.p[0], q.p[1], q.p[2], 0.045, 1, 0.8, 0.45, -1.4 * u); }
      for (let i = smoke.length - 1; i >= 0; i--) { const q = smoke[i]; q.t += dt; if (q.t > 1.8) { smoke.splice(i, 1); continue; } if (q.t < 0) continue; parts.put(q.p[0] + Math.sin(q.t * 3 + q.s) * 0.06 * q.t, q.p[1] + q.t * 0.36, q.p[2] + Math.cos(q.t * 2.4 + q.s) * 0.05 * q.t, 0.07 + q.t * 0.16, 0.85, 0.82, 0.85, 0.3 * (1 - q.t / 1.8)); }
      if (hover && tab === 4 && mode === "make" && !drag && !g.touch) { const h = hit(hover.x, hover.y); cv.el.style.cursor = tool === "del" ? (h.item ? "pointer" : "grab") : h.spot ? "crosshair" : "grab"; if (h.spot && tool !== "del") { const p = h.spot.p; parts.put(p[0], p[1] + 0.02, p[2], 0.2, 1, 0.9, 0.6, -0.5); } } else cv.el.style.cursor = drag && drag.far > 7 ? "grabbing" : "grab";
      const y = cam.yaw + 0.85, sun = [Math.cos(y) * 0.72, 0.92, Math.sin(y) * 0.72];
      R.render({ eye: E, view: C.view, proj: C.proj, sunDir: sun, sunColor: [1.78, 1.55, 1.34], sky: [0.7, 0.58, 0.62], ground: [0.4, 0.23, 0.24], expo: 0.76, wrap: 0.3, area: 3.05, center: [0, 0.35, 0], sunDist: 9, items: [deco, dish].concat(body ? [body] : [], sliceM ? [sliceM] : [], meshes), parts, lights: lights.slice(0, 8), t });
    }
    // картинки украшений для панели — снимаем их же моделями
    const thumbs = {}; (function () { const w = cv.el.width, h = cv.el.height; cv.el.width = cv.el.height = 132; Object.keys(ITEMS).forEach((k) => { const m = k === "macaron" ? B.macaron[0] : B[k], big = { year: 0.62, chih: 0.42, spark: 0.4, cane: 0.27, candle: 0.21, twig: 0.25, star: 0.23, man: 0.27, orange: 0.19, cherry: 0.21 }[k] || 0.17, cy = { year: 0.32, chih: 0.32, spark: 0.36, cane: 0.22, candle: 0.2, man: 0.21, star: 0.13, cherry: 0.17, orange: 0.13 }[k] || 0.09, e = [0.3, cy + 0.55, 1.5]; meshes.forEach((q) => q.clear()); m.put(M.make([0, 0, 0], [0, k === "orange" || k === "star" || k === "man" || k === "year" || k === "chih" ? 0.15 : 0.5, 0])); R.render({ eye: e, view: M.look(e, [0, cy, 0]), proj: M.ortho(big, big, 0.1, 6), sunDir: [0.5, 0.9, 0.7], sunColor: [1.9, 1.7, 1.5], sky: [0.95, 0.85, 0.88], ground: [0.55, 0.36, 0.38], expo: 0.85, wrap: 0.3, area: 1, items: [m].concat(k === "candle" ? [bit.flame.put(M.make([0, 0.29, 0], null, 1.5))] : []), nosky: true, clear: [0, 0, 0, 0] }); const c = document.createElement("canvas"); c.width = c.height = 132; const x = c.getContext("2d"); x.drawImage(cv.el, 0, 0); if (k === "spark") { x.strokeStyle = "#ffd873"; x.lineCap = "round"; x.lineWidth = 3; x.beginPath(); for (let i = 0; i < 16; i++) { const a = i * 0.3927, r = i % 2 ? 30 : 44; x.moveTo(66 + Math.cos(a) * 9, 48 + Math.sin(a) * 9); x.lineTo(66 + Math.cos(a) * r, 48 + Math.sin(a) * r); } x.stroke(); x.fillStyle = "#fff6d8"; x.beginPath(); x.arc(66, 48, 9, 0, 7); x.fill(); } thumbs[k] = c; }); cv.el.width = w; cv.el.height = h; })();

    g.loop((dt, t) => {
      T0 = t; idle += dt; bounce = Math.max(0, bounce - dt * 2.2); if (!drag) { cam.yaw += cam.v; cam.v *= Math.pow(0.02, dt); } if (mode === "menu" || (mode === "show" && spin <= 0)) cam.yaw += dt * 0.32; if (spin > 0) { spin -= dt; cam.yaw += dt * TAU / 1.5 * g.ease(clamp(spin / 1.5, 0, 1)) * 1.4; }
      if (sl) { if (sl.t < 1) sl.t = Math.min(1, sl.t + dt / 1.1); if (sl.eat > 0) { const o = sl.eat; sl.eat += dt * 1.5; if (Math.floor(o * 3) !== Math.floor(sl.eat * 3)) snd.noise({ f: 1100, f2: 400, t: 0.12, v: 0.26 }); if (sl.eat >= 1) eaten(); } }
      measure(); if (cv.w > 20) draw(dt);
    });
    g.stop = () => R.free();
    g.debug = { get S() { return S; }, set(o) { change(() => Object.assign(S, o)); }, look(k) { change(() => { S = LOOKS[k](); }); }, LOOKS, ORDERS, take, serve, cut, menu, free, orders, photo, blow, cam, tab(i) { tab = i; panel(); }, tool(k, r) { tool = k; ring = !!r; panel(); }, put, item, circle, get info() { return { items: S.i.length, inst: inst.length, gap, sl: !!sl, mode }; } };
    (document.fonts && document.fonts.load ? document.fonts.load("600 54px 'Montserrat Alternates'", "Новый") : Promise.resolve()).catch(() => 0).then(() => { if (!g.alive) return; Object.keys(memo).forEach((k) => delete memo[k]); build(); });
    menu();
  }
});

// Фон кондитерской: тёплый полумрак и размытые огоньки
var SKY = `float h1(float n){return fract(sin(n)*43758.5453);}
void main(){vec2 s=gl_FragCoord.xy/(q*.5+.5);vec2 p=vec2(q.x*s.x/s.y,q.y);
vec3 c=mix(vec3(.23,.055,.10),vec3(.07,.016,.035),smoothstep(-.2,1.1,q.y));c+=vec3(.34,.13,.10)*exp(-dot(p-vec2(-.25,.15),p-vec2(-.25,.15))*1.3);
for(float i=0.;i<26.;i++){vec2 o=vec2(h1(i*3.1)*4.4-2.2,h1(i*7.7)*1.5-.35);float r=.035+h1(i*5.3)*.1,d=length(p-o);float k=h1(i*9.1);
vec3 l=k<.4?vec3(1.,.62,.3):k<.65?vec3(1.,.3,.42):k<.85?vec3(1.,.82,.6):vec3(.5,.85,.62);
c+=l*(smoothstep(r,r*.86,d)*.11+smoothstep(r,r*.93,d)*smoothstep(r*.82,r*.95,d)*.09)*(.7+.3*sin(T*(.4+k)+i*2.));}
o=vec4(pow(c,vec3(.86)),1.);}`;
