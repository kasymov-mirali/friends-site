// ============================================================
// Слава: «Снежный шутер» от первого лица.
// Арена, волны злых снеговиков, три снежкострела, хедшоты, комбо и босс.
// 3D рисует games/gl.js, все модели собраны из простых форм кодом.
//
// Настроить: GUNS — оружие, KIND — враги, wavePlan() — состав волн.
// ============================================================
Games.add("slava", function (g) {
  "use strict";
  const { clamp, lerp, rand, pick, snd, num } = g, PI = Math.PI;
  const cv = g.canvas({ cls: "sl-cv", gl: true, dpr: g.touch ? 1.5 : 1.25 }), wait = g.el("div", "g-load", "Готовлю арену…");

  const GUNS = [
    { name: "Снежкострел", mag: 12, rate: 0.16, dmg: 36, spread: 0.005, kick: 0.017, reload: 1.05, wave: 1 },
    { name: "Снежок-47", mag: 30, rate: 0.098, dmg: 27, spread: 0.012, kick: 0.0095, reload: 1.75, auto: true, wave: 2 },
    { name: "Сосулька", mag: 5, rate: 0.95, dmg: 160, spread: 0.035, kick: 0.05, reload: 2.1, zoom: true, wave: 3 }
  ];
  const KIND = {
    usual: { hp: 100, sp: 2.2, s: 1, pts: 100, keep: 10 },
    fast: { hp: 52, sp: 5, s: 0.7, pts: 130, boom: 24 },
    tank: { hp: 400, sp: 1.35, s: 1.42, pts: 300, keep: 8, bucket: 170, balls: 3 },
    boss: { hp: 2400, sp: 1.5, s: 2.7, pts: 2500, keep: 9 }
  };
  const NAMES = ["Геннадий", "Морковкин", "Снежана", "Ком Комыч", "Сугробыч", "Лёд Зеппелин", "Nagibator_2007", "Тает Петрович", "Отмороженный", "Холодец", "Валенок228", "Мистер Наст", "Буран", "Ледяной Кент", "Снеговой", "Пломбир", "Баба Снежная", "ШкольникСтужа", "Дед Инсайд", "Мороз Воевода"];
  const BOSS = ["СНЕГОЗИЛЛА", "ГЕНЕРАЛ МОРОЗ", "АЙСБЕРГ ВИКТОРОВИЧ", "ЛАВИНА АРКАДЬЕВНА"];
  const RANKS = [[0, "Бот на лёгком"], [1500, "Серебро II"], [4000, "Золотая звезда"], [8000, "Калаш в лаврах"], [14000, "Беркут"], [24000, "Суприм"], [40000, "Глобал. Проверьте на читы"]];
  const STREAK = { 2: "ДАБЛ!", 3: "ТРИПЛ!", 4: "МУЛЬТИКИЛЛ!", 5: "МЕГАКИЛЛ!", 7: "НЕУДЕРЖИМ!", 10: "СЛАВА ЛЕГЕНДА!", 15: "ЭТО ЧИТЫ?!", 20: "АНТИЧИТ В ШОКЕ" };

  g.need("gl").then(() => {
    if (!g.alive) return;
    wait.remove();
    const R = window.GL3(cv.el, { sky: SKY, shadow: g.touch ? 1024 : 2048 });
    if (!R) { g.screen({ title: "3D не запустился", text: "Браузер не дал видеокарту. Попробуй открыть сайт в Chrome.", buttons: [] }); return; }
    cv.fit(); game(R);
  }).catch((x) => { console.error(x); wait.textContent = "Не загрузилось. Проверь интернет и открой ещё раз"; });

  function game(R) {
    const M = R.M, P = R.P, A = 21; // A — половина арены
    // ============================================================
    // Арена
    // ============================================================
    let seed = 7; const rs = (a, b) => { seed = (seed * 16807) % 2147483647; const u = seed / 2147483647; return b === undefined ? u * a : a + u * (b - a); };
    const walls = [], G = R.geo(), halos = [], fires = [], lamps = [];
    const solid = (x, z, w, d, h) => walls.push({ x0: x - w / 2, x1: x + w / 2, z0: z - d / 2, z1: z + d / 2, h });
    const hill = (x, z) => { const d = Math.max(Math.abs(x), Math.abs(z)) - A - 1.2; return d > 0 ? Math.min(7, d * 0.16 + d * d * 0.016) + Math.sin(x * 0.7) * Math.cos(z * 0.6) * Math.min(1, d / 4) * 0.7 : 0; };
    G.add(P.ground(110, 88, hill), { color: (x, y, z) => { const r = Math.hypot(x, z), n = Math.sin(x * 1.3 + Math.sin(z * 0.9)) * Math.cos(z * 1.1); return r < 4.6 ? [150, 196, 236] : [214 + n * 10, 226 + n * 8, 250]; } });
    const T = (s) => P.flat(s);
    function fir(x, z, h, y) {
      G.add(P.cyl(h * 0.05, h * 0.04, h * 0.2, 7), { at: [x, y, z], color: "#54372a" });
      for (let i = 0; i < 4; i++) { const r = h * (0.29 - i * 0.055), H = h * 0.36, Y = y + h * (0.13 + i * 0.185), a = rs(6), l = i * 9; G.add(T(P.cone(r, H, 9)), { at: [x, Y, z], rot: [0, a, 0], color: (X, q) => { const t = (q - Y) / H; return [18 + l + t * 14, 62 + l + t * 40, 62 + l + t * 26]; } }); G.add(T(P.cone(r * 0.62, H * 0.62, 9)), { at: [x, Y + H * 0.42, z], rot: [0, a + 0.3, 0], color: "#e6efff" }); }
    }
    for (let i = 0; i < 46; i++) { const a = (i / 46) * PI * 2, r = 27 + rs(12), x = Math.cos(a) * r * 1.12, z = Math.sin(a) * r * 1.12, d = Math.max(Math.abs(x), Math.abs(z)); if (d < A + 3.4) continue; fir(x, z, 5 + rs(5), hill(x, z) - 0.2); }
    // ограда из снежных блоков, в ней — сугробы, откуда лезут враги
    for (let s = 0; s < 4; s++) for (let i = -10; i <= 10; i++) for (let k = 0; k < 2; k++) { const t = i * 2.1 + (k ? 1 : 0), o = A + 0.7, p = s === 0 ? [t, -o] : s === 1 ? [t, o] : s === 2 ? [-o, t] : [o, t]; if (Math.abs(t) > A + 1.4 || (k && rs(1) < 0.25)) continue; G.add(P.box(2.05, 0.84, 1.1, 0.16, 2), { at: [p[0], 0.4 + k * 0.8, p[1]], rot: [rs(-0.04, 0.04), (s > 1 ? PI / 2 : 0) + rs(-0.05, 0.05), rs(-0.04, 0.04)], color: k ? "#eaf2ff" : "#d2dffa" }); }
    solid(0, -A - 1, 2 * A + 6, 1.8, 9); solid(0, A + 1, 2 * A + 6, 1.8, 9); solid(-A - 1, 0, 1.8, 2 * A + 6, 9); solid(A + 1, 0, 1.8, 2 * A + 6, 9);
    // домики за оградой
    [[-31, -12, 0.5, "#8c3f4a"], [30, 9, -1.7, "#3f5a8c"], [8, -32, 0.1, "#6a4a86"], [-12, 33, 3.3, "#a35a35"]].forEach((h) => {
      const m = M.make([h[0], hill(h[0], h[1]) - 0.2, h[1]], [0, h[2], 0]);
      G.add(P.box(6.4, 3.8, 5, 0.1), { m, at: [0, 1.9, 0], color: h[3] }); G.add(T(P.cyl(5.1, 0.02, 3, 4)), { m, at: [0, 3.7, 0], rot: [0, PI / 4, 0], scale: [1, 1, 0.86], color: "#eaf2ff" }); G.add(P.box(0.8, 2, 0.8, 0.06), { m, at: [1.7, 5.4, 0.6], color: "#713a33" }); G.add(P.box(0.96, 0.24, 0.96, 0.1), { m, at: [1.7, 6.45, 0.6], color: "#ffffff" });
      [[-1.8, 2, 2.52, 1.2], [1.8, 2, 2.52, 1.2], [-1.8, 2, -2.52, 1.2], [1.8, 2, -2.52, 1.2]].forEach((w) => { G.add(P.box(w[3] + 0.2, 1.4, 0.06), { m, at: [w[0], w[1], w[2]], color: "#f3ead8" }); G.add(P.box(w[3], 1.2, 0.1), { m, at: [w[0], w[1], w[2]], color: "#ffc766", glow: 0.75 }); G.add(P.box(0.08, 1.2, 0.14), { m, at: [w[0], w[1], w[2]], color: "#7a5a3a" }); });
      G.add(P.box(1.2, 2.2, 0.12, 0.03), { m, at: [0, 1.1, 2.52], color: "#5a3524" });
    });
    // ёлка в центре
    solid(0, 0, 3.2, 3.2, 9); G.add(P.cyl(0.42, 0.34, 1.6, 9), { at: [0, 0, 0], color: "#5a3a2a" }); G.add(P.lathe([[2.1, 0], [1.9, 0.22], [1.1, 0.4], [0, 0.45]], 20), { color: "#f2f7ff" });
    const bulbs = [];
    for (let i = 0; i < 7; i++) { const r = 2.5 - i * 0.33, H = 2, Y = 0.95 + i * 0.98; G.add(T(P.cone(r, H, 12)), { at: [0, Y, 0], rot: [0, i * 0.4, 0], color: (x, y) => { const t = (y - Y) / H; return [16 + i * 3 + t * 16, 74 + i * 5 + t * 52, 62 + i * 3 + t * 22]; } }); G.add(T(P.cone(r * 0.5, H * 0.5, 12)), { at: [0, Y + H * 0.53, 0], rot: [0, i, 0], color: "#edf4ff" }); const n = 11 - i; for (let k = 0; k < n; k++) { const a = (k / n) * PI * 2 + i * 0.7; bulbs.push([Math.cos(a) * r * 0.97, Y + 0.06, Math.sin(a) * r * 0.97, (k + i) % 5]); } }
    // укрытия: подарки, снежные крепости, лёд
    const gift = (x, z, s, c, r, y, a) => { y = y || 0; const m = M.make([x, y, z], [0, a || 0, 0]); G.add(P.box(s, s, s, s * 0.05), { m, at: [0, s / 2, 0], color: c, gloss: 0.35, ao: y ? 0 : 0.35 }); G.add(P.box(s * 1.012, s * 1.004, s * 0.2), { m, at: [0, s / 2, 0], color: r, gloss: 0.6 }); G.add(P.box(s * 0.2, s * 1.004, s * 1.012), { m, at: [0, s / 2, 0], color: r, gloss: 0.6 }); [-1, 1].forEach((q) => G.add(P.torus(s * 0.15, s * 0.045, 12, 6), { m, at: [q * s * 0.14, s * 1.1, 0], rot: [PI / 2 - 0.3, 0, q * 0.9], color: r, gloss: 0.6 })); if (!y) solid(x, z, s * 1.02, s * 1.02, s); };
    gift(-7.5, 3, 1.7, "#ff3d6e", "#ffe27a", 0, 0); gift(-7.4, 3.1, 1, "#36c5ff", "#ffffff", 1.7, 0.5); gift(8, -3.5, 1.8, "#3dd6a8", "#ff3d6e", 0, 0); gift(6.3, -4.6, 1.1, "#ffd24d", "#7b3dff", 0, 0); gift(-3, -11, 1.6, "#7b5cff", "#5ee7ff", 0, 0); gift(4, 11.5, 1.7, "#ff8a3d", "#ffffff", 0, 0); gift(2.4, 12.4, 1.1, "#36c5ff", "#ffe27a", 0, 0); gift(16, 15, 1.9, "#ff3d6e", "#ffffff", 0, 0); gift(-16, -15.5, 1.9, "#36c5ff", "#ffe27a", 0, 0); gift(15.6, -2, 1.3, "#7b5cff", "#ffe27a", 0, 0); gift(-15.8, 2.6, 1.3, "#3dd6a8", "#ffffff", 0, 0);
    const brick = (x, z, along, n, rows) => { for (let r = 0; r < rows; r++) for (let i = 0; i < n - (r % 2); i++) { const o = (i - (n - 1) / 2) * 1.02 + (r % 2 ? 0.5 : 0); G.add(P.box(0.98, 0.42, 0.62, 0.11, 2), { at: [x + (along ? 0 : o), 0.21 + r * 0.42, z + (along ? o : 0)], rot: [0, (along ? PI / 2 : 0) + rs(-0.05, 0.05), rs(-0.03, 0.03)], color: r === rows - 1 ? "#f4f8ff" : "#dbe6fc", ao: 0.2 }); } solid(x, z, along ? 0.68 : n * 1.02, along ? n * 1.02 : 0.68, rows * 0.42); };
    brick(-11, -7, false, 5, 3); brick(-13.3, -5, true, 4, 3); brick(11.5, 7, false, 5, 3); brick(13.8, 5, true, 4, 3); brick(-9.5, 13, false, 4, 3); brick(10, -13, false, 4, 3); brick(-17, 10, true, 3, 3); brick(17.5, -10, true, 3, 3);
    const ice = (x, z, w, d, h) => { G.add(T(P.box(w, h, d, 0.2, 1)), { at: [x, h / 2, z], rot: [0, rs(-0.05, 0.05), rs(-0.03, 0.03)], color: (X, y) => [120 + y * 26, 196 + y * 16, 246], gloss: 1, glow: 0.05 }); solid(x, z, w, d, h); };
    ice(-4.4, 7, 2.6, 0.8, 2.3); ice(5.2, 5.2, 0.8, 2.6, 2.3); ice(3, -8, 2.6, 0.8, 2.3); ice(-9, -1.8, 0.8, 2.4, 2.1); ice(11.4, 1.6, 0.8, 2.6, 2.2);
    // бочки с огнём и фонари
    [[-14, -11], [14, 11], [-13, 15.5], [13, -16]].forEach((q) => { G.add(P.lathe([[0.36, 0], [0.42, 0.2], [0.42, 0.22], [0.4, 0.5], [0.42, 0.78], [0.42, 0.8], [0.38, 1], [0.38, 1], [0.32, 1], [0.32, 0.7], [0, 0.7]], 14), { at: [q[0], 0, q[1]], color: "#7a3a2c", gloss: 0.4 }); G.add(P.disc(0.32, 12), { at: [q[0], 0.86, q[1]], color: "#ff8a2a", glow: 1 }); solid(q[0], q[1], 0.84, 0.84, 1); fires.push([q[0], 1, q[1]]); });
    [[-A + 1, -A + 1], [A - 1, -A + 1], [-A + 1, A - 1], [A - 1, A - 1], [0, -A + 1.2], [0, A - 1.2]].forEach((q) => { G.add(P.cyl(0.09, 0.06, 3.6, 8), { at: [q[0], 0, q[1]], color: "#1c2540", gloss: 0.5 }); G.add(P.cyl(0.24, 0.1, 0.3, 8), { at: [q[0], 0, q[1]], color: "#1c2540" }); G.add(P.box(0.44, 0.5, 0.44, 0.08), { at: [q[0], 3.8, q[1]], color: "#ffd89a", glow: 0.95 }); G.add(P.cone(0.42, 0.34, 8), { at: [q[0], 4.03, q[1]], color: "#eef4ff" }); solid(q[0], q[1], 0.36, 0.36, 4); lamps.push([q[0], 3.8, q[1]]); halos.push([q[0], 3.8, q[1], 3, 1, 0.75, 0.38, 0.3]); });
    // леденцы у ограды
    for (let i = 0; i < 12; i++) { const a = (i + 0.5) * (PI / 6), x = clamp(Math.cos(a) * 30, -A + 0.4, A - 0.4), z = clamp(Math.sin(a) * 30, -A + 0.4, A - 0.4), pts = []; for (let k = 0; k <= 8; k++) pts.push([0, k * 0.22, 0]); for (let k = 1; k <= 8; k++) { const b = (k / 8) * PI * 1.05; pts.push([0.32 - Math.cos(b) * 0.32, 1.76 + Math.sin(b) * 0.32, 0]); } G.add(P.tube(pts, 0.085, 8), { at: [x, 0, z], rot: [0, rs(6), 0], color: (X, y) => (Math.floor(y * 4.5 + (X - x) * 2) % 2 ? "#ff3d5e" : "#ffffff"), gloss: 0.7 }); }
    const world = R.mesh(G, 1);

    // ============================================================
    // Детали снеговиков, снежки, оружие
    // ============================================================
    const one = (n, fn, o) => { const q = R.geo(); fn(q); return R.mesh(q, n, o); };
    const B = {
      ball: one(150, (q) => q.add(P.ball(1, 18, 12), { color: "#f4f8ff" })),
      coal: one(260, (q) => q.add(P.ball(1, 8, 6), { color: "#17151f", gloss: 0.7 })),
      eye: one(60, (q) => q.add(P.ball(1, 8, 6), { color: "#ff3322", glow: 1 }), { cast: false }),
      nose: one(40, (q) => q.add(P.cone(1, 1, 9), { color: (x, y) => [255, 122 + y * 40, 30] })),
      brow: one(80, (q) => q.add(P.box(1, 1, 1), { color: "#1b1620" })),
      arm: one(80, (q) => { q.add(P.tube([[0, 0, 0], [0.3, 0.12, 0], [0.62, 0.1, 0.02], [0.9, 0.26, 0]], (u) => 0.042 - u * 0.02, 6), { color: "#5a3a26" }); q.add(P.tube([[0.62, 0.1, 0], [0.78, 0.02, 0.1]], 0.018, 5), { color: "#5a3a26" }); q.add(P.tube([[0.7, 0.14, 0], [0.84, 0.32, -0.1]], 0.018, 5), { color: "#5a3a26" }); }),
      scarf: one(40, (q) => { q.add(P.torus(0.34, 0.085, 18, 7), { color: "#ffffff" }); q.add(P.box(0.15, 0.42, 0.07, 0.02), { at: [0.12, -0.2, 0.36], rot: [-0.25, 0, 0.12], color: "#ffffff" }); }),
      top: one(20, (q) => { q.add(P.lathe([[0.42, 0], [0.42, 0.04], [0.27, 0.05], [0.27, 0.05], [0.29, 0.42], [0.29, 0.42], [0, 0.43]], 18), { color: "#1a1a2a", gloss: 0.4 }); q.add(P.cyl(0.285, 0.288, 0.08, 18), { at: [0, 0.07, 0], color: "#ff3d6e" }); }),
      santa: one(20, (q) => { q.add(P.cone(0.31, 0.62, 14), { at: [0, 0.03, 0], rot: [0, 0, -0.25], color: "#e02a40" }); q.add(P.torus(0.29, 0.075, 16, 7), { at: [0, 0.03, 0], color: "#ffffff" }); q.add(P.ball(0.1, 9, 7), { at: [0.17, 0.62, 0], color: "#ffffff" }); }),
      cap: one(20, (q) => { q.add(P.lathe([[0.33, 0], [0.33, 0.12], [0.25, 0.25], [0, 0.31]], 16), { color: "#2f6bff" }); q.add(P.box(0.4, 0.035, 0.3, 0.015), { at: [0, 0.03, 0.36], rot: [0.12, 0, 0], color: "#2f6bff" }); }),
      bucket: one(12, (q) => { q.add(P.lathe([[0.4, -0.12], [0.3, 0.42], [0.3, 0.42], [0, 0.42]], 16), { color: "#9fb0c8", gloss: 0.9 }); q.add(P.torus(0.4, 0.022, 18, 6), { at: [0, -0.12, 0], color: "#c9d6e8", gloss: 0.9 }); }),
      crown: one(4, (q) => { q.add(P.cyl(0.32, 0.36, 0.2, 18), { color: "#ffc93a", gloss: 0.95, glow: 0.12 }); for (let i = 0; i < 7; i++) { const a = (i / 7) * PI * 2; q.add(T(P.cone(0.1, 0.26, 5)), { at: [Math.cos(a) * 0.32, 0.18, Math.sin(a) * 0.32], color: "#ffc93a", gloss: 0.95, glow: 0.12 }); q.add(P.ball(0.045, 8, 6), { at: [Math.cos(a) * 0.32, 0.46, Math.sin(a) * 0.32], color: i % 2 ? "#ff3d6e" : "#5ee7ff", glow: 0.6 }); } }),
      bulb: one(80, (q) => q.add(P.ball(0.085, 8, 6), { color: "#ffffff", glow: 1 }), { cast: false }),
      star: one(6, (q) => q.add(P.star(0.62, 0.46, 5, 0.16), { color: "#ffd94a", glow: 0.8, gloss: 0.5 }), { cast: false }),
      cup: one(8, (q) => { q.add(P.lathe([[0.16, 0], [0.2, 0.05], [0.2, 0.36], [0.2, 0.36], [0.17, 0.36], [0.17, 0.3], [0, 0.3]], 16), { color: "#ff4f6e", gloss: 0.7, glow: 0.12 }); q.add(P.torus(0.1, 0.028, 12, 6), { at: [0.23, 0.18, 0], rot: [PI / 2, 0, 0], color: "#ff4f6e", gloss: 0.7 }); q.add(P.disc(0.17, 14), { at: [0, 0.31, 0], color: "#6b3820" }); q.add(P.box(0.09, 0.07, 0.09, 0.02), { at: [0.03, 0.34, 0.02], color: "#ffffff" }); q.add(P.box(0.08, 0.07, 0.08, 0.02), { at: [-0.07, 0.34, -0.04], rot: [0, 0.6, 0], color: "#ffffff" }); }),
      bolt: one(8, (q) => q.add(P.star(0.26, 0.4, 4, 0.1), { color: "#5ee7ff", glow: 0.8 }))
    };
    // ствол из +y в −z: так формы лежат вдоль взгляда
    const FW = [-PI / 2, 0, 0], mitt = (q, x, y, z, r) => { q.add(P.ball(1, 14, 10), { at: [x, y, z], scale: [0.052, 0.05, 0.07], rot: r, color: "#e23650" }); q.add(P.ball(1, 10, 8), { at: [x - 0.04, y + 0.03, z - 0.02], scale: [0.02, 0.026, 0.045], rot: r, color: "#e23650" }); };
    const sleeve = (q, a, b) => { q.add(P.tube([a, [lerp(a[0], b[0], 0.1), lerp(a[1], b[1], 0.1), lerp(a[2], b[2], 0.1)]], 0.056, 12), { color: "#ffffff" }); q.add(P.tube([[lerp(a[0], b[0], 0.08), lerp(a[1], b[1], 0.08), lerp(a[2], b[2], 0.08)], b], (u) => 0.05 + u * 0.03, 12), { color: "#22356b" }); };
    const gunMesh = [
      (q) => {
        q.add(P.box(0.066, 0.085, 0.3, 0.018), { at: [0, 0, -0.05], color: "#ff3d6e", gloss: 0.6 }); q.add(P.box(0.071, 0.014, 0.24), { at: [0, 0.012, -0.06], color: "#5ee7ff", glow: 0.85 }); q.add(P.cyl(0.026, 0.024, 0.13, 14), { at: [0, 0.008, -0.19], rot: FW, color: "#eef2ff", gloss: 0.7 }); q.add(P.torus(0.027, 0.008, 14, 6), { at: [0, 0.008, -0.315], rot: FW, color: "#5ee7ff", glow: 0.6 });
        q.add(P.cyl(0.02, 0.03, 0.04, 10), { at: [0, 0.04, -0.03], color: "#22304f" }); q.add(P.ball(0.058, 16, 12), { at: [0, 0.118, -0.03], color: "#e9f3ff", gloss: 1 }); q.add(P.torus(0.045, 0.007, 16, 6), { at: [0, 0.088, -0.03], color: "#22304f" });
        q.add(P.box(0.046, 0.14, 0.066, 0.015), { at: [0, -0.095, 0.055], rot: [0.28, 0, 0], color: "#22304f" }); q.add(P.torus(0.03, 0.006, 12, 5), { at: [0, -0.055, -0.01], rot: [0, 0, PI / 2], color: "#22304f" }); mitt(q, 0.004, -0.1, 0.07, [0.3, 0, 0]); sleeve(q, [0.01, -0.13, 0.12], [0.1, -0.32, 0.5]);
      },
      (q) => {
        q.add(P.box(0.066, 0.09, 0.36, 0.014), { at: [0, 0, 0.02], color: "#26335a", gloss: 0.5 }); q.add(P.box(0.05, 0.03, 0.34, 0.012), { at: [0, 0.055, 0.02], color: "#1a2342", gloss: 0.5 }); q.add(P.box(0.071, 0.012, 0.3), { at: [0, 0.018, 0.02], color: "#5ee7ff", glow: 0.8 });
        q.add(P.box(0.068, 0.066, 0.2, 0.02), { at: [0, -0.002, -0.26], color: "#d98a42", gloss: 0.4 }); q.add(P.cyl(0.017, 0.017, 0.34, 12), { at: [0, 0.012, -0.34], rot: FW, color: (x, y, z) => (Math.floor(z * 26 + x * 30) % 2 ? "#ff3d5e" : "#ffffff"), gloss: 0.7 }); q.add(P.cyl(0.025, 0.022, 0.05, 12), { at: [0, 0.012, -0.66], rot: FW, color: "#1a2342" }); q.add(P.box(0.01, 0.05, 0.012), { at: [0, 0.05, -0.62], color: "#1a2342" });
        for (let i = 0; i < 6; i++) q.add(P.box(0.044, 0.05, 0.075, 0.008), { at: [0, -0.07 - i * 0.034, -0.07 - i * i * 0.0042], rot: [-0.1 - i * 0.1, 0, 0], color: i % 2 ? "#dcebff" : "#bcd6ff", glow: 0.08 });
        q.add(P.box(0.044, 0.1, 0.24, 0.02), { at: [0, -0.03, 0.3], rot: [0.1, 0, 0], color: "#d98a42", gloss: 0.4 }); q.add(P.box(0.042, 0.12, 0.055, 0.014), { at: [0, -0.1, 0.12], rot: [0.3, 0, 0], color: "#a8642c" });
        mitt(q, 0.004, -0.1, 0.13, [0.3, 0, 0]); sleeve(q, [0.01, -0.13, 0.18], [0.1, -0.3, 0.56]); mitt(q, -0.01, -0.045, -0.27, [0, 0.2, 0.2]); sleeve(q, [-0.02, -0.075, -0.22], [-0.24, -0.34, 0.2]);
      },
      (q) => {
        q.add(P.box(0.064, 0.085, 0.44, 0.018), { at: [0, 0, 0.02], color: "#7b3dff", gloss: 0.6 }); q.add(P.box(0.069, 0.012, 0.38), { at: [0, 0.01, 0.02], color: "#ff5ad0", glow: 0.8 }); q.add(T(P.lathe([[0.034, 0], [0.03, 0.2], [0.021, 0.42], [0.011, 0.6], [0, 0.72]], 7)), { at: [0, 0.008, -0.18], rot: FW, color: "#aee6ff", gloss: 1, glow: 0.24 }); [0, 1, 2].forEach((i) => q.add(T(P.cone(0.012, 0.06 + i * 0.012, 5)), { at: [0, -0.012, -0.26 - i * 0.11], rot: [PI, 0, 0], color: "#aee6ff", gloss: 1, glow: 0.24 }));
        q.add(P.cyl(0.03, 0.03, 0.2, 14), { at: [0, 0.095, 0.09], rot: FW, color: "#1a2342", gloss: 0.7 }); q.add(P.cyl(0.036, 0.03, 0.04, 14), { at: [0, 0.095, 0.12], rot: FW, color: "#1a2342", gloss: 0.7 }); q.add(P.cyl(0.03, 0.038, 0.05, 14), { at: [0, 0.095, -0.1], rot: FW, color: "#1a2342", gloss: 0.7 }); q.add(P.disc(0.028, 14), { at: [0, 0.095, 0.125], rot: [PI / 2, 0, 0], color: "#5ee7ff", glow: 0.7 }); [-0.05, 0.05].forEach((z) => q.add(P.box(0.02, 0.05, 0.03), { at: [0, 0.06, z], color: "#1a2342" }));
        q.add(P.box(0.044, 0.11, 0.24, 0.02), { at: [0, -0.03, 0.34], rot: [0.1, 0, 0], color: "#4d1fb5", gloss: 0.4 }); q.add(P.box(0.042, 0.12, 0.055, 0.014), { at: [0, -0.095, 0.13], rot: [0.3, 0, 0], color: "#4d1fb5" }); mitt(q, 0.004, -0.095, 0.14, [0.3, 0, 0]); sleeve(q, [0.01, -0.125, 0.19], [0.1, -0.3, 0.56]); mitt(q, -0.01, -0.05, -0.12, [0, 0.2, 0.2]); sleeve(q, [-0.02, -0.08, -0.07], [-0.24, -0.34, 0.3]);
      }
    ].map((f) => one(1, f, { at: false }));
    const parts = R.particles(1700), flash = R.particles(20);

    // ============================================================
    // Надписи и кнопки
    // ============================================================
    const hud = g.el("div", "sl-hud"), el = (c, h) => g.el("div", c, h, hud);
    const over = g.canvas({ cls: "sl-over", dpr: 1.5 }), oc = over.ctx, hurtEl = el("sl-hurt"), scopeEl = el("sl-scope", "<i></i>");
    const cross = el("sl-cross", "<i></i><i></i><i></i><i></i><u></u>"), mark = el("sl-mark", "<i></i><i></i><i></i><i></i>");
    const topEl = el("sl-top", "<b></b><span></span>"), bossEl = el("sl-boss", "<b></b><i><u></u></i>"), scoreEl = el("sl-score", "<b>0</b><small></small>"), feed = el("sl-feed"), banner = el("sl-banner");
    const hpEl = el("sl-hp", "<small>Здоровье</small><b>100</b><i><u></u></i>"), amEl = el("sl-ammo", "<small></small><b></b><div></div>");
    bossEl.hidden = true; if (g.touch) g.stage.classList.add("sl-touch");
    const pad = g.el("div", "sl-pad"); pad.hidden = true;
    const stick = g.el("div", "sl-stick", "<i></i>", pad), bt = (c, h, l) => { const b = g.el("button", "sl-b " + c, h, pad); b.setAttribute("aria-label", l); return b; };
    const bFire = bt("fire", '<svg viewBox="0 0 40 40"><circle cx="20" cy="20" r="11"/><path d="M20 3v8M20 29v8M3 20h8M29 20h8"/></svg>', "Огонь"), bJump = bt("jump", "▲", "Прыжок"), bRel = bt("rel", "↻", "Перезарядка"), bGun = bt("gun", "1", "Сменить оружие"), bAim = bt("aim", "×4", "Прицел");

    // ============================================================
    // Состояние
    // ============================================================
    const pl = { x: 0, y: 0, z: 16, vx: 0, vy: 0, vz: 0, yaw: 0, pitch: 0, hp: 100, last: 9, bob: 0, ground: true };
    let state = "menu", wave = 0, gi = 0, owned = 1, am = GUNS.map((q) => q.mag), cool = 0, rel = 0, heat = 0, kick = 0, kickV = 0, aim = 0, fire = false, shotLock = false, aimOn = false, swap = 0, shake = 0, power = 0;
    let score = 0, kills = 0, shots = 0, hits = 0, heads = 0, streak = 0, streakT = 0, bestStreak = 0, time = 0, toSpawn = [], spawnT = 0, pauseT = 0, hurtDir = [], boss = null, muzzle = 0, slow = 0, flowT = 0;
    let sens = g.load("sens", 1);
    const foes = [], shotsE = [], debris = [], puffs = [], tracers = [], floats = [], picks = [], keys = {};
    const flow = new Int16Array(44 * 44), block = new Uint8Array(44 * 44);
    for (let z = 0; z < 44; z++) for (let x = 0; x < 44; x++) { const X = x - 21.5, Z = z - 21.5; block[z * 44 + x] = walls.some((w) => w.h > 0.5 && X > w.x0 - 0.5 && X < w.x1 + 0.5 && Z > w.z0 - 0.5 && Z < w.z1 + 0.5) ? 1 : 0; }

    // ---------- Физика ----------
    function push(o, r, y) { // вытолкнуть круг из преград
      for (const w of walls) { if (y > w.h - 0.06) continue; const cx = clamp(o.x, w.x0, w.x1), cz = clamp(o.z, w.z0, w.z1); let dx = o.x - cx, dz = o.z - cz; const d = dx * dx + dz * dz; if (d >= r * r) continue; if (d > 1e-7) { const l = Math.sqrt(d); o.x = cx + (dx / l) * r; o.z = cz + (dz / l) * r; } else { const a = [o.x - w.x0, w.x1 - o.x, o.z - w.z0, w.z1 - o.z], m = Math.min(...a); if (m === a[0]) o.x = w.x0 - r; else if (m === a[1]) o.x = w.x1 + r; else if (m === a[2]) o.z = w.z0 - r; else o.z = w.z1 + r; } }
    }
    const floor = (x, z, y, r) => { let h = 0; for (const w of walls) if (w.h < 3 && x > w.x0 - r && x < w.x1 + r && z > w.z0 - r && z < w.z1 + r && y >= w.h - 0.35 && w.h > h) h = w.h; return h; };
    function rayWall(o, d, max) { // луч до преграды или земли
      let t = max; if (d[1] < -1e-4) t = Math.min(t, -o[1] / d[1]);
      for (const w of walls) { let a = 0, b = t, ok = true; for (const k of [[0, w.x0, w.x1], [1, 0, w.h], [2, w.z0, w.z1]]) { const D = d[k[0]], O = o[k[0]]; if (Math.abs(D) < 1e-7) { if (O < k[1] || O > k[2]) { ok = false; break; } continue; } let p = (k[1] - O) / D, q = (k[2] - O) / D; if (p > q) { const s = p; p = q; q = s; } if (p > a) a = p; if (q < b) b = q; if (a > b) { ok = false; break; } } if (ok && a > 0 && a < t) t = a; }
      return t;
    }
    const raySphere = (o, d, c, r) => { const x = o[0] - c[0], y = o[1] - c[1], z = o[2] - c[2], b = x * d[0] + y * d[1] + z * d[2], q = x * x + y * y + z * z - r * r, D = b * b - q; if (D < 0) return -1; const t = -b - Math.sqrt(D); return t > 0 ? t : -1; };
    const sees = (e) => { const o = [e.x, e.y + 1.5 * e.s, e.z], d = [pl.x - o[0], pl.y + 1.4 - o[1], pl.z - o[2]], l = Math.hypot(...d); return rayWall(o, d.map((q) => q / l), l) >= l - 0.1; };
    // куда идти: волна расстояний от игрока по клеткам
    function buildFlow() { flow.fill(-1); const q = [], s = clamp(Math.round(pl.z + 21.5), 0, 43) * 44 + clamp(Math.round(pl.x + 21.5), 0, 43); flow[s] = 0; q.push(s); for (let i = 0; i < q.length; i++) { const p = q[i], x = p % 44, z = (p / 44) | 0; for (const n of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const X = x + n[0], Z = z + n[1], k = Z * 44 + X; if (X < 0 || Z < 0 || X > 43 || Z > 43 || flow[k] >= 0 || block[k]) continue; flow[k] = flow[p] + 1; q.push(k); } } }
    function route(e) { const x = clamp(Math.round(e.x + 21.5), 0, 43), z = clamp(Math.round(e.z + 21.5), 0, 43); let best = 1e9, bx = 0, bz = 0; for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) { const X = x + a, Z = z + b; if ((!a && !b) || X < 0 || Z < 0 || X > 43 || Z > 43) continue; const f = flow[Z * 44 + X]; if (f < 0 || (a && b && (block[z * 44 + X] || block[Z * 44 + x]))) continue; const v = f + (a && b ? 0.4 : 0); if (v < best) { best = v; bx = X - 21.5; bz = Z - 21.5; } } if (best > 1e8) return [pl.x - e.x, pl.z - e.z]; return [bx - e.x, bz - e.z]; }

    // ---------- Частицы ----------
    const puff = (x, y, z, n, sp, o) => { o = o || {}; for (let i = 0; i < n && puffs.length < 1000; i++) { const a = rand(PI * 2), b = rand(-0.3, 1.2), v = rand(0.25, 1) * sp; puffs.push({ x, y, z, vx: Math.cos(a) * Math.cos(b) * v, vy: Math.sin(b) * v + (o.up || 0), vz: Math.sin(a) * Math.cos(b) * v, s: rand(0.05, 0.16) * (o.s || 1), t: 0, l: rand(0.4, 1) * (o.l || 1), c: o.c || [0.9, 0.95, 1.05], g: o.g === undefined ? 6 : o.g, a: o.a || 0.9 }); } };
    const chunk = (k, p, v, s, t, l) => { if (debris.length < 70) debris.push({ k, p: p.slice(), v, r: [rand(6), rand(6), 0], w: [rand(-8, 8), rand(-8, 8), 0], s, tint: t, t: 0, l: l || 2.4 }); };

    // ---------- Враги ----------
    function spawn(kind) {
      const k = KIND[kind]; let x = 0, z = 0;
      for (let i = 0; i < 40; i++) { const s = Math.floor(rand(4)), t = rand(-18, 18); x = s < 2 ? t : (s === 2 ? -1 : 1) * 19.4; z = s < 2 ? (s ? 1 : -1) * 19.4 : t; if (kind === "boss") { x = rand(-12, 12); z = pl.z > 0 ? -17.5 : 17.5; } const c = block[Math.round(z + 21.5) * 44 + Math.round(x + 21.5)]; if (!c && Math.hypot(x - pl.x, z - pl.z) > 11) break; }
      const hard = 1 + wave * 0.05, hp = k.hp * hard * (kind === "boss" ? 1 + (wave - 5) * 0.09 : 1);
      const e = { kind, k, x, z, y: 0, vx: 0, vz: 0, s: k.s * (kind === "usual" ? rand(0.92, 1.1) : 1), hp, max: hp, bucket: k.bucket || 0, yaw: 0, st: "rise", t: 0, hop: rand(6), cd: rand(1, 2.4), wind: 0, flash: 0, los: false, losT: rand(0.4), side: pick([-1, 1]), name: kind === "boss" ? pick(BOSS) : pick(NAMES), hat: kind === "boss" ? "crown" : kind === "tank" ? "bucket" : kind === "fast" ? "santa" : pick(["top", "santa", "cap", "none", "top"]), sc: pick([[1, 0.24, 0.42], [0.2, 0.7, 1], [0.3, 0.9, 0.5], [1, 0.75, 0.2], [0.65, 0.35, 1]]), id: Math.random(), act: 0 };
      foes.push(e); puff(x, 0.3, z, kind === "boss" ? 90 : 26, kind === "boss" ? 7 : 4, { up: 2.4 }); snd.noise({ f: 500, f2: 160, t: 0.4, v: 0.16, type: "lowpass" });
      if (kind === "boss") { boss = e; bossEl.hidden = false; bossEl.querySelector("b").textContent = e.name; say("БОСС: " + e.name, "red", 2.6); snd.tone({ f: 70, f2: 46, t: 1.4, v: 0.5, type: "sawtooth", lp: 400 }); shake = 1; }
      return e;
    }
    // шары тела: низ, середина, голова
    const body = (e) => { const s = e.s, y = e.y; return [[e.x, y + 0.5 * s, e.z, 0.56 * s], [e.x, y + 1.24 * s, e.z, 0.42 * s], [e.x, y + 1.84 * s, e.z, 0.33 * s]]; };
    function hurtFoe(e, dmg, part, at, dir) {
      if (e.dead) return;
      const head = part === 2; let d = dmg * (power > 0 ? 2 : 1) * (head ? 2.4 : 1);
      if (head && e.bucket > 0) { e.bucket -= d; snd.tone({ f: 1500, f2: 900, t: 0.16, v: 0.2, type: "square", lp: 3000 }); e.flash = 0.6; floats.push({ p: at, s: "БОНК", c: "#c9d6e8", t: 0 }); if (e.bucket <= 0) { e.hat = "none"; chunk("bucket", [e.x, e.y + 2.1 * e.s, e.z], [dir[0] * 4, 5, dir[2] * 4], e.s, null, 3); snd.coin(); } return; }
      e.hp -= d; e.flash = 1; e.x += dir[0] * 0.05 / e.s; e.z += dir[2] * 0.05 / e.s; puff(at[0], at[1], at[2], head ? 14 : 8, 3.4);
      floats.push({ p: [at[0], at[1] + 0.15, at[2]], s: String(Math.round(d)), c: head ? "#ffe14d" : "#ffffff", t: 0, big: head });
      if (e.hp <= 0) kill(e, head, dir);
    }
    function kill(e, head, dir, quiet) {
      e.dead = true; foes.splice(foes.indexOf(e), 1); const b = body(e), boom = e.kind === "boss";
      b.forEach((q, i) => chunk("ball", [q[0], q[1], q[2]], [dir[0] * 3 + rand(-2, 2), rand(1.5, 4.5) + i, dir[2] * 3 + rand(-2, 2)], q[3], [1, 1, 1, 0], 1.5 + rand(0.6)));
      if (e.hat !== "none") chunk(e.hat, [e.x, e.y + 2.15 * e.s, e.z], [dir[0] * 2 + rand(-1, 1), 6, dir[2] * 2 + rand(-1, 1)], e.s, e.hat === "cap" ? [1, 1, 1, 0] : null, 2.8); chunk("nose", [e.x, e.y + 1.84 * e.s, e.z], [rand(-2, 2), 4, rand(-2, 2)], [0.08 * e.s, 0.34 * e.s, 0.08 * e.s], null, 2.4);
      puff(e.x, e.y + e.s, e.z, boom ? 160 : head ? 46 : 32, boom ? 11 : 5.4, { s: boom ? 2.2 : 1.3, up: 1.5, l: 1.2 }); snd.noise({ f: 1100, f2: 200, t: boom ? 1.1 : 0.32, v: boom ? 0.6 : 0.34, type: "lowpass" });
      if (quiet) return;
      kills++; streak++; streakT = 4; bestStreak = Math.max(bestStreak, streak); const mult = Math.min(5, 1 + Math.floor(streak / 3) * 0.5), pts = Math.round((e.k.pts + (head ? 50 : 0)) * mult); score += pts;
      floats.push({ p: [e.x, e.y + 2.4 * e.s, e.z], s: "+" + pts, c: "#5ee7ff", t: 0, big: true });
      if (head) { heads++; say("ХЕДШОТ", "gold", 0.8, true); snd.chord([1319, 1760, 2093], { t: 0.35, v: 0.13, type: "triangle", step: 0.045 }); } else { snd.tone({ f: 660, f2: 990, t: 0.12, v: 0.13, type: "triangle" }); }
      if (STREAK[streak]) { say(STREAK[streak], "red", 1.3); snd.chord([392, 523, 659].map((f) => f * (1 + Math.min(streak, 10) * 0.05)), { t: 0.3, v: 0.12, type: "square", step: 0.05, lp: 2400 }); }
      const l = g.el("div", "", "<b>Слава</b><i>" + (head ? "◎ " : "") + GUNS[gi].name + "</i><span>" + g.esc(e.name) + "</span>", feed); g.after(4, () => l.remove()); while (feed.children.length > 4) feed.firstChild.remove();
      if (boom) { boss = null; bossEl.hidden = true; shake = 1.6; slow = 1; say("БОСС ПОВЕРЖЕН", "gold", 3); snd.win(); g.party(undefined, undefined, 120, ["⛄", "🏆", "❄️"]); picks.push({ k: "cup", x: e.x, z: e.z, t: 0 }); }
      else if (Math.random() < (pl.hp < 45 ? 0.3 : 0.12)) picks.push({ k: "cup", x: e.x, z: e.z, t: 0 }); else if (Math.random() < 0.07) picks.push({ k: "bolt", x: e.x, z: e.z, t: 0 });
    }
    function throwBall(e, o) { // снежок в игрока: навесом, с упреждением и с промахом
      o = o || {}; const s = e.s, y = e.y + 1.5 * s, v = (o.v || 13) + wave * 0.35, dx = pl.x + pl.vx * 0.25 - e.x, dz = pl.z + pl.vz * 0.25 - e.z, d = Math.hypot(dx, dz), t = d / v, a = Math.atan2(dx, dz) + (o.a || 0) + rand(-1, 1) * (0.07 - Math.min(0.04, wave * 0.005)), vy = (pl.y + 1.15 - y + 0.5 * 7 * t * t) / t;
      shotsE.push({ x: e.x + Math.sin(a) * 0.6 * s, y, z: e.z + Math.cos(a) * 0.6 * s, vx: Math.sin(a) * v, vy: vy, vz: Math.cos(a) * v, r: o.r || 0.17, dmg: o.dmg || 11, t: 0, from: e, g: 7 }); snd.whoosh();
    }
    function blast(e) { puff(e.x, 0.7, e.z, 60, 7, { s: 1.6, up: 2 }); puff(e.x, 0.8, e.z, 24, 6, { c: [1, 0.55, 0.15], a: -1, s: 2 }); snd.noise({ f: 700, f2: 80, t: 0.6, v: 0.55, type: "lowpass" }); shake = Math.max(shake, 0.7); }
    function hurtMe(d, x, z) { if (state !== "play") return; pl.hp -= d; pl.last = 0; shake = Math.max(shake, 0.35 + d / 60); hurtDir.push({ a: Math.atan2(x - pl.x, z - pl.z), t: 1 }); snd.noise({ f: 420, f2: 120, t: 0.22, v: 0.5, type: "lowpass" }); snd.tone({ f: 130, f2: 70, t: 0.18, v: 0.35 }); if (navigator.vibrate && g.touch) navigator.vibrate(40); if (pl.hp <= 0) die(x, z); }

    // ---------- Волны ----------
    function wavePlan(n) { const l = []; if (n % 5 === 0) l.push("boss"); const u = 4 + n * 2 - (n % 5 === 0 ? 4 : 0), f = n > 1 ? Math.floor(n * 1.2) : 0, t = n > 2 ? Math.floor((n - 1) / 2) : 0; for (let i = 0; i < u; i++) l.push("usual"); for (let i = 0; i < f; i++) l.push("fast"); for (let i = 0; i < t; i++) l.push("tank"); return n % 5 === 0 ? [l[0]].concat(g.shuffle(l.slice(1))) : g.shuffle(l); }
    function nextWave() {
      wave++; toSpawn = wavePlan(wave); spawnT = 1.4; say("ВОЛНА " + wave, "", 1.9); snd.chord([196, 247, 294], { t: 0.7, v: 0.16, type: "sawtooth", lp: 900, step: 0.1 }); pl.hp = Math.min(100, pl.hp + 25);
      const n = GUNS.findIndex((q) => q.wave === wave); if (n > 0 && owned < n + 1) { owned = n + 1; g.after(1.5, () => { if (state !== "play") return; take(n); say("НОВАЯ ПУШКА: " + GUNS[n].name.toUpperCase(), "gold", 2.4); snd.coin(); }); }
    }
    let sayT = null;
    function say(t, c, sec, small) { banner.innerHTML = '<div class="' + (c || "") + (small ? " sm" : "") + '">' + t + "</div>"; if (sayT) g.stopTimer(sayT); sayT = g.after(sec || 1.5, () => { banner.innerHTML = ""; }); }

    // ---------- Оружие ----------
    const gun = () => GUNS[gi];
    function take(i) { if (i === gi || i >= owned || i < 0) return; gi = i; rel = 0; swap = 1; cool = 0.25; aimOn = false; snd.tone({ f: 500, f2: 800, t: 0.07, v: 0.12, type: "square", lp: 2000 }); }
    function reload() { if (rel > 0 || am[gi] === gun().mag || state !== "play") return; rel = gun().reload; aimOn = false; snd.noise({ f: 1800, t: 0.06, v: 0.2 }); g.after(gun().reload * 0.55, () => { if (rel > 0) snd.noise({ f: 2600, t: 0.05, v: 0.24 }); }); }
    const look = () => { const p = pl.pitch + kick; return [-Math.sin(pl.yaw) * Math.cos(p), Math.sin(p), -Math.cos(pl.yaw) * Math.cos(p)]; }, eye = () => [pl.x, pl.y + 1.62 + Math.sin(pl.bob * 2) * 0.03, pl.z];
    function shoot() {
      const q = gun(); if (cool > 0 || rel > 0 || swap > 0.6) return; if (am[gi] <= 0) { snd.tick(0.7); reload(); return; }
      cool = q.rate; am[gi]--; shots++; muzzle = 1; const o = eye(), d = look(), sp = q.zoom && aim > 0.8 ? 0.0004 : q.spread * (1 + heat * 1.8 + (Math.hypot(pl.vx, pl.vz) > 1 ? 0.7 : 0) + (pl.ground ? 0 : 1.6)) * (1 - aim * 0.55), a = rand(6.283), r = Math.sqrt(Math.random()) * sp, sx = Math.cos(a) * r, sy = Math.sin(a) * r, rx = [Math.cos(pl.yaw), 0, -Math.sin(pl.yaw)];
      const D = [d[0] + rx[0] * sx, d[1] + sy, d[2] + rx[2] * sx], L = Math.hypot(...D); D[0] /= L; D[1] /= L; D[2] /= L;
      heat = Math.min(1, heat + (q.auto ? 0.13 : 0.3)); kickV += q.kick * 14; pl.yaw += rand(-0.25, 0.25) * q.kick;
      const tw = rayWall(o, D, 90), list = []; foes.forEach((e) => { let b = null; body(e).forEach((s, i) => { const t = raySphere(o, D, s, s[3] * 1.06); if (t > 0 && t < tw && (!b || t < b.t)) b = { t, i, e }; }); if (b) { const s = body(e)[2], h = raySphere(o, D, s, s[3] * 1.12); if (h > 0 && h < tw) b.i = 2; list.push(b); } });
      shotsE.forEach((s) => { if (s.big) { const t = raySphere(o, D, [s.x, s.y, s.z], s.r); if (t > 0 && t < tw) list.push({ t, big: s }); } });
      list.sort((x, y) => x.t - y.t); const hit = q.zoom ? list.slice(0, 4) : list.slice(0, 1); let end = tw;
      hit.forEach((h) => { const at = [o[0] + D[0] * h.t, o[1] + D[1] * h.t, o[2] + D[2] * h.t]; if (h.big) { h.big.hp -= q.dmg; puff(at[0], at[1], at[2], 12, 4); if (h.big.hp <= 0) { h.big.t = 99; puff(h.big.x, h.big.y, h.big.z, 60, 6, { s: 2 }); snd.splat(); } } else hurtFoe(h.e, q.dmg, h.i, at, D); mark.className = "sl-mark"; void mark.offsetWidth; mark.className = "sl-mark on" + (h.i === 2 ? " head" : ""); });
      if (hit.length) { hits++; if (!q.zoom) end = hit[0].t; snd.tick(hit[0].i === 2 ? 1.7 : 1.15); } else if (tw < 89) puff(o[0] + D[0] * tw, Math.max(0.05, o[1] + D[1] * tw), o[2] + D[2] * tw, 7, 2.6);
      const f = aim > 0.8 && q.zoom ? [0, -0.05] : [0.2, -0.17], m = [o[0] + rx[0] * f[0] + D[0] * 0.7, o[1] + f[1] + D[1] * 0.7, o[2] + rx[2] * f[0] + D[2] * 0.7]; tracers.push({ a: m, d: D, L: Math.max(0.1, end - 0.7), t: 0, c: gi === 2 ? [0.5, 0.9, 1.2] : [1, 1, 1.1] });
      if (gi === 0) { snd.noise({ f: 1500, f2: 500, t: 0.1, v: 0.3 }); snd.tone({ f: 420, f2: 130, t: 0.1, v: 0.3, type: "triangle" }); } else if (gi === 1) { snd.noise({ f: 1100, f2: 320, t: 0.09, v: 0.34, type: "lowpass" }); snd.tone({ f: 230, f2: 80, t: 0.08, v: 0.32, type: "square", lp: 1200 }); } else { snd.noise({ f: 2200, f2: 160, t: 0.5, v: 0.5, type: "lowpass" }); snd.tone({ f: 900, f2: 70, t: 0.3, v: 0.35, type: "triangle" }); }
      if (am[gi] === 0) g.after(0.2, reload);
    }

    // ---------- Начало, пауза, конец ----------
    function start() {
      g.closeScreen(); foes.length = shotsE.length = debris.length = puffs.length = tracers.length = floats.length = picks.length = 0; feed.innerHTML = ""; boss = null; bossEl.hidden = true; hurtDir = [];
      Object.assign(pl, { x: 0, y: 0, z: 16, vx: 0, vy: 0, vz: 0, yaw: 0, pitch: 0.03, hp: 100, last: 9 }); wave = 0; gi = 0; owned = 1; am = GUNS.map((q) => q.mag); cool = rel = heat = kick = kickV = 0; aim = 0; aimOn = false; score = kills = shots = hits = heads = streak = bestStreak = time = power = 0; fire = false; state = "play"; pauseT = 0.6; toSpawn = [];
      hud.classList.add("on"); if (g.touch) pad.hidden = false; else lock();
    }
    function lock() { try { const p = cv.el.requestPointerLock(); if (p && p.catch) p.catch(() => {}); } catch (e) { /* без захвата мыши прицел ходит за курсором */ } }
    const KEYS = '<div class="sl-keys"><span><kbd>W</kbd><kbd>A</kbd><kbd>S</kbd><kbd>D</kbd> ходить</span><span><kbd>Shift</kbd> бежать</span><span><kbd>Пробел</kbd> прыжок</span><span>Мышь — целиться и стрелять</span><span>Правая кнопка — прицел</span><span><kbd>R</kbd> перезарядка</span><span><kbd>1</kbd><kbd>2</kbd><kbd>3</kbd> оружие</span></div>', TOUCH = '<div class="sl-keys"><span>Левый палец — ходить</span><span>Правый палец — смотреть</span><span>Стреляет сам, когда прицел на враге</span></div>';
    function menu() { state = "menu"; hud.classList.remove("on"); pad.hidden = true; const b = g.best("score"); g.screen({ title: "Снежный шутер", text: "Снеговики пришли за Новым годом. Отбивайся, целься в голову.", html: g.touch ? TOUCH : KEYS, stats: b ? [[num(b), "рекорд"], [g.best("wave") || 1, "лучшая волна"]] : null, buttons: [["В бой", start, "main"]] }); }
    function pause() { if (state !== "play") return; state = "pause"; fire = false; Object.keys(keys).forEach((k) => (keys[k] = false)); const s = g.screen({ title: "Пауза", html: '<label class="sl-sens">Чувствительность <input type="range" min="0.3" max="2.4" step="0.05" value="' + sens + '"></label>' + (g.touch ? TOUCH : KEYS), buttons: [["Продолжить", () => { state = "play"; if (!g.touch) lock(); }, "main"], ["Закончить", () => finish()]] }), i = s.querySelector("input"); g.on(i, "input", () => { sens = +i.value; g.save("sens", sens); }); }
    function die(x, z) { state = "dead"; pl.hp = 0; fire = false; slow = 1; snd.lose(); if (document.pointerLockElement) document.exitPointerLock(); say("ТЕБЯ ЗАЛЕПИЛИ", "red", 1.6); void x; void z; g.after(1.7, finish); }
    function finish() { state = "end"; if (document.pointerLockElement) document.exitPointerLock(); pad.hidden = true; hud.classList.remove("on"); banner.innerHTML = ""; const r = g.record("score", score); g.record("wave", wave); const k = RANKS.filter((q) => score >= q[0]).pop()[1]; g.screen({ title: "GG WP", text: "Звание: <b>" + k + "</b>", fresh: r.isNew && score > 0, stats: [[num(score), "очки"], [wave, "волна"], [kills, "снеговиков"], [heads, "хедшоты"], [(shots ? Math.round((hits / shots) * 100) : 0) + "%", "точность"], ["×" + bestStreak, "лучшая серия"]], buttons: [["Ещё катку", start, "main"], ["Меню", menu]] }); if (r.isNew && score > 0) { snd.win(); g.party(undefined, undefined, 90, ["🏆", "⛄"]); } }

    // ---------- Мышь и клавиши ----------
    g.on(document, "pointerlockchange", () => { if (!document.pointerLockElement && state === "play" && !g.touch) pause(); });
    g.on(document, "mousemove", (e) => { if (state !== "play" || g.touch || document.pointerLockElement !== cv.el) return; turn(e.movementX, e.movementY); });
    const turn = (x, y) => { const k = 0.0021 * sens * (1 - aim * (gun().zoom ? 0.72 : 0.35)); pl.yaw -= clamp(x, -300, 300) * k; pl.pitch = clamp(pl.pitch - clamp(y, -300, 300) * k, -1.45, 1.45); };
    g.on(cv.el, "mousedown", (e) => { if (g.touch || state !== "play") return; e.preventDefault(); if (document.pointerLockElement !== cv.el) lock(); if (e.button === 0) { fire = true; shotLock = false; } if (e.button === 2) aimOn = true; });
    g.on(window, "mouseup", (e) => { if (e.button === 0) fire = false; if (e.button === 2) aimOn = false; }); g.on(cv.el, "contextmenu", (e) => e.preventDefault());
    g.on(cv.el, "wheel", (e) => { if (state !== "play" || document.pointerLockElement !== cv.el) return; e.preventDefault(); take((gi + (e.deltaY > 0 ? 1 : owned - 1)) % owned); }, { passive: false });
    const MOVE = { KeyW: 1, KeyA: 1, KeyS: 1, KeyD: 1, ArrowUp: 1, ArrowDown: 1, ArrowLeft: 1, ArrowRight: 1, ShiftLeft: 1, ShiftRight: 1, Space: 1 };
    g.keys((e, down) => { if (state !== "play") return false; if (MOVE[e.code]) { keys[e.code] = down; return true; } if (e.code === "KeyR") { if (down) reload(); return true; } const m = /^Digit([123])$/.exec(e.code); if (m) { if (down) take(+m[1] - 1); return true; } if (e.code === "KeyQ") { if (down && !e.repeat) take((gi + 1) % owned); return true; } if (e.code === "KeyP" || e.code === "Escape") { if (down) pause(); return e.code === "KeyP"; } return false; });
    // телефон: левая половина — ходьба, правая — взгляд
    const joy = { id: null, x: 0, y: 0, ox: 0, oy: 0 }; let lookId = null, auto = 0;
    if (g.touch) {
      g.pointer(pad, { down(p) { if (p.e.target.closest(".sl-b")) return false; if (p.x < g.W * 0.45 && joy.id === null) { joy.id = p.id; joy.ox = p.x; joy.oy = p.y; joy.x = joy.y = 0; stick.style.cssText = "left:" + p.x + "px;top:" + p.y + "px;bottom:auto"; stick.classList.add("on"); } else if (lookId === null) lookId = p.id; }, move(p) { if (p.id === joy.id) { let x = p.x - joy.ox, y = p.y - joy.oy; const l = Math.hypot(x, y), m = 48; if (l > m) { x *= m / l; y *= m / l; } joy.x = x / m; joy.y = y / m; stick.firstChild.style.transform = "translate(" + x + "px," + y + "px)"; } else if (p.id === lookId) turn(p.dx * 2.6 * (auto > 0 ? 0.6 : 1), p.dy * 2.2 * (auto > 0 ? 0.6 : 1)); }, up(p) { if (p.id === joy.id) { joy.id = null; joy.x = joy.y = 0; stick.classList.remove("on"); stick.style.cssText = ""; stick.firstChild.style.transform = ""; } if (p.id === lookId) lookId = null; } });
      const hold = (b, a, z) => { g.on(b, "pointerdown", (e) => { e.preventDefault(); b.classList.add("on"); a(); }); ["pointerup", "pointercancel", "pointerleave"].forEach((t) => g.on(b, t, () => { b.classList.remove("on"); if (z) z(); })); };
      hold(bFire, () => { fire = true; shotLock = false; }, () => { fire = false; }); hold(bJump, () => { keys.Space = true; }, () => { keys.Space = false; }); hold(bRel, reload); hold(bGun, () => take((gi + 1) % owned)); hold(bAim, () => { aimOn = !aimOn; });
    }
    g.onHide = () => { if (state === "play") pause(); };

    // ============================================================
    // Кадр: сначала мир, потом картинка
    // ============================================================
    const angle = (a, b) => { let d = (b - a) % (PI * 2); if (d > PI) d -= PI * 2; if (d < -PI) d += PI * 2; return d; };
    function step(dt) {
      time += dt; pl.last += dt; cool -= dt; heat = Math.max(0, heat - dt * 2.4); swap = Math.max(0, swap - dt * 3.4); power = Math.max(0, power - dt); if (streakT > 0 && (streakT -= dt) <= 0) streak = 0;
      if (rel > 0 && (rel -= dt) <= 0) { rel = 0; am[gi] = gun().mag; snd.tone({ f: 700, t: 0.05, v: 0.12, type: "square", lp: 2400 }); }
      // отдача — пружинка
      kickV += (-kick * 190 - kickV * 19) * dt; kick += kickV * dt; aim += ((aimOn && !rel ? 1 : 0) - aim) * Math.min(1, dt * 13);
      // игрок
      let fx = (keys.KeyD || keys.ArrowRight ? 1 : 0) - (keys.KeyA || keys.ArrowLeft ? 1 : 0) + joy.x, fz = (keys.KeyS || keys.ArrowDown ? 1 : 0) - (keys.KeyW || keys.ArrowUp ? 1 : 0) + joy.y; const l = Math.hypot(fx, fz), run = (keys.ShiftLeft || keys.ShiftRight || (g.touch && joy.y < -0.92)) && fz < 0 && aim < 0.4; if (l > 1) { fx /= l; fz /= l; }
      const sp = (run ? 7.8 : 5.3) * (1 - aim * 0.45), cy = Math.cos(pl.yaw), sy = Math.sin(pl.yaw), tx = (fx * cy + fz * sy) * sp, tz = (-fx * sy + fz * cy) * sp, k = Math.min(1, dt * (pl.ground ? 12 : 3)); pl.vx += (tx - pl.vx) * k; pl.vz += (tz - pl.vz) * k;
      if (keys.Space && pl.ground) { pl.vy = 5.9; pl.ground = false; snd.noise({ f: 600, t: 0.1, v: 0.1 }); }
      pl.vy -= 16 * dt; pl.x += pl.vx * dt; pl.z += pl.vz * dt; push(pl, 0.4, pl.y + 0.05); pl.y += pl.vy * dt; const fl = floor(pl.x, pl.z, pl.y, 0.28); if (pl.y <= fl) { if (!pl.ground && pl.vy < -4) snd.noise({ f: 300, t: 0.12, v: 0.2, type: "lowpass" }); pl.y = fl; pl.vy = 0; pl.ground = true; } else if (pl.y > fl + 0.02) pl.ground = false;
      const v = Math.hypot(pl.vx, pl.vz); if (pl.ground && v > 0.6) { const b = pl.bob; pl.bob += dt * v * 1.25; if (Math.floor(b / PI) !== Math.floor(pl.bob / PI)) snd.noise({ f: 900 + rand(500), f2: 400, t: 0.09, v: run ? 0.075 : 0.05 }); }
      if (pl.last > 5 && pl.hp < 100) pl.hp = Math.min(100, pl.hp + dt * 9);
      // огонь; на телефоне — сам, когда прицел на враге
      if (g.touch) { const o = eye(), d = look(), tw = rayWall(o, d, 60); let on = null, near = 0.075; foes.forEach((e) => { if (e.st === "rise" && e.t < 0.6) return; const b = body(e); for (const s of b) { const t = raySphere(o, d, s, s[3] * 1.15); if (t > 0 && t < tw) on = e; } const c = b[1], q = [c[0] - o[0], c[1] - o[1], c[2] - o[2]], L = Math.hypot(...q), an = Math.acos(clamp((q[0] * d[0] + q[1] * d[1] + q[2] * d[2]) / L, -1, 1)); if (an < near && L < tw + 1) { near = an; const ty = Math.atan2(-q[0], -q[2]), tp = Math.asin(q[1] / L); pl.yaw += angle(pl.yaw, ty) * Math.min(1, dt * 2.6); pl.pitch += (tp + 0.02 - pl.pitch) * Math.min(1, dt * 2); } }); auto = on ? 0.12 : auto - dt; if (auto > 0 && !fire && cool <= 0) { if (!gun().zoom || Math.random() < 0.2) shoot(); } }
      if (fire && (gun().auto || !shotLock)) { shoot(); shotLock = true; }
      // волны
      if (pauseT > 0) { pauseT -= dt; if (pauseT <= 0) nextWave(); } else { spawnT -= dt; const lim = Math.min(12, 4 + wave); if (toSpawn.length && spawnT <= 0 && foes.length < lim) { spawn(toSpawn.shift()); spawnT = rand(0.5, 1.5) * Math.max(0.45, 1 - wave * 0.05); } if (!toSpawn.length && !foes.length) { pauseT = 3.2; say("ВОЛНА ПРОЙДЕНА", "gold", 1.8); snd.ok(); score += wave * 100; } }
      if ((flowT -= dt) <= 0) { flowT = 0.25; buildFlow(); }
      for (const e of foes.slice()) foe(e, dt);
      // вражеские снежки
      for (let i = shotsE.length - 1; i >= 0; i--) {
        const s = shotsE[i]; s.t += dt; const ox = s.x, oy = s.y, oz = s.z; if (!s.big) s.vy -= s.g * dt; s.x += s.vx * dt; s.y += s.vy * dt; s.z += s.vz * dt; if (s.big) { s.y = s.r; s.rot = (s.rot || 0) + dt * 7; if (Math.random() < 0.5) puff(s.x, 0.15, s.z, 1, 1.4); }
        const d = [s.x - ox, s.y - oy, s.z - oz], L = Math.hypot(...d) || 1e-6, w = rayWall([ox, Math.max(0.01, oy), oz], d.map((q) => q / L), L + (s.big ? s.r * 0.6 : 0)), me = Math.hypot(s.x - pl.x, clamp(s.y, pl.y + 0.3, pl.y + 1.6) - s.y, s.z - pl.z) < s.r + 0.38;
        if (me) { hurtMe(s.dmg, ox, oz); puff(s.x, s.y, s.z, s.big ? 50 : 14, s.big ? 6 : 3); snd.splat(); shotsE.splice(i, 1); } else if (w < L + (s.big ? s.r * 0.5 : 0) || s.t > 7) { puff(s.x, Math.max(0.1, s.y), s.z, s.big ? 50 : 9, s.big ? 6 : 2.6); if (s.big) snd.splat(); shotsE.splice(i, 1); }
      }
      for (let i = picks.length - 1; i >= 0; i--) { const p = picks[i]; p.t += dt; if (Math.hypot(p.x - pl.x, p.z - pl.z) < 1.1) { if (p.k === "cup") { pl.hp = Math.min(100, pl.hp + 40); g.toast("Какао: +40 к здоровью"); } else { power = 9; say("ДВОЙНОЙ УРОН", "", 1.6); } snd.coin(); puff(p.x, 0.7, p.z, 14, 3, { a: -0.8, c: [0.4, 0.9, 1] }); picks.splice(i, 1); } else if (p.t > 22) picks.splice(i, 1); }
    }
    function foe(e, dt) {
      e.t += dt; e.flash = Math.max(0, e.flash - dt * 7); const dx = pl.x - e.x, dz = pl.z - e.z, d = Math.hypot(dx, dz) || 0.01, s = e.s;
      if (e.st === "rise") { const T = e.kind === "boss" ? 1.6 : 0.8; e.y = -2.2 * s * Math.pow(1 - Math.min(1, e.t / T), 2); e.yaw = Math.atan2(dx, dz); if (e.t >= T) { e.st = "go"; e.y = 0; } return; }
      if ((e.losT -= dt) <= 0) { e.losT = 0.3; e.los = sees(e); }
      e.yaw += angle(e.yaw, Math.atan2(dx, dz)) * Math.min(1, dt * 7); let vx = 0, vz = 0, sp = e.k.sp * (1 + Math.min(0.45, wave * 0.03));
      const keep = e.k.keep || 0;
      if (e.wind > 0) { e.wind -= dt; sp = 0; if (e.wind <= 0) { if (e.kind === "boss") bossHit(e); else { const n = e.k.balls || 1; for (let i = 0; i < n; i++) throwBall(e, { a: (i - (n - 1) / 2) * 0.16, dmg: 10 + (n > 1 ? 1 : 0) }); } e.cd = rand(1.5, 3.2) * Math.max(0.55, 1 - wave * 0.04); } }
      else {
        if (e.kind === "fast") { const r = route(e), l = Math.hypot(r[0], r[1]) || 1; if (d < 3.2 && e.los) { vx = dx / d; vz = dz / d; } else { vx = r[0] / l; vz = r[1] / l; } if (d < 1.25) { blast(e); hurtMe(e.k.boom, e.x, e.z); kill(e, false, [0, 1, 0], true); return; } }
        else if (d > keep || !e.los) { const r = route(e), l = Math.hypot(r[0], r[1]) || 1; vx = r[0] / l; vz = r[1] / l; }
        else { vx = (dz / d) * e.side * 0.55; vz = (-dx / d) * e.side * 0.55; if (Math.random() < dt * 0.4) e.side *= -1; if (d < 4.5) { vx -= dx / d; vz -= dz / d; } }
        if (e.kind !== "fast") { e.cd -= dt; if (e.cd <= 0 && e.los && d < 24) { e.wind = e.kind === "boss" ? 0.8 : 0.5; snd.tone({ f: 300, f2: 420, t: 0.12, v: 0.04, type: "triangle" }); } }
      }
      for (const o of foes) if (o !== e) { const ax = e.x - o.x, az = e.z - o.z, q = Math.hypot(ax, az), m = 0.62 * (s + o.s); if (q < m && q > 0.001) { vx += (ax / q) * (m - q) * 2.4; vz += (az / q) * (m - q) * 2.4; } }
      e.vx += (vx * sp - e.vx) * Math.min(1, dt * 6); e.vz += (vz * sp - e.vz) * Math.min(1, dt * 6); e.x += e.vx * dt; e.z += e.vz * dt; push(e, 0.5 * Math.min(1.6, s), 0.05); e.x = clamp(e.x, -A + 0.7, A - 0.7); e.z = clamp(e.z, -A + 0.7, A - 0.7);
      const v = Math.hypot(e.vx, e.vz), h = e.hop; e.hop += dt * (2.4 + v * 1.7) / Math.sqrt(s); e.y = v > 0.3 ? Math.abs(Math.sin(e.hop)) * 0.26 * Math.sqrt(s) * Math.min(1, v / 1.6) : e.y * 0.85; if (Math.floor(h / PI) !== Math.floor(e.hop / PI) && v > 0.4) { puff(e.x, 0.08, e.z, 3, 1.5); if (e.kind === "boss") { shake = Math.max(shake, 0.3); snd.tone({ f: 70, f2: 40, t: 0.2, v: 0.35 }); } }
    }
    function bossHit(e) { e.act = (e.act + 1) % 3; if (e.act === 0) for (let i = -2; i < 3; i++) throwBall(e, { a: i * 0.17, r: 0.26, dmg: 14, v: 14 }); else if (e.act === 1) { const a = Math.atan2(pl.x - e.x, pl.z - e.z); shotsE.push({ big: true, hp: 130, x: e.x + Math.sin(a) * 2, y: 0.95, z: e.z + Math.cos(a) * 2, vx: Math.sin(a) * 9.5, vy: 0, vz: Math.cos(a) * 9.5, r: 0.95, dmg: 32, t: 0, g: 0 }); snd.noise({ f: 200, t: 0.8, v: 0.4, type: "lowpass" }); } else for (let i = 0; i < 3; i++) spawn("fast"); }

    // ---------- Рисуем ----------
    const BULB = [[1, 0.2, 0.3], [0.2, 0.75, 1], [1, 0.8, 0.15], [0.3, 1, 0.5], [0.8, 0.35, 1]], sub = (m, p, r, s) => M.mul(m, M.make(p, r, s));
    function drawFoe(e) {
      const s = e.s, f = e.flash * 0.75, white = [1, 1, 1, f], hop = Math.abs(Math.sin(e.hop)), q = e.st === "rise" ? 1 : 1 + (hop - 0.5) * 0.09, m = M.make([e.x, e.y, e.z], [0, e.yaw, Math.sin(e.hop) * 0.05], [s / Math.sqrt(q), s * q, s / Math.sqrt(q)]), low = e.hp / e.max, tint = e.kind === "tank" ? [0.8, 0.88, 1.05, f] : e.kind === "fast" ? [1.05, 0.9, 0.9, f] : e.kind === "boss" ? [0.82, 0.9, 1.15, f] : white;
      B.ball.put(sub(m, [0, 0.5, 0], [0, 0, 0], [0.58, 0.54, 0.58]), tint); B.ball.put(sub(m, [0, 1.24, 0], [0, 0, 0], 0.42), tint); const hd = sub(m, [0, 1.84, 0], [e.wind > 0 ? -0.2 : 0.04, 0, Math.sin(e.hop * 0.5) * 0.06], 1); B.ball.put(sub(hd, [0, 0, 0], [0, 0, 0], 0.33), tint);
      [-1, 1].forEach((k) => { B.coal.put(sub(hd, [k * 0.125, 0.06, 0.28], [0, 0, 0], 0.062)); B.eye.put(sub(hd, [k * 0.125, 0.06, 0.325], [0, 0, 0], 0.026)); B.brow.put(sub(hd, [k * 0.13, 0.155, 0.29], [0, 0, k * 0.5], [0.15, 0.036, 0.05])); const w = e.wind > 0 && (k > 0 || e.k.balls), a = w ? 1.5 + Math.sin(g.t * 34) * 0.08 : 0.2 + Math.sin(e.hop + k) * 0.2; B.arm.put(k > 0 ? sub(m, [0.34, 1.36, 0.04], [0, w ? 0.5 : -0.25, a], 0.95) : sub(m, [-0.34, 1.36, 0.04], [0, PI + (w ? -0.5 : 0.25), -a * -1], 0.95)); });
      if (e.wind > 0) B.ball.put(sub(m, [0.66, 2.35, 0.1], [0, 0, 0], e.kind === "boss" ? 0.3 : 0.17), white);
      B.nose.put(sub(hd, [0, -0.01, 0.29], [PI / 2, 0, 0], [0.062, 0.4, 0.062])); for (let i = 0; i < 5; i++) { const a = (i - 2) * 0.3; B.coal.put(sub(hd, [Math.sin(a) * 0.19, -0.2 + Math.abs(a) * -0.05 + 0.02, 0.265 - Math.abs(a) * 0.04], [0, 0, 0], 0.028)); } for (let i = 0; i < 3; i++) B.coal.put(sub(m, [0, 1.06 + i * 0.17, 0.4 - Math.abs(i - 1) * 0.025], [0, 0, 0], 0.044));
      B.scarf.put(sub(m, [0, 1.58, 0], [0, 0, 0], 0.96), [e.sc[0], e.sc[1], e.sc[2], f]); if (e.hat !== "none") B[e.hat].put(sub(hd, [0, e.hat === "bucket" ? 0.18 : 0.23, 0], [-0.1, 0, 0.08], e.hat === "crown" ? 0.95 : 1), [1, 1, 1, f]);
      if (low < 1 && e.kind !== "boss" && e.st !== "rise") floats.push({ bar: low, p: [e.x, e.y + 2.5 * s, e.z], t: 0 });
      if (e.kind === "fast") { const p = M.point(m, [0.1, 2.5, 0]); puffs.length < 900 && Math.random() < 0.7 && puffs.push({ x: p[0], y: p[1], z: p[2], vx: rand(-1, 1), vy: rand(0, 1.6), vz: rand(-1, 1), s: 0.07, t: 0, l: 0.35, c: [1, 0.7, 0.2], g: 2, a: -1 }); }
    }
    let hpShow = 100, oTop = "", oScore = "", oAm = "";
    g.loop((real, t) => {
      slow = Math.max(0, slow - real * 0.9); const dt = real * (slow > 0 ? 0.35 : 1);
      if (state === "play") step(dt); if (state === "dead") { pl.pitch += (0.5 - pl.pitch) * real * 2; }
      if (state === "pause" || state === "end") { /* мир замер */ }
      const act = state !== "pause", W = cv.w, H = cv.h; shake = Math.max(0, shake - real * 2.4); muzzle = Math.max(0, muzzle - real * 14);
      // камера
      let E, D; if (state === "menu") { const a = t * 0.11; E = [Math.sin(a) * 15, 4.2 + Math.sin(t * 0.3), Math.cos(a) * 15]; D = [-Math.sin(a), -0.13, -Math.cos(a)]; } else { E = eye(); if (state === "dead" || state === "end") E[1] = pl.y + 0.6; D = look(); }
      const sh = shake * shake * 0.05, view = M.look(E, [E[0] + D[0] + rand(-sh, sh), E[1] + D[1] + rand(-sh, sh), E[2] + D[2] + rand(-sh, sh)]), zoom = gun().zoom, base = W / H < 1 ? 1.32 : 1.1, fov = lerp(base + Math.min(0.09, Math.hypot(pl.vx, pl.vz) * 0.011), zoom ? 0.3 : 0.86, state === "play" ? g.ease(aim) : 0), proj = M.persp(fov, W / H, 0.06, 140);
      // копии деталей на этот кадр
      Object.values(B).forEach((m) => m.clear()); parts.clear(); flash.clear();
      bulbs.forEach((b, i) => { const c = BULB[b[3]], k = 0.35 + 0.65 * Math.pow(0.5 + 0.5 * Math.sin(t * 2.6 + b[3] * 1.3 + i * 0.05), 2); B.bulb.put(M.make([b[0], b[1], b[2]]), [c[0] * k + 0.05, c[1] * k + 0.05, c[2] * k + 0.05, 0]); parts.put(b[0], b[1], b[2], 0.42, c[0], c[1], c[2], -0.42 * k); });
      B.star.put(M.make([0, 9.1, 0], [0, t * 0.7, 0], 1)); parts.put(0, 9.1, 0, 3.6, 1, 0.8, 0.3, -0.5); halos.forEach((h) => parts.put(h[0], h[1], h[2], h[3], h[4], h[5], h[6], -h[7]));
      foes.forEach(drawFoe);
      shotsE.forEach((s) => { B.ball.put(M.make([s.x, s.y, s.z], [s.rot || 0, Math.atan2(s.vx, s.vz), 0], s.r)); if (!s.big && act) parts.put(s.x, s.y, s.z, s.r * 3.4, 0.6, 0.8, 1, -0.3); });
      picks.forEach((p) => { const y = 0.55 + Math.sin(p.t * 3) * 0.1; B[p.k].put(M.make([p.x, y, p.z], [0, p.t * 2, 0], p.k === "cup" ? 1.5 : 1.3)); const c = p.k === "cup" ? [1, 0.4, 0.5] : [0.3, 0.9, 1]; parts.put(p.x, y + 0.2, p.z, 1.6, c[0], c[1], c[2], -0.45); });
      for (let i = debris.length - 1; i >= 0; i--) { const d = debris[i]; if (act) { d.t += dt; if (d.t > d.l) { debris.splice(i, 1); continue; } d.v[1] -= 14 * dt; for (let k = 0; k < 3; k++) { d.p[k] += d.v[k] * dt; d.r[k] += d.w[k] * dt; } const r = typeof d.s === "number" ? d.s * 0.6 : 0.1; if (d.p[1] < r) { d.p[1] = r; if (d.v[1] < -2) puff(d.p[0], 0.1, d.p[2], 3, 1.6); d.v[1] *= -0.35; d.v[0] *= 0.7; d.v[2] *= 0.7; } } const k = clamp((d.l - d.t) / 0.6, 0, 1), s = typeof d.s === "number" ? d.s * k : d.s.map((q) => q * k); B[d.k].put(M.make(d.p, d.r, s), d.tint); }
      for (let i = puffs.length - 1; i >= 0; i--) { const p = puffs[i]; if (act) { p.t += dt; if (p.t > p.l) { puffs[i] = puffs[puffs.length - 1]; puffs.pop(); continue; } p.vy -= p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; if (p.y < 0.03) { p.y = 0.03; p.vx *= 0.8; p.vz *= 0.8; } } const u = 1 - p.t / p.l; parts.put(p.x, p.y, p.z, p.s * (1 + (1 - u) * 1.4), p.c[0], p.c[1], p.c[2], p.a * u); }
      for (let i = tracers.length - 1; i >= 0; i--) { const q = tracers[i]; q.t += dt * 170; if (q.t > q.L + 6) { tracers.splice(i, 1); continue; } for (let k = 0; k < 7; k++) { const l = q.t - k * 0.85; if (l > 0 && l < q.L) parts.put(q.a[0] + q.d[0] * l, q.a[1] + q.d[1] * l, q.a[2] + q.d[2] * l, 0.13 - k * 0.011, q.c[0], q.c[1], q.c[2], 0.95 - k * 0.12); } }
      fires.forEach((f, i) => { for (let k = 0; k < 7; k++) { const u = (t * 1.5 + k / 7 + i * 0.3) % 1; parts.put(f[0] + Math.sin(k * 4 + t * 3) * 0.13 * (1 - u), f[1] - 0.1 + u * 0.95, f[2] + Math.cos(k * 5 + t * 2.4) * 0.13 * (1 - u), 0.6 * (1 - u) + 0.1, 1, 0.55 - u * 0.35, 0.12, -0.75 * (1 - u)); } });
      // снегопад вокруг камеры
      const N = g.touch ? 240 : 460; for (let i = 0; i < N; i++) { const w = 26, k = 1 + ((i * 37) % 10) / 12, x = E[0] - w / 2 + ((((i * 7.31 + t * 0.7 + Math.sin(t * 0.8 + i) * 0.4 - E[0]) % w) + w) % w), z = E[2] - w / 2 + ((((i * 11.7 + Math.cos(t * 0.6 + i) * 0.4 - E[2]) % w) + w) % w), y = 11 - ((i * 3.71 + t * 1.5 * k) % 11); parts.put(x, y, z, 0.055 * k, 0.9, 0.95, 1.05, 0.8); }
      // оружие в руках
      const front = []; if ((state === "play" || state === "pause") && !(zoom && aim > 0.75)) {
        const inv = M.invView(view), mv = Math.min(1, Math.hypot(pl.vx, pl.vz) / 6), a = g.ease(aim), dn = swap * 0.32 + (rel > 0 ? Math.sin(clamp(rel / gun().reload, 0, 1) * PI) * 0.2 : 0), hp = W / H < 1 ? 0.1 : 0.235;
        const p = [lerp(hp, 0, a) + Math.sin(pl.bob) * 0.012 * mv * (1 - a), lerp(-0.2, -0.128, a) + Math.abs(Math.cos(pl.bob)) * -0.012 * mv - dn + Math.sin(t * 1.6) * 0.002, lerp(-0.62, -0.46, a) + kick * 1.6 + muzzle * 0.018], r = [kick * 2.4 + (rel > 0 ? -Math.sin((rel / gun().reload) * PI) * 0.7 : 0) - swap * 0.8, lerp(0.05, 0, a), (rel > 0 ? Math.sin((rel / gun().reload) * PI) * 0.5 : 0) + Math.sin(pl.bob) * 0.015 * mv];
        const m = gunMesh[gi]; m.clear(); m.put(M.mul(inv, M.make(p, r, 1)), power > 0 ? [1, 1, 1, 0.12 + 0.08 * Math.sin(t * 12)] : null); front.push(m);
        if (muzzle > 0.05) { const l = gi === 0 ? -0.36 : gi === 1 ? -0.72 : -0.94, q = M.point(M.mul(inv, M.make(p, r, 1)), [0, 0.01, l]); flash.put(q[0], q[1], q[2], 0.34 * muzzle + 0.08, 0.7, 0.92, 1.2, -1); flash.put(q[0], q[1], q[2], 0.13, 1, 1, 1, -1); }
      }
      const li = []; fires.forEach((f, i) => li.push({ p: [f[0], f[1] + 0.5, f[2]], c: [2.6 * (0.85 + 0.15 * Math.sin(t * 13 + i * 9)), 1.05, 0.3], r: 9 })); lamps.forEach((f) => li.push({ p: f, c: [1.7, 1.15, 0.55], r: 9 })); li.push({ p: [0, 3.4, 0], c: [0.8 + 0.4 * Math.sin(t * 2.6), 0.7, 0.9 + 0.4 * Math.cos(t * 2)], r: 9.5 }); li.sort((x, y) => Math.hypot(x.p[0] - E[0], x.p[2] - E[2]) - Math.hypot(y.p[0] - E[0], y.p[2] - E[2])); const lights = li.slice(0, 6); if (muzzle > 0.1) lights.push({ p: [E[0] + D[0], E[1], E[2] + D[2]], c: [2 * muzzle, 2.6 * muzzle, 3.4 * muzzle], r: 7 });
      R.render({ eye: E, view, proj, sunDir: [-0.5, 0.62, -0.62], sunColor: [0.92, 1.05, 1.6], sky: [0.34, 0.42, 0.86], ground: [0.26, 0.24, 0.46], fog: [0.09, 0.085, 0.24], fogK: 0.021, expo: 0.92, center: [E[0] * 0.55, 0, E[2] * 0.55], area: 25, items: [world].concat(Object.values(B)), parts, front, frontProj: M.persp(0.92, W / H, 0.01, 10), frontParts: flash, t });
      overlay(real, W, H, E);
    });
    function overlay(dt, W, H, E) {
      oc.clearRect(0, 0, over.w, over.h); const on = state === "play" || state === "dead" || state === "pause"; if (!on) { floats.length = 0; return; }
      // цифры урона и полоски здоровья над врагами
      oc.textAlign = "center"; oc.textBaseline = "middle"; oc.lineJoin = "round";
      for (let i = floats.length - 1; i >= 0; i--) { const f = floats[i], q = M.project(R.vp, f.p); if (f.bar !== undefined) { floats.splice(i, 1); if (q[2] > 0) { const w = clamp(220 / q[2], 16, 64), x = q[0] * W - w / 2, y = q[1] * H; oc.fillStyle = "rgba(6,8,20,.65)"; oc.fillRect(x - 1, y - 1, w + 2, 6); oc.fillStyle = f.bar > 0.5 ? "#5ee7ff" : f.bar > 0.25 ? "#ffd24d" : "#ff3d6e"; oc.fillRect(x, y, w * Math.max(0, f.bar), 4); } continue; } f.t += dt; if (f.t > 0.9) { floats.splice(i, 1); continue; } if (q[2] <= 0) continue; const u = f.t / 0.9, k = f.big ? 22 : 15; oc.font = "800 " + k * (1 + 0.6 * Math.max(0, 1 - f.t * 7)) + "px 'Exo 2', sans-serif"; oc.globalAlpha = 1 - u * u; oc.lineWidth = 4; oc.strokeStyle = "rgba(6,8,20,.75)"; oc.strokeText(f.s, q[0] * W, q[1] * H - u * 34); oc.fillStyle = f.c; oc.fillText(f.s, q[0] * W, q[1] * H - u * 34); oc.globalAlpha = 1; }
      // откуда прилетело
      hurtDir = hurtDir.filter((h) => (h.t -= dt * 0.9) > 0); hurtDir.forEach((h) => { const a = -(h.a - pl.yaw) + PI, r = Math.min(W, H) * 0.3; oc.save(); oc.translate(W / 2, H / 2); oc.rotate(a); oc.strokeStyle = "rgba(255,61,110," + h.t * 0.9 + ")"; oc.lineWidth = 9; oc.beginPath(); oc.arc(0, 0, r, -PI / 2 - 0.34, -PI / 2 + 0.34); oc.stroke(); oc.restore(); });
      // радар
      const r = g.touch ? 34 : 44, cx = 14 + r, cy = 14 + r, k = r / 24; oc.fillStyle = "rgba(6,10,26,.6)"; oc.beginPath(); oc.arc(cx, cy, r, 0, 7); oc.fill(); oc.strokeStyle = "rgba(94,231,255,.5)"; oc.lineWidth = 1.5; oc.stroke(); oc.save(); oc.beginPath(); oc.arc(cx, cy, r - 2, 0, 7); oc.clip(); oc.translate(cx, cy); oc.rotate(pl.yaw); oc.fillStyle = "rgba(160,190,255,.35)"; walls.forEach((w) => { if (w.h < 8) oc.fillRect((w.x0 - pl.x) * k, (w.z0 - pl.z) * k, (w.x1 - w.x0) * k, (w.z1 - w.z0) * k); }); foes.forEach((e) => { oc.fillStyle = e.kind === "boss" ? "#ffd24d" : "#ff3d6e"; oc.beginPath(); oc.arc((e.x - pl.x) * k, (e.z - pl.z) * k, e.kind === "boss" ? 5 : 3, 0, 7); oc.fill(); }); picks.forEach((e) => { oc.fillStyle = "#6bffb0"; oc.beginPath(); oc.arc((e.x - pl.x) * k, (e.z - pl.z) * k, 2.6, 0, 7); oc.fill(); }); oc.restore(); oc.fillStyle = "#5ee7ff"; oc.beginPath(); oc.moveTo(cx, cy - 6); oc.lineTo(cx + 4.4, cy + 5); oc.lineTo(cx, cy + 2.4); oc.lineTo(cx - 4.4, cy + 5); oc.fill(); void E;
      // тексты меняем, только когда они изменились
      hpShow += (pl.hp - hpShow) * Math.min(1, dt * 10); hpEl.querySelector("b").textContent = Math.max(0, Math.ceil(pl.hp)); hpEl.querySelector("u").style.width = Math.max(0, hpShow) + "%"; hpEl.classList.toggle("low", pl.hp < 35);
      const a = pauseT > 0 ? "Передышка" : "Волна " + wave, b = pauseT > 0 ? "" : "врагов: " + (foes.length + toSpawn.length); if (oTop !== a + b) { oTop = a + b; topEl.innerHTML = "<b>" + a + "</b><span>" + b + "</span>"; }
      const s = num(score) + "|" + streak; if (oScore !== s) { oScore = s; const m = Math.min(5, 1 + Math.floor(streak / 3) * 0.5); scoreEl.innerHTML = "<b>" + num(score) + "</b><small>" + (streak > 1 ? "серия " + streak + (m > 1 ? " · ×" + m : "") : "") + "</small>"; }
      const q = gi + "|" + am[gi] + "|" + (rel > 0) + "|" + owned; if (oAm !== q) { oAm = q; amEl.innerHTML = "<small>" + gun().name + "</small><b>" + (rel > 0 ? "···" : am[gi]) + "<i>/" + gun().mag + "</i></b><div>" + GUNS.map((w, i) => (i < owned ? '<u class="' + (i === gi ? "on" : "") + '">' + (i + 1) + "</u>" : "")).join("") + "</div>"; bGun.textContent = String(gi + 1); bAim.hidden = !gun().zoom; bGun.hidden = owned < 2; }
      const gap = 6 + (heat * 13 + Math.min(1, Math.hypot(pl.vx, pl.vz) / 6) * 6 + (pl.ground ? 0 : 9)) * (1 - aim * 0.6) + gun().spread * 260; cross.style.setProperty("--g", gap.toFixed(1) + "px"); const sc = !!gun().zoom && aim > 0.75; scopeEl.classList.toggle("on", sc); cross.style.opacity = sc || state !== "play" ? 0 : 1; hurtEl.style.opacity = clamp((100 - pl.hp) / 100 - 0.25, 0, 0.8) + (pl.last < 0.25 ? 0.35 : 0);
      if (boss) bossEl.querySelector("u").style.width = Math.max(0, (boss.hp / boss.max) * 100) + "%";
    }
    g.stop = () => { if (document.pointerLockElement) document.exitPointerLock(); R.free(); };
    g.debug = { pl, foes, GUNS, start, menu, pause, finish, spawn, take, shoot, reload, nextWave, keys, picks, puffs, get s() { return { state, wave, score, kills, shots, hits, heads, gi, hp: pl.hp, foes: foes.length, left: toSpawn.length }; }, set(o) { if (o.wave !== undefined) wave = o.wave; if (o.owned) owned = o.owned; if (o.aim !== undefined) aimOn = o.aim; if (o.fire !== undefined) { fire = o.fire; shotLock = false; } if (o.pauseT !== undefined) pauseT = o.pauseT; }, aimAt(e, part) { const b = body(e)[part === undefined ? 1 : part], o = eye(), x = b[0] - o[0], y = b[1] - o[1], z = b[2] - o[2]; pl.yaw = Math.atan2(-x, -z); pl.pitch = Math.atan2(y, Math.hypot(x, z)); } };
    menu();
  }
});

// Небо: сумерки, звёзды, луна и северное сияние
var SKY = `void main(){vec4 a=iVP*vec4(q,1.,1.);vec3 d=normalize(a.xyz/a.w-eye);float h=d.y;
vec3 c=mix(vec3(.42,.17,.40),vec3(.085,.085,.27),smoothstep(-.06,.2,h));c=mix(c,vec3(.02,.03,.12),smoothstep(.12,.75,h));
vec3 s=floor(d*170.);float r=fract(sin(dot(s,vec3(12.9898,78.233,37.719)))*43758.5453);
c+=vec3(.9,.95,1.)*smoothstep(.9965,1.,r)*(.55+.45*sin(T*2.+r*900.))*smoothstep(.04,.3,h);
vec3 m=normalize(vec3(-.5,.5,-.62));float md=dot(d,m);c+=vec3(.75,.8,1.)*pow(max(md,0.),46.)*.34;
float disc=smoothstep(.99715,.9974,md);float cr=.9+.1*sin(d.x*90.)*sin(d.y*80.+d.z*50.);c=mix(c,vec3(1.,.97,.88)*cr,disc);
if(h>.02){vec2 p=d.xz/(h+.22);float w=sin(p.x*1.5+sin(p.y*1.2+T*.13)*1.8+T*.08)+.5*sin(p.x*3.7-p.y*1.1+T*.17);
float b=exp(-abs(w-.15)*2.4)*smoothstep(.03,.24,h)*smoothstep(.95,.3,h)*(.72+.28*sin(p.x*11.+T*.9+p.y*3.));
c+=mix(vec3(.05,.85,.72),vec3(1.,.18,.6),smoothstep(.2,.7,h))*b*.5;}
o=vec4(c,1.);}`;
