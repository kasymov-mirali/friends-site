// ============================================================
// Ира: «Кухня мамми» — готовь на скорость, как в Cooking King.
// Друзья приходят голодные, над каждым заказ. Блины жарятся, пельмени варятся,
// какао наливается само. Нажал на готовое блюдо — оно летит тому, кто его ждёт.
// Иногда к тарелке тянется лапа: нажми на неё, и прилетит тапок.
//
// Настроить: SHIFT — смены, PRICE — цены, SHOP — улучшения, WHO — кто приходит и что говорит.
// ============================================================
Games.add("ira-kitchen", function (g) {
  "use strict";
  const { snd, el, rand, irand, pick, clamp, shuffle, num, esc } = g, stage = g.stage;

  // ---------- Меню ----------
  const PRICE = { blin: 10, berry: 4, milk: 6, caviar: 14, pelm: 16, cream: 5, dill: 4, cocoa: 8, mand: 5 };
  const TITLE = { blin: "Блины", berry: "Ягоды", milk: "Сгущёнка", caviar: "Икра", pelm: "Пельмени", cream: "Сметана", dill: "Зелень", cocoa: "Какао", mand: "Мандарины" };
  const COOK = { blin: 4.2, pelm: 6, cocoa: 5 }, HOLD = { blin: 7, pelm: 9 }; // сколько готовится и сколько терпит до подгорания
  const TOPS = { blin: ["berry", "milk", "caviar"], pelm: ["cream", "dill"] };
  // n — гостей, every — как часто приходят, max — блюд в заказе, pat — терпение, add — что нового
  const SHIFT = [
    { name: "Первые блины", n: 7, every: 6, max: 1, pat: 38, add: ["blin", "berry"] },
    { name: "Сладкая жизнь", n: 9, every: 5.4, max: 2, pat: 36, add: ["milk"] },
    { name: "Какао всем", n: 10, every: 5, max: 2, pat: 35, add: ["cocoa"] },
    { name: "Кто взял мандарин?", n: 11, every: 4.8, max: 2, pat: 34, add: ["mand"] },
    { name: "Дорого-богато", n: 12, every: 4.6, max: 2, pat: 34, add: ["caviar"] },
    { name: "Пельменный день", n: 12, every: 4.6, max: 2, pat: 34, add: ["pelm"] },
    { name: "Со сметанкой", n: 13, every: 4.3, max: 3, pat: 35, add: ["cream"] },
    { name: "Корпоратив", n: 14, every: 4, max: 3, pat: 34, add: ["dill"] },
    { name: "Все голодные", n: 17, every: 3.1, max: 3, pat: 33, add: [] },
    { name: "Гости без звонка", n: 19, every: 2.7, max: 3, pat: 32, add: [] },
    { name: "30 декабря", n: 22, every: 2.3, max: 3, pat: 31, add: [] },
    { name: "До курантов!", n: 26, every: 1.9, max: 3, pat: 30, add: [] }
  ];
  const SHOP = [
    { id: "pan", icon: "🍳", name: "Сковорода", about: "Ещё одна на плите", cost: [90, 220] },
    { id: "plate", icon: "🍽️", name: "Тарелка", about: "Больше места под блины", cost: [80, 200] },
    { id: "pot", icon: "🍲", name: "Кастрюля", about: "Вторая порция пельменей", cost: [220], need: "pelm" },
    { id: "bowl", icon: "🥣", name: "Миска", about: "Вторая под пельмени", cost: [160], need: "pelm" },
    { id: "cup", icon: "☕", name: "Кружка", about: "Какао про запас", cost: [100, 240], need: "cocoa" },
    { id: "fire", icon: "🔥", name: "Мощная плита", about: "Всё готовится быстрее", cost: [150, 320, 560] },
    { id: "care", icon: "⏲️", name: "Таймер мамми", about: "Дольше не подгорает", cost: [120, 280] },
    { id: "cozy", icon: "🎄", name: "Гирлянда", about: "Гости терпеливее", cost: [180, 380] }
  ];

  // ---------- Кто приходит ----------
  const BOW = '<g transform="translate(140 34) rotate(18)" stroke="#17151c" stroke-width="2.4"><path d="M0 0C-8-22-36-22-34 0C-36 22-8 22 0 0ZM0 0C8-22 36-22 34 0C36 22 8 22 0 0Z" fill="#ff5fa2"/><circle r="7" fill="#ffd0e4"/></g>';
  const SCARF = '<path d="M48 154q52 26 104 0l3 13q-55 27-110 0Z" fill="#e07a1f" stroke="#17151c" stroke-width="2.4"/><path d="M128 166l8 28 16-5-10-28Z" fill="#c9621a" stroke="#17151c" stroke-width="2.4"/>';
  const WHO = {
    vadim: { name: "Вадим", look: { hat: "clown", nose: "#d11a1a", noseR: 12 }, hi: "Клоун голодный — не смешно!", ok: "Снято! Дубль не нужен.", no: "Вырежу эту сцену…" },
    zukha: { name: "Зуха", look: { hat: "crown", fur: "#d6f7e6" }, hi: "Ставлю всё на блины!", ok: "Джекпот! Додеп едой!", no: "Проиграл обед…" },
    lili: { name: "Лили", look: { fur: "#ffe6c9", extra: SCARF }, hi: "Пахнет уютом…", ok: "Нарисую и съем!", no: "Натюрморт не удался" },
    slava: { name: "Слава", look: { hat: "phones", hatColor: "#ff3d6e" }, hi: "Перекус между катками!", ok: "GG, вкусно!", no: "Ушёл в офлайн" },
    anton: { name: "Антон", look: { hat: "cap", hatColor: "#2fd673", mood: "cool" }, hi: "Деплою, пока жарится", ok: "Ноль багов в блине", no: "Таймаут запроса" },
    katya: { name: "Катя", look: { fur: "#ffe0ef", extra: BOW }, hi: "Только помаду не смазать", ok: "Красиво и вкусно!", no: "Ушла на укладку" },
    katyusha: { name: "Катюша", look: { hat: "santa" }, hi: "Не спеши, я подожду", ok: "Обнимаю повара!", no: "Ничего, я не голодная…" },
    lena: { name: "Лена", look: { hat: "cap", hatColor: "#ff3e8a", fur: "#fff4b8" }, hi: "Six seven блинов!", ok: "Ору, как вкусно 😭", no: "Это уже не мем" },
    lyokha: { name: "Лёха", look: { hat: "phones", hatColor: "#3b82f6", fur: "#e2edff" }, hi: "Тикет: хочу есть", ok: "Тикет закрыт!", no: "Эскалирую голод" },
    vadik: { name: "Вадик", look: { hat: "cap", hatColor: "#f5c542", fur: "#ecd7c1" }, hi: "Йоу, студенту скидка?", ok: "Флоу и пельмени, йоу", no: "Пойду на пары голодный" },
    lera: { name: "Лера", look: { hat: "phones", hatColor: "#ff5fc4", fur: "#efe0ff" }, hi: "Чат просит обзор!", ok: "Чат в сердечках!", no: "Стрим без ужина…" },
    mirali: { name: "Мирали", look: { hat: "crown", mood: "cool" }, hi: "Готово? Заливай!", ok: "Огонь, в прод!", no: "Исправь и запушь" }
  };
  const MOM = {
    start: ["Руки помыли? Тогда за стол.", "Очередь по одному, хвосты не топтать!", "Мамми на кухне. Всем тихо."],
    burn: ["Сгорело. Отвлеклась на маникюр.", "Это не блин, это уголь.", "Дымом пахнет… ой."],
    fast: ["Вот это скорость!", "И ноготь цел!", "Мамми в ударе!"], lost: ["Ушёл голодный! На моей-то кухне!", "Вернись, я всё прощу!"],
    slap: ["Тапок летит точно!", "Руки! До ужина нельзя!", "Мамми всё видит."], stole: ["Утащил! Ну я тебе…", "Кто это сделал?!"], full: ["Тарелки заняты!", "Сначала отдай готовое"], nobody: ["Такого пока не просили", "Нажми дважды, чтобы убрать"]
  };

  // ============================================================
  // Картинки: рисуются кодом, поле 100 × 100
  // ============================================================
  const uri = (body, w, h) => "data:image/svg+xml;charset=utf-8," + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="' + (w || 100) * 3 + '" height="' + (h || 100) * 3 + '" viewBox="0 0 ' + (w || 100) + " " + (h || 100) + '">' + DEFS + body + "</svg>");
  const lin = (id, a, v) => '<linearGradient id="' + id + '" x1="0" y1="0" x2="' + (v ? 0 : 1) + '" y2="' + (v ? 1 : 0) + '">' + a.map((c, i) => '<stop offset="' + i / (a.length - 1) + '" stop-color="' + c + '"/>').join("") + "</linearGradient>";
  const rad = (id, a, x, y) => '<radialGradient id="' + id + '" cx="' + (x || 0.4) + '" cy="' + (y || 0.32) + '" r=".75">' + a.map((c, i) => '<stop offset="' + i / (a.length - 1) + '" stop-color="' + c + '"/>').join("") + "</radialGradient>";
  const DEFS = "<defs>" + lin("steel", ["#8e99ab", "#f6f9fd", "#a9b4c5", "#6b7688"]) + lin("iron", ["#4d5563", "#262b35"], 1) + rad("blin", ["#ffdf97", "#eeb155", "#c97d28"]) + rad("raw", ["#fffbe2", "#fbe7a8", "#ecc877"]) + rad("coal", ["#5a4238", "#2c1d18", "#140c0a"]) + lin("dish", ["#ffffff", "#e4e7f1"], 1) + rad("dough", ["#fffdf4", "#f7e9cd", "#d9bc8c"]) + rad("red", ["#ff8d86", "#e02a3c", "#8e0c24"]) + rad("blue", ["#93a6ff", "#4a53bd", "#262a72"]) + rad("roe", ["#ffd18a", "#ff7a1f", "#c93c05"]) + rad("mand", ["#ffd27a", "#ff9320", "#d95f08"]) + lin("mug", ["#ff6d7e", "#d1193f", "#8d0c2a"]) + lin("bowlb", ["#ffffff", "#cfe0f5", "#93b2d8"]) + lin("gold", ["#fff0b4", "#eebb48", "#b97d18"], 1) + lin("wood", ["#d99a5b", "#a9672f"], 1) + rad("fur", ["#ffffff", "#f3eef7", "#cfc4da"]) + lin("slip", ["#ff86b0", "#d1193f"], 1) + "</defs>";
  const E = (x, y, a, b, f, m) => '<ellipse cx="' + x + '" cy="' + y + '" rx="' + a + '" ry="' + b + '" fill="' + f + '" ' + (m || "") + "/>", P = (d, f, m) => '<path d="' + d + '" fill="' + (f || "none") + '" ' + (m || "") + "/>", G = (t, b) => '<g transform="' + t + '">' + b + "</g>";
  const shade = (x, y, a, b, o) => E(x, y, a, b, "#1a0508", 'opacity="' + (o || 0.28) + '"');
  const berries = (list) => list.map((q) => { const [x, y, r, b] = q; return E(x, y, r, r, b ? "url(#blue)" : "url(#red)") + E(x - r * 0.3, y - r * 0.35, r * 0.24, r * 0.18, "#fff", 'opacity=".75"') + (b ? P("M" + (x - 2) + " " + (y - r * 0.5) + "l2 2 2-2", "none", 'stroke="#1a1d55" stroke-width="1"') : ""); }).join("");
  const spots = (k) => [[-17, -3, 5, 2], [9, -6, 6, 2.2], [15, 4, 5, 2], [-5, 6, 7, 2.4], [-24, 5, 3, 1.4], [2, -1, 3, 1.3]].map((q) => E(50 + q[0], 52 + q[1], q[2], q[3], "#a9581a", 'opacity="' + k + '"')).join("");
  const mint = (x, y, s) => G("translate(" + x + " " + y + ") scale(" + (s || 1) + ")", P("M0 0C-10-3-14-12-8-16C-1-14 2-7 0 0ZM0 0C2-9 9-14 15-11C15-3 8 1 0 0Z", "#46b45a", 'stroke="#22733a" stroke-width="1"'));
  const ART = {
    pan: (s) => shade(48, 66, 42, 15) + P("M80 46L103 35Q109 35 107 43L84 58Z", "url(#iron)") + E(47, 56, 41, 21, "#1b1f27") + E(47, 53, 41, 20.5, "url(#iron)") + E(47, 54, 35, 16.5, "#14171d") + E(37, 47, 16, 3.4, "#fff", 'opacity=".1"') + (s ? G("translate(-3 1)", E(50, 54, 30, 13.5, "#6b3a10", 'opacity=".6"') + E(50, 52, 30, 13.5, "url(#" + { raw: "raw", mid: "raw", ok: "blin", burnt: "coal" }[s] + ")") + (s === "ok" ? spots(0.55) : s === "mid" ? spots(0.2) : "")) : ""),
    plate: () => shade(50, 68, 42, 14) + E(50, 60, 43, 20, "#c4c9d8") + E(50, 57, 43, 20, "url(#dish)") + E(50, 57, 31, 13.5, "#dfe3ee") + E(50, 58, 30, 12.5, "#f9fafd") + P("M12 57a38 17 0 0 1 76 0", "none", 'stroke="#d1193f" stroke-width="1.4" opacity=".6"'),
    blin: (t) => [0, 1, 2].map((i) => E(50, 57 - i * 5, 30 - i, 12.6, "#a8611c") + E(50, 55 - i * 5, 30 - i, 12.2, "url(#blin)")).join("") + G("translate(0 -7)", spots(0.45)) + (t.includes("berry") ? P("M30 42C38 34 62 33 70 43C73 50 66 53 60 51C55 60 50 52 46 52C38 56 28 51 30 42Z", "#c01736", 'opacity=".9"') + berries([[39, 40, 6.5], [51, 37, 7, 1], [62, 41, 6.5], [46, 45, 5.5, 1], [56, 46, 6]]) + mint(52, 33, 0.8) : "") + (t.includes("milk") ? P("M27 43C36 33 64 32 73 43C76 50 70 52 67 50C65 60 59 61 58 52C53 55 48 53 45 51C43 63 36 62 36 51C29 52 25 49 27 43Z", "#fff3d6", 'stroke="#e9cf98" stroke-width="1"') + P("M35 42Q50 34 65 41", "none", 'stroke="#fff" stroke-width="2.6" stroke-linecap="round"') : "") + (t.includes("caviar") ? E(50, 43, 17, 7.5, "#fffdf6") + [[38, 41], [45, 38], [53, 37.5], [61, 40], [42, 44], [50, 42], [58, 44], [47, 46.5], [54, 47]].map((q) => E(q[0], q[1], 4.6, 4.4, "url(#roe)") + E(q[0] - 1.4, q[1] - 1.5, 1.2, 0.9, "#fff", 'opacity=".85"')).join("") + mint(62, 38, 0.7) : ""),
    bowl: () => shade(50, 80, 32, 8) + P("M12 46Q14 80 40 82H60Q86 80 88 46Z", "url(#bowlb)") + P("M17 60Q50 74 83 60", "none", 'stroke="#d1193f" stroke-width="3" opacity=".75"') + E(50, 46, 38, 13, "#eef4fc") + E(50, 47, 33, 10, "#c9d6e8"),
    pelm: (t) => E(50, 47, 32, 9.6, "#f0d9a0") + [[31, 45], [45, 41], [60, 42], [71, 47], [39, 51], [54, 50], [66, 53]].map((q, i) => G("translate(" + q[0] + " " + q[1] + ") rotate(" + [-14, 8, -6, 16, 10, -10, 4][i] + ")", E(0, 2, 10, 6.4, "#b98f55", 'opacity=".5"') + P("M-10 1C-10-8 10-8 10 1C8 6-8 6-10 1Z", "url(#dough)", 'stroke="#c9a468" stroke-width=".9"') + P("M-8 1.5q2 2.6 4 .8q2 2.6 4 .6q2 2.4 4 .3q2 1.8 4-1", "none", 'stroke="#c9a468" stroke-width="1"'))).join("") + (t.includes("cream") ? P("M36 40C38 30 62 28 65 40C70 47 58 50 50 48C42 51 32 47 36 40Z", "#fff", 'stroke="#dfe3f0" stroke-width="1"') + P("M44 38q6-6 13-2", "none", 'stroke="#e4e8f4" stroke-width="2" stroke-linecap="round"') : "") + (t.includes("dill") ? [[34, 42], [46, 36], [57, 40], [67, 45], [50, 47], [41, 50], [61, 51]].map((q, i) => P("M" + q[0] + " " + q[1] + "l" + (i % 2 ? 5 : -5) + "-4m-2 4l4 1", "none", 'stroke="#2f9e44" stroke-width="2.2" stroke-linecap="round"')).join("") : ""),
    pot: (s) => shade(50, 86, 38, 8) + P("M8 44h12v9H10q-4-4-2-9ZM92 44H80v9h10q4-4 2-9Z", "#59626f") + P("M16 40V72Q17 86 34 87H66Q83 86 84 72V40Z", "url(#steel)") + E(50, 40, 34, 12, "#6b7688") + E(50, 41, 30, 9.6, s ? "#cfe6ee" : "#aebccb") + (s ? (s === "burnt" ? E(50, 41, 28, 8.6, "#7d7568") : "") + [[36, 41], [50, 38], [63, 41], [43, 45], [57, 45]].map((q, i) => G("translate(" + q[0] + " " + (q[1] - (s === "ok" ? 2.4 : 0)) + ") scale(.72) rotate(" + (i * 9 - 18) + ")", P("M-10 1C-10-8 10-8 10 1C8 6-8 6-10 1Z", s === "burnt" ? "#6d5a4a" : "url(#dough)", 'stroke="#a98852" stroke-width="1"'))).join("") : E(42, 39, 12, 2.4, "#fff", 'opacity=".4"')),
    batter: () => shade(48, 84, 34, 8) + P("M12 46Q14 84 38 86H60Q84 84 86 46Z", "url(#steel)") + E(49, 46, 37, 13, "#8a94a5") + E(49, 47, 33, 10.4, "url(#raw)") + P("M34 48q14-8 28-1", "none", 'stroke="#fff8d8" stroke-width="3" stroke-linecap="round"') + P("M58 46L82 12", "none", 'stroke="url(#wood)" stroke-width="6" stroke-linecap="round"') + E(57, 47, 9, 4, "#e7c46f"),
    bag: () => shade(50, 90, 32, 6) + P("M20 22Q50 12 80 22L85 84Q50 94 15 84Z", "url(#mug)") + P("M20 22Q50 12 80 22L79 32Q50 24 21 32Z", "#fff", 'opacity=".85"') + E(50, 59, 25, 20, "#fff4e2") + G("translate(50 60) scale(1.15)", G("translate(-9 -3) rotate(-12)", P("M-10 1C-10-8 10-8 10 1C8 6-8 6-10 1Z", "url(#dough)", 'stroke="#b98f55" stroke-width="1"')) + G("translate(9 0) rotate(10)", P("M-10 1C-10-8 10-8 10 1C8 6-8 6-10 1Z", "url(#dough)", 'stroke="#b98f55" stroke-width="1"')) + G("translate(-1 9)", P("M-10 1C-10-8 10-8 10 1C8 6-8 6-10 1Z", "url(#dough)", 'stroke="#b98f55" stroke-width="1"'))),
    berry: () => shade(50, 82, 32, 8) + P("M16 52Q18 82 40 84H60Q82 82 84 52Z", "url(#dish)") + E(50, 52, 34, 11, "#dfe3ee") + berries([[30, 48, 9], [45, 43, 10, 1], [61, 45, 9.5], [72, 51, 8, 1], [38, 54, 8.5, 1], [53, 55, 9.5], [66, 57, 7]]) + mint(50, 36, 1.1),
    milk: () => shade(50, 88, 28, 7) + P("M24 26V80Q50 92 76 80V26Z", "#2f7fe0") + P("M24 26V80Q50 92 76 80V26Z", "url(#steel)", 'opacity=".25"') + P("M24 40Q50 50 76 40V66Q50 77 24 66Z", "#fff") + E(50, 58, 11, 9, "#2f7fe0") + E(47, 55, 4, 5, "#fff") + E(50, 26, 26, 8, "url(#steel)") + E(50, 26, 21, 6, "#fff3d6") + P("M58 28C62 40 56 46 62 54", "none", 'stroke="#fff3d6" stroke-width="6" stroke-linecap="round"'),
    caviar: () => shade(50, 84, 32, 7) + P("M18 50V72Q50 88 82 72V50Z", "url(#gold)") + E(50, 50, 32, 12, "#fff0b4") + E(50, 50, 28, 9.4, "#b93b06") + [[30, 49], [39, 45], [50, 43.5], [61, 45], [70, 49], [35, 53], [45, 50], [56, 50], [65, 54], [50, 56], [40, 57]].map((q) => E(q[0], q[1], 6.2, 5.6, "url(#roe)") + E(q[0] - 2, q[1] - 2, 1.6, 1.2, "#fff", 'opacity=".85"')).join(""),
    cream: () => shade(50, 86, 28, 7) + P("M24 40V78Q50 90 76 78V40Z", "url(#bowlb)") + P("M24 54Q50 64 76 54V70Q50 80 24 70Z", "#4a90e2") + E(50, 40, 26, 9, "#fff") + P("M32 38C34 24 48 30 50 18C58 28 68 26 68 38C62 46 38 46 32 38Z", "#fff", 'stroke="#d5deee" stroke-width="1.4"') + P("M43 34q8-2 10-8", "none", 'stroke="#e1e8f4" stroke-width="2.4" stroke-linecap="round"'),
    dill: () => shade(50, 86, 26, 7) + [-32, -18, -5, 9, 23, 36].map((a, i) => G("translate(50 80) rotate(" + a + ")", P("M0 0V-52", "none", 'stroke="#2f8f43" stroke-width="3.4" stroke-linecap="round"') + [18, 27, 36, 45, 53].map((y) => P("M0 -" + y + "l-9-8M0 -" + y + "l9-8", "none", 'stroke="' + (i % 2 ? "#4cc265" : "#37a850") + '" stroke-width="3" stroke-linecap="round"')).join(""))).join("") + P("M37 66q13 7 26 0l-1 9q-12 6-24 0Z", "#d1193f"),
    cocoa: () => shade(48, 84, 27, 7) + P("M70 42Q92 42 90 58Q88 73 68 71", "none", 'stroke="#b8163a" stroke-width="7.5"') + P("M20 34L24 76Q46 88 68 76L73 34Z", "url(#mug)") + P("M27 54l5-5 5 5 5-5 5 5 5-5 5 5 5-5 4 4", "none", 'stroke="#fff" stroke-width="2.8" stroke-linejoin="round" opacity=".9"') + E(46.5, 34, 26.5, 9, "#fff2f0") + E(46.5, 35, 23, 7, "#6b3a22") + [[36, 32, -8], [49, 29, 10], [59, 34, -4], [44, 36, 6]].map((q) => G("translate(" + q[0] + " " + q[1] + ") rotate(" + q[2] + ")", '<rect x="-6" y="-5" width="12" height="9" rx="3.4" fill="#fff" stroke="#e8d5d8" stroke-width=".8"/>')).join(""),
    cup: () => shade(48, 84, 27, 7) + P("M70 42Q92 42 90 58Q88 73 68 71", "none", 'stroke="#b8163a" stroke-width="7.5"') + P("M20 34L24 76Q46 88 68 76L73 34Z", "url(#mug)") + E(46.5, 34, 26.5, 9, "#fff2f0") + E(46.5, 35, 23, 7, "#7d0f29"),
    mand: () => shade(50, 78, 28, 7) + E(50, 52, 31, 27, "url(#mand)") + E(39, 42, 8, 5, "#fff", 'opacity=".5" transform="rotate(-24 39 42)"') + P("M50 28L52 20", "none", 'stroke="#5a7a2a" stroke-width="3.4" stroke-linecap="round"') + P("M52 25C60 12 76 14 80 20C72 30 60 32 52 25Z", "#4cae4a", 'stroke="#2a7a34" stroke-width="1.2"'),
    mands: () => shade(50, 88, 42, 7) + [[30, 40, 0.5], [54, 32, 0.52], [72, 44, 0.5], [40, 54, 0.52], [60, 56, 0.52]].map((q) => G("translate(" + (q[0] - 50 * q[2]) + " " + (q[1] - 50 * q[2]) + ") scale(" + q[2] + ")", E(50, 52, 31, 28, "url(#mand)") + E(39, 42, 8, 5, "#fff", 'opacity=".5"') + P("M52 25C60 12 76 14 80 20C72 30 60 32 52 25Z", "#4cae4a"))).join("") + P("M8 56H92L84 86H16Z", "url(#wood)") + P("M11 66H89M14 76H86M30 57L34 85M50 57V85M70 57L66 85", "none", 'stroke="#7d4517" stroke-width="2" opacity=".6"'),
    paw: () => P("M100 34H46C20 32 8 42 8 52C8 64 22 72 46 70H100Z", "url(#fur)", 'stroke="#2a2030" stroke-width="2.6"') + P("M20 40l-9 3M16 52H6M20 63l-8-2", "none", 'stroke="#2a2030" stroke-width="2.6" stroke-linecap="round"') + E(28, 53, 8, 7, "#ffb3c4") + E(17, 45, 3.4, 3, "#ffb3c4") + E(15, 54, 3.4, 3, "#ffb3c4") + E(19, 62, 3.4, 3, "#ffb3c4"),
    slipper: () => P("M22 86C10 78 14 60 24 48C32 38 34 24 42 14C54 2 78 6 82 24C86 44 70 54 62 66C54 80 38 96 22 86Z", "#8d0c2a") + P("M20 82C10 74 14 58 24 46C32 36 34 22 42 12C54 0 78 4 82 22C86 42 70 52 62 64C54 78 36 92 20 82Z", "#ffd9c7") + P("M33 34C36 22 40 14 46 9C60 0 80 6 82 22C84 38 74 47 66 58C58 44 46 36 33 34Z", "url(#slip)") + E(60, 28, 9, 8, "#fff", 'stroke="#f0d5df" stroke-width="1"')
  };
  const dishBody = (k) => { const [a, ...t] = k.split("+"); return a === "blin" ? ART.plate() + ART.blin(t) : a === "pelm" ? ART.bowl() + ART.pelm(t) : ART[a](); };
  const cache = {}, img = (name, arg) => { const k = name + ":" + (arg || ""); return cache[k] || (cache[k] = uri(name === "dish" ? dishBody(arg) : ART[name](arg), name === "pan" ? 108 : 100)); };
  const room = () => { // стена кухни
    let s = '<rect width="1600" height="320" fill="url(#wall)"/>'; for (let i = 0; i < 40; i++) s += '<rect x="' + i * 40 + '" width="18" height="230" fill="#fff" opacity=".035"/>';
    const win = (x) => G("translate(" + x + " 40)", '<rect x="-10" y="-10" width="190" height="170" rx="8" fill="#f7ead9"/><rect width="170" height="150" fill="url(#night)"/>' + E(128, 34, 17, 17, "#fff4cf") + P("M0 118Q40 92 86 112T170 104V150H0Z", "#dbe7fb") + P("M30 118l14-34 14 34Zm3-18l11-28 11 28ZM112 114l12-30 12 30Zm3-16l9-24 9 24Z", "#1f5a50") + Array.from({ length: 34 }, (_, i) => E((i * 53) % 168, (i * 37) % 140, 1.7, 1.7, "#fff", 'opacity=".85"')).join("") + '<path d="M85 0V150M0 72H170" stroke="#f7ead9" stroke-width="7"/><rect x="-18" y="156" width="206" height="12" rx="4" fill="#fff6ea"/>' + P("M-12 -14H182V6Q160 26 138 6Q112 30 85 6Q58 30 32 6Q10 26-12 6Z", "#d1193f") + P("M-12 -4H182", "none", 'stroke="#ffd98a" stroke-width="3"'));
    const shelf = (x) => G("translate(" + x + " 128)", '<rect x="0" y="40" width="200" height="10" rx="3" fill="url(#wood)"/>' + [["#d1193f", 16], ["#ffb84d", 54], ["#5fb878", 92]].map((q) => '<rect x="' + q[1] + '" y="6" width="28" height="34" rx="6" fill="' + q[0] + '"/><rect x="' + (q[1] - 1) + '" y="0" width="30" height="9" rx="3" fill="#fff1df"/><rect x="' + (q[1] + 5) + '" y="17" width="18" height="12" rx="2" fill="#fff" opacity=".8"/>').join("") + G("translate(134 -32) scale(.72)", ART.mug2()));
    s += win(90) + shelf(330) + win(620) + shelf(860) + win(1150) + shelf(1385) + '<rect y="230" width="1600" height="90" fill="#6b1530"/>'; for (let i = 0; i < 27; i++) s += '<rect x="' + (i * 60 + 6) + '" y="240" width="48" height="80" rx="4" fill="#7f1d3b"/>'; s += '<rect y="226" width="1600" height="8" fill="#f0c9a4"/>';
    return "data:image/svg+xml;charset=utf-8," + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="1600" height="320" viewBox="0 0 1600 320">' + DEFS.replace("</defs>", lin("wall", ["#8c2445", "#b23a58"], 1) + lin("night", ["#10184a", "#3b3f92"], 1) + "</defs>") + s + "</svg>");
  };
  ART.mug2 = () => ART.cocoa();

  // ============================================================
  // Разметка. Поле считается в своих единицах и растягивается под экран
  // ============================================================
  const root = el("div", "kc"), wall = el("div", "kc-wall", null, root), lamps = el("div", "kc-lamps", "<i></i>".repeat(26), root), hall = el("div", "kc-hall", null, root), table = el("div", "kc-table", null, root), fly = el("div", "kc-fly", null, root); wall.style.backgroundImage = 'url("' + room() + '")'; void lamps;
  const hud = el("div", "kc-hud", '<div class="kc-coins"><i></i><b>0</b><small></small></div><div class="kc-bar"><i></i><em></em><em></em><em></em></div><div class="kc-left"></div>', root), hC = hud.querySelector("b"), hG = hud.querySelector("small"), hB = hud.querySelector(".kc-bar i"), hS = [...hud.querySelectorAll("em")], hL = hud.querySelector(".kc-left");
  const mom = el("div", "kc-mom", '<span>' + g.chih({ hat: "cook", fur: "#ffe9ef", seed: 9, feet: false, extra: '<path d="M64 92l-9-6M70 88l-6-9M136 92l9-6M130 88l6-9" stroke="#17151c" stroke-width="3" stroke-linecap="round"/>' }) + "</span><p></p>", root), momP = mom.querySelector("p"); let momT = 0;
  const save = Object.assign({ level: 0, coins: 0, stars: [], up: {}, seen: {} }, g.load("save", {})); const keep = () => g.save("save", save), up = (k) => save.up[k] || 0;
  let K = 1, VW = 1060, VH = 560, tall = false, S = null; const cells = {};

  const say = (k, text) => { if (momT > 1.6 && !text) return; momP.textContent = text || pick(MOM[k]); mom.classList.add("on"); momT = 2.6; };
  function cell(id, cls, fn) { const b = el("button", "kc-c " + cls, null, table), im = el("img", "", null, b); im.alt = ""; im.draggable = false; b.im = im; b.id2 = id; const ring = el("i", "kc-ring", null, b); b.ring = ring; g.on(b, "pointerdown", (e) => { if (e.button > 0) return; e.preventDefault(); fn(b); }); g.on(b, "keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); e.stopPropagation(); if (!e.repeat) fn(b); } }); cells[id] = b; return b; }
  const show = (b, name, arg) => { const k = name ? name + ":" + (arg || "") : ""; if (b.now === k) return; b.now = k; if (name) { b.im.src = img(name, arg); b.im.hidden = false; } else b.im.hidden = true; };
  const nope = (b) => { b.classList.remove("no"); void b.offsetWidth; b.classList.add("no"); snd.tone({ f: 190, f2: 140, t: 0.12, v: 0.12, type: "square", lp: 700 }); };
  const jump = (b) => { b.classList.remove("jump"); void b.offsetWidth; b.classList.add("jump"); };

  const batter = cell("batter", "tool", () => put("blin")), bag = cell("bag", "tool", () => put("pelm")); show(batter, "batter"); show(bag, "bag");
  const pans = [0, 1, 2, 3].map((i) => cell("pan" + i, "pan", () => take(pans[i]))), pots = [0, 1].map((i) => cell("pot" + i, "pot", () => take(pots[i]))), plates = [0, 1, 2, 3].map((i) => cell("plate" + i, "plate", () => serveFrom(plates[i]))), bowls = [0, 1].map((i) => cell("bowl" + i, "bowl", () => serveFrom(bowls[i])));
  const tops = {}; ["berry", "milk", "caviar", "cream", "dill"].forEach((k) => { tops[k] = cell(k, "tool top", () => addTop(k)); show(tops[k], k); });
  const mach = el("div", "kc-mach", '<div class="kc-mt"><b>КАКАО</b><i></i></div>', table), cups = [0, 1, 2].map((i) => cell("cup" + i, "cup", () => serveFrom(cups[i]))), mand = cell("mand", "tool", () => serveFrom(mand)); show(mand, "mands"); const mandN = el("small", "kc-n", "", mand);
  const ALL = [...pans, ...pots, ...plates, ...bowls, ...cups];
  const names = { batter: "Тесто", bag: "Пельмени", berry: "Ягоды", milk: "Сгущёнка", caviar: "Икра", cream: "Сметана", dill: "Зелень", mand: "Мандарины" }; Object.keys(names).forEach((k) => { el("span", "kc-t", names[k], cells[k]); }); ALL.forEach((b) => b.setAttribute("aria-label", b.id2));

  const place = (b, x, y, w, h) => { b.style.cssText += ";left:" + x + "px;top:" + y + "px;width:" + w + "px;height:" + h + "px"; b.x = x + w / 2; b.y = y + h / 2; };
  function layout() {
    const W = g.W, H = g.H; if (!W || !H) return; tall = H > W; if (tall) { VW = 390; K = W / 390; VH = H / K; } else { K = Math.min(H / 560, W / 960); VH = H / K; VW = W / K; } root.style.width = VW + "px"; root.style.height = VH + "px"; root.style.transform = "scale(" + K + ")"; root.classList.toggle("tall", tall);
    if (tall) {
      const r = clamp((VH - 316) / 5, 68, 94), y0 = VH - r * 5 - 10, X = (i) => 8 + i * 75.2, Y = (i) => y0 + i * r, c = (b, i, j) => place(b, X(i), Y(j), 73, r - 5); table.style.top = y0 - 26 + "px"; hall.style.height = y0 - 26 + "px"; wall.style.height = y0 - 10 + "px"; const off = y0 - 12; const cc = (b, i, j) => { c(b, i, j); b.style.top = Y(j) - off + "px"; b.y -= off; };
      cc(batter, 0, 0); pans.forEach((b, i) => cc(b, i + 1, 0)); cc(tops.berry, 0, 1); plates.forEach((b, i) => cc(b, i + 1, 1)); cc(tops.milk, 0, 2); cc(tops.caviar, 1, 2); cc(bag, 2, 2); pots.forEach((b, i) => cc(b, i + 3, 2)); cc(tops.cream, 0, 3); cc(tops.dill, 1, 3); cc(mand, 2, 3); bowls.forEach((b, i) => cc(b, i + 3, 3));
      mach.style.cssText = "left:" + X(0) + "px;top:" + (Y(4) - off) + "px;width:374px;height:" + (r - 3) + "px"; cups.forEach((b, i) => cc(b, i + 2, 4));
    } else {
      const top = 300, x0 = (VW - 1000) / 2, r = (VH - top - 40) / 2, c = (b, x, j, w) => place(b, x0 + x, 20 + j * r, w || 86, r - 6); table.style.top = top - 4 + "px"; hall.style.height = top - 4 + "px"; wall.style.height = top + 10 + "px"; c(batter, 0, 0); c(mand, 0, 1); pans.forEach((b, i) => c(b, 92 + (i % 2) * 92, i >> 1, 90)); plates.forEach((b, i) => c(b, 282 + (i % 2) * 90, i >> 1, 88)); ["berry", "milk", "caviar"].forEach((k, i) => place(tops[k], x0 + 466, 20 + (i * (r * 2)) / 3, 78, (r * 2) / 3 - 5));
      c(bag, 556, 0); pots.forEach((b, i) => c(b, 648, i, 90)); bowls.forEach((b, i) => c(b, 742, i)); c(tops.cream, 832, 0, 76); c(tops.dill, 832, 1, 76); const w = 92; if (pots.length) place(bag, x0 + 554, 20 + r * 0.42, 88, r + 6);
      mach.style.cssText = "left:" + (x0 + 914) + "px;top:20px;width:" + w + "px;height:" + (r * 2 - 6) + "px"; cups.forEach((b, i) => place(b, x0 + 920, 20 + r * 0.54 + i * r * 0.45, 80, r * 0.43));
    }
    if (S) S.guests.forEach(seat);
  }

  // ---------- Смена ----------
  const have = (k) => !!S && S.dish.has(k), count = { pan: () => 2 + up("pan"), plate: () => 2 + up("plate"), pot: () => 1 + up("pot"), bowl: () => 1 + up("bowl"), cup: () => 1 + up("cup") };
  const speed = () => 1 - 0.13 * up("fire"), burn = () => 1 + 0.45 * up("care"), slots = () => (tall ? 3 : 4), price = (key) => key.split("+").reduce((s, k) => s + PRICE[k], 0);
  function kitchen() { // что открыто и что стоит на столе
    const lock = (b, on) => b.classList.toggle("lock", !on); lock(batter, have("blin")); lock(bag, have("pelm")); lock(mand, have("mand")); Object.keys(tops).forEach((k) => lock(tops[k], have(k))); mach.classList.toggle("lock", !have("cocoa"));
    [[pans, "pan", "blin"], [plates, "plate", "blin"], [pots, "pot", "pelm"], [bowls, "bowl", "pelm"], [cups, "cup", "cocoa"]].forEach((q) => q[0].forEach((b, i) => { b.off = i >= count[q[1]](); b.food = null; b.t = 0; b.pr = 0; b.ring.style.opacity = 0; b.className = "kc-c " + q[1] + (have(q[2]) ? "" : " lock") + (b.off ? " slot" : ""); b.tabIndex = b.off ? -1 : 0; paint(b); }));
  }
  function paint(b) {
    if (b.off) { show(b, ""); return; } // место под улучшение
    const k = b.id2.slice(0, -1), f = b.food; if (k === "pan" || k === "pot") { show(b, k, f && f.s); b.classList.toggle("cook", !!f && (f.s === "raw" || f.s === "mid")); b.classList.toggle("ready", !!f && f.s === "ok"); b.classList.toggle("burnt", !!f && f.s === "burnt"); }
    else if (k === "cup") { show(b, f ? "cocoa" : "cup"); b.classList.toggle("full", !!f); } else { show(b, f ? "dish" : k, f ? f.key : ""); b.classList.toggle("full", !!f); }
  }
  function orders(L, n, dish) { // список заказов на смену
    const base = ["blin", "pelm", "cocoa", "mand"].filter((k) => dish.has(k)), fresh = L.add[0], out = [], line = shuffle(Object.keys(WHO));
    for (let i = 0; i < n; i++) {
      const c = L.max === 1 ? 1 : i < 2 ? 1 : irand(1, L.max), items = []; for (let j = 0; j < c; j++) {
        let b = pick(base); if (j && items.length && rand() < 0.5) b = pick(base.filter((k) => !items[0].startsWith(k)).concat(b)); if (!j && fresh && i % 3 === 0) b = TOPS.blin.includes(fresh) ? "blin" : TOPS.pelm.includes(fresh) ? "pelm" : fresh; let key = b;
        if (b === "blin") { const t = TOPS.blin.filter((k) => dish.has(k)); if (t.length && rand() < 0.85) key += "+" + (t.includes(fresh) && rand() < 0.5 ? fresh : pick(t)); } if (b === "pelm") { if (dish.has("cream") && rand() < 0.65) key += "+cream"; if (dish.has("dill") && rand() < 0.5) key += "+dill"; } items.push(key);
      } out.push({ who: line[i % line.length], items });
    } return out;
  }
  function start(lv) {
    const L = lv < SHIFT.length ? SHIFT[lv] : { name: "Бесконечный ужин", n: 400, every: 3.6, max: 3, pat: 32, add: [] }, dish = new Set(); SHIFT.slice(0, Math.min(lv, SHIFT.length - 1) + 1).forEach((q) => q.add.forEach((k) => dish.add(k)));
    if (S) S.guests.forEach((q) => q.d.remove()); S = { lv, L, dish, endless: lv >= SHIFT.length, guests: [], queue: null, came: 0, wait: 0.6, coins: 0, lost: 0, happy: 0, combo: 0, comboT: 0, top: 0, mand: 6, mandT: 0, paw: rand(14, 20), thief: null, t: 0, over: false, tip: !save.seen[lv] && lv < SHIFT.length, slaps: 0 };
    S.queue = orders(L, L.n, dish); S.total = S.endless ? 0 : S.queue.reduce((s, o) => s + o.items.reduce((a, k) => a + price(k), 0), 0); S.goal = [0.55, 0.8, 1.02].map((k) => Math.round(S.total * (k + lv * 0.035))); fly.innerHTML = ""; root.classList.add("on"); layout(); kitchen(); bar(); g.closeScreen(); g.after(2.7, () => { if (S && !S.over && S.t < 5) say("start"); }); snd.chord([523, 659, 784], { t: 0.3, v: 0.1, type: "triangle", step: 0.08 });
    g.toast(S.endless ? "Три ушли голодными — и кухня закрыта" : "Смена " + (lv + 1) + ": " + L.name, 2.2);
  }
  function bar() { hC.textContent = num(S.coins); hG.textContent = S.endless ? "" : " / " + num(S.goal[S.coins >= S.goal[1] ? 2 : S.coins >= S.goal[0] ? 1 : 0]); hud.classList.toggle("endless", S.endless); if (!S.endless) { const m = S.goal[2]; hB.style.transform = "scaleX(" + clamp(S.coins / m, 0, 1) + ")"; hS.forEach((e, i) => { e.style.left = (S.goal[i] / m) * 100 + "%"; e.classList.toggle("on", S.coins >= S.goal[i]); }); } hL.innerHTML = S.endless ? "💔 " + S.lost + " / 3" : "🧍 " + Math.max(0, S.queue.length - S.came + S.guests.filter((q) => !q.gone).length); }

  // ---------- Гости ----------
  const seat = (q) => { const n = slots(), left = tall ? 4 : Math.max(0, (VW - 1000) / 2) + 130, w = (tall ? 382 : Math.min(VW - left - 30, 860)) / n; q.w = w; q.x = left + w * (q.slot + 0.5); q.d.style.width = w + "px"; q.d.style.left = left + w * q.slot + "px"; };
  const face = (q, m) => { if (q.mood === m) return; q.mood = m; q.f.innerHTML = g.chih(Object.assign({ seed: q.who.length + 2 }, WHO[q.who].look, m === "smile" && WHO[q.who].look.mood ? {} : { mood: m }, { feet: false })); };
  function come() {
    const busy = S.guests.map((q) => q.slot), free = Array.from({ length: slots() }, (_, i) => i).filter((i) => !busy.includes(i)); if (!free.length) return false; const o = S.queue[S.came++], q = { who: o.who, slot: pick(free), items: o.items.map((k) => ({ k, done: false })), pat: 1, t: 0 }; if (S.guests.some((z) => z.who === q.who)) q.who = pick(Object.keys(WHO).filter((k) => !S.guests.some((z) => z.who === k)));
    q.d = el("div", "kc-g", '<div class="kc-o"></div><div class="kc-say"></div><div class="kc-f"></div><b class="kc-name">' + esc(WHO[q.who].name) + "</b>", hall); q.o = q.d.querySelector(".kc-o"); q.f = q.d.querySelector(".kc-f"); q.s = q.d.querySelector(".kc-say"); q.o.innerHTML = '<div class="kc-pat"><i></i></div>' + q.items.map((z) => '<img alt="' + z.k.split("+").map((k) => TITLE[k]).join(", ") + '" src="' + img("dish", z.k) + '">').join(""); q.p = q.o.querySelector("i"); q.im = [...q.o.querySelectorAll("img")]; q.o.classList.add("n" + q.items.length); face(q, "smile"); S.guests.push(q); seat(q); snd.tone({ f: 880, t: 0.12, v: 0.06 }); snd.tone({ f: 1175, t: 0.2, v: 0.06, at: 0.09 }); if (rand() < 0.4 || S.came < 3) speak(q, WHO[q.who].hi); bar(); return true;
  }
  const speak = (q, t) => { q.s.textContent = t; q.s.classList.add("on"); q.sT = 2; };
  function leave(q, ok) { q.gone = true; speak(q, ok ? WHO[q.who].ok : WHO[q.who].no); face(q, ok ? pick(["love", "laugh"]) : "angry"); q.d.classList.add("bye"); g.after(1.5, () => { q.d.classList.add("out"); g.after(0.45, () => { q.d.remove(); const i = S.guests.indexOf(q); if (i > -1) S.guests.splice(i, 1); }); }); }
  function wants(key) { let best = null; S.guests.forEach((q) => { if (!q.gone && q.items.some((z) => !z.done && z.k === key) && (!best || q.pat < best.pat)) best = q; }); return best; }

  // ---------- Готовка ----------
  function put(kind) { if (!S || S.over || !have(kind)) return; const b = (kind === "blin" ? pans : pots).find((x) => !x.off && !x.food), src = kind === "blin" ? batter : bag; if (!b) { nope(src); return; } jump(src); b.food = { kind, s: "raw", t: 0 }; paint(b); jump(b); if (kind === "blin") snd.noise({ f: 5200, t: 0.7, v: 0.14, type: "highpass", a: 0.03 }); else { snd.noise({ f: 700, f2: 300, t: 0.3, v: 0.25, type: "lowpass" }); snd.pop(0.7); } }
  function take(b) {
    if (!S || S.over || !b.food) return; const f = b.food; if (f.s === "burnt") { b.food = null; paint(b); snd.noise({ f: 1500, f2: 300, t: 0.25, v: 0.2 }); S.combo = 0; return; } if (f.s !== "ok") { nope(b); return; }
    const to = (f.kind === "blin" ? plates : bowls).find((x) => !x.off && !x.food); if (!to) { nope(b); say("full"); return; } b.food = null; paint(b); to.food = { key: f.kind }; paint(to); jump(to); snd.pop();
  }
  function addTop(k) {
    if (!S || S.over || !have(k)) return; const kind = TOPS.blin.includes(k) ? "blin" : "pelm", list = (kind === "blin" ? plates : bowls).filter((b) => b.food && (kind === "blin" ? b.food.key === "blin" : !b.food.key.includes(k))); if (!list.length) { nope(tops[k]); return; }
    const key = (b) => { const t = b.food.key.split("+").slice(1).concat(k); return kind + TOPS[kind].filter((x) => t.includes(x)).map((x) => "+" + x).join(""); }, b = list.find((x) => wants(key(x)) && !wants(x.food.key)) || list.find((x) => wants(key(x))) || list[0]; b.food.key = key(b); paint(b); jump(b); jump(tops[k]); snd.noise({ f: 1400, f2: 700, t: 0.12, v: 0.16, type: "lowpass" }); snd.pop(1.3);
  }
  function serveFrom(b) {
    if (!S || S.over) return; const key = b === mand ? "mand" : b.id2.startsWith("cup") ? b.food && "cocoa" : b.food && b.food.key; if (!key || (b === mand && (!have("mand") || S.mand < 1))) { if (b === mand && have("mand")) nope(b); return; }
    const q = wants(key); if (!q) { const t = g.t; if (b !== mand && !b.id2.startsWith("cup") && t - (b.tap || -9) < 0.6) { b.food = null; paint(b); snd.whoosh(); } else { b.tap = t; nope(b); say("nobody"); } return; }
    if (b === mand) S.mand--; else { b.food = null; b.t = 0; paint(b); } const it = q.items.find((z) => !z.done && z.k === key), i = q.items.indexOf(it); it.done = true; toGuest(b, q, i, key);
  }
  const at = (b) => ({ x: b.x, y: b.y + table.offsetTop + 14 });
  function toGuest(b, q, i, key) {
    const im = el("img", "kc-fd", null, fly), a = at(b), z = { x: q.x, y: hall.offsetHeight - 110 }; im.src = img("dish", key); im.style.left = a.x - 38 + "px"; im.style.top = a.y - 38 + "px"; const an = im.animate([{ transform: "none" }, { transform: "translate(" + (z.x - a.x) / 2 + "px," + ((z.y - a.y) / 2 - 60) + "px) scale(1.15)" }, { transform: "translate(" + (z.x - a.x) + "px," + (z.y - a.y) + "px) scale(.55)" }], { duration: 330, easing: "ease-in" }); an.onfinish = () => im.remove(); snd.whoosh();
    S.combo = S.comboT > 0 ? S.combo + 1 : 1; S.comboT = 4; S.top = Math.max(S.top, S.combo); const extra = Math.min(S.combo - 1, 6) * 2; q.pat = Math.min(1, q.pat + 0.2); earn(price(key) + extra, z.x, z.y - 20, S.combo > 1 ? "комбо ×" + S.combo : ""); if (S.combo === 4) { say("fast"); snd.chord([784, 988, 1175], { t: 0.2, v: 0.08, type: "triangle", step: 0.05 }); }
    q.im[i].classList.add("ok"); if (q.items.every((x) => x.done)) { const tip = Math.round(q.items.reduce((s, x) => s + price(x.k), 0) * 0.35 * q.pat); if (tip) g.after(0.35, () => earn(tip, z.x, z.y - 50, "чаевые")); S.happy++; leave(q, true); snd.ok(); } else { face(q, "wow"); g.after(0.5, () => { if (!q.gone) q.mood = ""; }); }
  }
  function earn(n, x, y, text) { S.coins += n; snd.coin(); const d = el("div", "kc-plus", "+" + n + (text ? "<small>" + text + "</small>" : ""), fly); d.style.left = x + "px"; d.style.top = y + "px"; g.after(1, () => d.remove()); hC.parentNode.classList.remove("jump"); void hC.offsetWidth; hC.parentNode.classList.add("jump"); bar(); }

  // ---------- Воришка ----------
  function sneak() {
    const list = [...plates, ...bowls].filter((b) => b.food && !b.off); if (!list.length) { S.paw = 0.7; return; } const b = pick(list), who = pick(Object.keys(WHO).filter((k) => k !== "katyusha")), d = el("button", "kc-paw", '<img alt="Лапа" src="' + img("paw") + '"><b>' + WHO[who].name + "</b>", fly), a = at(b); d.style.left = a.x + 6 + "px"; d.style.top = a.y - 34 + "px"; S.thief = { b, d, who, t: 0, food: b.food }; snd.tone({ f: 420, f2: 700, t: 0.25, v: 0.09, type: "triangle" });
    g.on(d, "pointerdown", (e) => { e.preventDefault(); const q = S.thief; if (!q || q.hit) return; q.hit = true; S.slaps++; const s = el("img", "kc-slip", null, fly); s.src = img("slipper"); s.style.left = a.x - 10 + "px"; s.style.top = a.y - 50 + "px"; g.after(0.16, () => { snd.splat(); snd.noise({ f: 2600, t: 0.07, v: 0.4 }); d.classList.add("hit"); earn(10, a.x + 30, a.y - 40, "тапком!"); say("slap", WHO[who].name + "! " + pick(MOM.slap)); }); g.after(0.75, () => { s.remove(); d.remove(); }); S.thief = null; S.paw = rand(15, 26); });
  }

  // ---------- Подсказка: что нажать дальше (первый раз в каждой смене) ----------
  function advise() {
    const q = S.guests.find((z) => !z.gone); if (!q) return null; const it = q.items.find((z) => !z.done); if (!it) return null; const [k, ...t] = it.k.split("+"); if (k === "mand") return mand; if (k === "cocoa") return cups.find((b) => b.food && !b.off) || null; const P1 = k === "blin" ? plates : bowls, F = k === "blin" ? pans : pots, on = P1.filter((b) => b.food && !b.off), ex = on.find((b) => b.food.key === it.k); if (ex) return ex;
    const part = on.find((b) => b.food.key.split("+").slice(1).every((x) => t.includes(x))); if (part) return tops[t.find((x) => !part.food.key.includes("+" + x))]; const rd = F.find((b) => b.food && b.food.s === "ok"); if (rd) return rd; return F.some((b) => b.food) ? null : k === "blin" ? batter : bag;
  }

  // ---------- Экраны ----------
  const stars = (n, big) => '<span class="kc-st' + (big ? " big" : "") + '">' + [0, 1, 2].map((i) => "<i" + (i < n ? ' class="on"' : "") + ">★</i>").join("") + "</span>";
  function menu() {
    if (S) { S.over = true; S.guests.forEach((q) => q.d.remove()); S = null; } root.classList.remove("on"); fly.innerHTML = ""; const all = save.stars.reduce((s, x) => s + (x || 0), 0), s = g.screen({ title: "Кухня мамми", text: "Готовь, украшай и корми всю компанию, пока никто не ушёл голодным.", html: '<div class="kc-days"></div>', buttons: [[save.level >= SHIFT.length ? "Бесконечный ужин" : "Смена " + (save.level + 1), () => start(save.level), "main"], ["Улучшения 🪙 " + num(save.coins), shop]] }); s.classList.add("kc-menu"); const d = s.querySelector(".kc-days");
    SHIFT.forEach((L, i) => { const open = i <= save.level, b = el("button", open ? (i === save.level ? "now" : "") : "shut", "<b>" + (open ? i + 1 : "🔒") + "</b>" + stars(save.stars[i] || 0), d); b.disabled = !open; b.title = L.name; b.setAttribute("aria-label", "Смена " + (i + 1) + ": " + L.name); b.onclick = () => { snd.click(); start(i); }; }); void all;
  }
  function shop(back) {
    const s = g.screen({ title: "Улучшения", html: '<p class="kc-purse">🪙 <b>' + num(save.coins) + '</b></p><div class="kc-shop"></div>', buttons: [["Готово", typeof back === "function" ? back : menu, "main"]] }); s.classList.add("kc-menu"); const d = s.querySelector(".kc-shop"), open = new Set(); SHIFT.slice(0, save.level + 1).forEach((q) => q.add.forEach((k) => open.add(k)));
    SHOP.forEach((q) => { const n = up(q.id), c = q.cost[n], lock = q.need && !open.has(q.need), b = el("button", "", "<i>" + q.icon + "</i><span><b>" + q.name + "</b><small>" + (lock ? "Откроется позже" : q.about) + "</small><em>" + q.cost.map((_, i) => "<u" + (i < n ? ' class="on"' : "") + "></u>").join("") + "</em></span><strong>" + (lock ? "🔒" : c ? "🪙 " + c : "Макс.") + "</strong>", d); b.disabled = lock || !c || save.coins < c; b.onclick = () => { save.coins -= c; save.up[q.id] = n + 1; keep(); snd.coin(); const y = d.scrollTop; shop(back).querySelector(".kc-shop").scrollTop = y; }; }); return s;
  }
  function over() {
    S.over = true; const n = S.endless ? 0 : S.goal.filter((x) => S.coins >= x).length, lv = S.lv, win = S.endless || n > 0; save.coins += S.coins; save.seen[lv] = 1; let fresh = false; if (S.endless) fresh = g.record("endless", S.coins).isNew; else { fresh = n > (save.stars[lv] || 0); save.stars[lv] = Math.max(n, save.stars[lv] || 0); if (win && lv === save.level) save.level++; } keep(); const last = lv === SHIFT.length - 1 && win; if (win) { snd.win(); g.party(undefined, undefined, 90, ["🥞", "🥟", "🍊"]); } else snd.lose();
    const add = !S.endless && win && SHIFT[lv + 1] && SHIFT[lv + 1].add[0], q = S; g.screen({ top: S.endless ? '<div class="kc-face">' + g.chih({ mood: "love", hat: "cook" }) + "</div>" : stars(n, true), title: S.endless ? "Кухня закрыта" : last ? "С Новым годом, мамми!" : win ? ["", "Все сыты!", "Мамми довольна!", "Мамми года!"][n] : "Кто-то ушёл голодным", text: S.endless ? "Все наелись так, что оливье остался на утро." : last ? "Куранты бьют, стол накрыт, никто не голодный. Открылся бесконечный ужин." : win ? (add ? "В следующей смене в меню: <b>" + TITLE[add].toLowerCase() + "</b>." : "Дальше гости идут быстрее.") : "Не хватило " + num(S.goal[0] - S.coins) + " монет. Загляни в улучшения: вторая сковорода решает.", stats: [[num(S.coins), "монеты"], [S.happy, "накормлено"], [S.lost, "ушли"], ["×" + S.top, "комбо"]].concat(S.slaps ? [[S.slaps, "тапков"]] : []), fresh, buttons: win && !S.endless ? [[last ? "Бесконечный ужин" : "Дальше", () => start(lv + 1), "main"], ["Улучшения 🪙 " + num(save.coins), () => shop(() => start(lv + 1))], ["Меню", menu]] : [["Ещё раз", () => start(lv), "main"], ["Улучшения 🪙 " + num(save.coins), () => shop(() => start(lv))], ["Меню", menu]] }); void q;
  }

  // ---------- Каждый кадр ----------
  let hintB = null, hintT = 0, siz = 0;
  g.loop((dt) => {
    if (momT > 0 && (momT -= dt) <= 0) mom.classList.remove("on"); if (!S || S.over) return; S.t += dt; if (S.comboT > 0 && (S.comboT -= dt) <= 0) S.combo = 0;
    if (S.came < S.queue.length && (S.wait -= dt) <= 0) { S.wait = come() ? S.L.every * rand(0.75, 1.25) * (S.endless ? Math.max(0.55, 1 - S.t / 400) : 1) : 0.6; } if (S.came < S.queue.length && !S.guests.some((q) => !q.gone) && S.wait > 0.9) S.wait = 0.9;
    S.guests.forEach((q) => { if (q.sT > 0 && (q.sT -= dt) <= 0) q.s.classList.remove("on"); if (q.gone) return; q.pat -= dt / (S.L.pat * (1 + 0.14 * up("cozy")) * (1 + 0.18 * (q.items.length - 1)) * (S.tip && S.lv === 0 ? 1.4 : 1)); const m = q.pat > 0.55 ? "smile" : q.pat > 0.28 ? "sad" : "angry"; if (q.mood !== "wow") face(q, m); q.p.style.transform = "scaleY(" + clamp(q.pat, 0, 1) + ")"; q.p.style.background = q.pat > 0.55 ? "#4cc265" : q.pat > 0.28 ? "#ffb52e" : "#ff4158"; if (q.pat <= 0) { S.lost++; S.combo = 0; say("lost"); snd.bad(); leave(q, false); bar(); } });
    let cooking = 0; [...pans, ...pots].forEach((b) => { const f = b.food; if (!f) { if (b.pr !== 0) { b.pr = 0; b.ring.style.opacity = 0; } return; } f.t += dt; const need = COOK[f.kind] * speed(), hold = HOLD[f.kind] * burn(), s = f.t < need * 0.5 ? "raw" : f.t < need ? "mid" : f.t < need + hold ? "ok" : "burnt"; if (s !== f.s) { f.s = s; paint(b); if (s === "ok") { snd.tone({ f: 1568, t: 0.35, v: 0.1 }); jump(b); } if (s === "burnt") { snd.noise({ f: 400, t: 0.6, v: 0.2, type: "lowpass" }); say("burn"); } } if (s !== "burnt" && s !== "ok") cooking++; const p = s === "burnt" ? 0 : s === "ok" ? 1 - (f.t - need) / hold : f.t / need; b.pr = p; b.ring.style.opacity = s === "burnt" ? 0 : 1; b.ring.style.setProperty("--p", (p * 360).toFixed(0) + "deg"); b.ring.style.setProperty("--c", s !== "ok" ? "#ffd34d" : p > 0.4 ? "#4cc265" : "#ff4158"); b.classList.toggle("hurry", s === "ok" && p < 0.4); });
    if (cooking && (siz -= dt) < 0) { siz = 0.42; snd.noise({ f: 6400, t: 0.45, v: 0.022, type: "highpass", a: 0.1 }); }
    if (have("cocoa")) { let once = false; cups.forEach((b) => { if (b.off || b.food) { if (b.pr !== 0) { b.pr = 0; b.ring.style.opacity = 0; } return; } if (once) return; once = true; b.t += dt; b.pr = b.t / (COOK.cocoa * speed()); b.ring.style.opacity = 1; b.ring.style.setProperty("--c", "#ffd34d"); b.ring.style.setProperty("--p", (Math.min(1, b.pr) * 360).toFixed(0) + "deg"); if (b.pr >= 1) { b.food = { key: "cocoa" }; b.t = 0; paint(b); jump(b); snd.pop(0.9); } }); mach.classList.toggle("work", once); }
    if (have("mand") && S.mand < 6 && (S.mandT += dt) > 2.4) { S.mandT = 0; S.mand++; } if (mandN.now !== S.mand) { mandN.now = S.mand; mandN.textContent = S.mand; }
    if (S.thief) { const q = S.thief; q.t += dt; if (q.b.food !== q.food) { q.d.classList.add("hit"); g.after(0.4, () => q.d.remove()); S.thief = null; S.paw = rand(12, 20); } else if (q.t > 2.8) { q.b.food = null; paint(q.b); q.d.classList.add("run"); say("stole", WHO[q.who].name + "! " + pick(MOM.stole)); snd.bad(); g.after(0.5, () => q.d.remove()); S.thief = null; S.paw = rand(15, 26); } } else if (S.lv > 1 && (S.paw -= dt) < 0) sneak();
    if (S.tip && (hintT -= dt) < 0) { hintT = 0.15; const b = S.came <= 5 ? advise() : null; if (b !== hintB) { if (hintB) hintB.classList.remove("hint"); if (b) b.classList.add("hint"); hintB = b; } }
    if (S.endless ? S.lost >= 3 : S.came >= S.queue.length && !S.guests.length) { if (hintB) { hintB.classList.remove("hint"); hintB = null; } over(); }
  });
  g.onResize(layout); layout(); menu();
  g.debug = { start, menu, shop, over, advise, put, take, addTop, serveFrom, save, cells, get S() { return S; }, tapAll() { const b = advise(); if (!b) return null; if (b === batter) put("blin"); else if (b === bag) put("pelm"); else if (tops[b.id2]) addTop(b.id2); else if (/^p(an|ot)/.test(b.id2)) take(b); else serveFrom(b); return b.id2; } };
});
