// ============================================================
// Зуха: казино «Изумруд».
// Слоты 5×3 с фриспинами, «Ракета» (успей забрать до взрыва),
// удвоение выигрыша и главная кнопка — «Додеп».
// Изумруды игрушечные: купить или вывести их нельзя, настоящих денег тут нет.
//
// Барабаны и выплаты посчитаны заранее: выигрывает примерно каждый третий
// спин, бонус — примерно раз в 42 спина, крупный занос ×25 — раз в 200.
// ============================================================
Games.add("zukha", function (g) {
  "use strict";
  const { clamp, rand, pick, snd, num } = g;

  // 0 вишня, 1 лимон, 2 колокол, 3 подкова, 4 аметист, 5 семёрка, 6 изумруд, 7 Чихнёнок (заменяет любой), 8 подарок (бонус)
  const STRIPS = ["413524002856320368131431021105042", "502640831153727411203230451041260", "143251703247812606213514008502310", "16781246534212101302401303527400", "242163845830143201115602013040235"].map((s) => s.split("").map(Number));
  const PAY = [[5, 12, 40], [5, 15, 50], [8, 25, 80], [10, 35, 120], [15, 60, 250], [30, 150, 800], [60, 400, 5000]];
  const LINES = [[1, 1, 1, 1, 1], [0, 0, 0, 0, 0], [2, 2, 2, 2, 2], [0, 1, 2, 1, 0], [2, 1, 0, 1, 2], [0, 0, 1, 2, 2], [2, 2, 1, 0, 0], [1, 0, 0, 0, 1], [1, 2, 2, 2, 1], [0, 1, 1, 1, 0]];
  const LCOL = ["#ffe27a", "#6ee7b7", "#d8b4fe", "#7dd3fc", "#ff8fab", "#ffb86b", "#b6ff6b", "#ff6bd6", "#8fa8ff", "#fff"];
  const BETS = [10, 25, 50, 100, 250, 500, 1000, 2500, 5000, 10000, 25000, 50000];

  const SAY = {
    idle: ["Слот прогрет, я чувствую", "Ещё один спин — и спать", "Сейчас будет занос", "Поставь побольше, не бойся", "Я вижу закономерность", "Главное — вовремя остановиться. Но не сейчас"],
    lose: ["Почти! Ты видел? Почти!", "Он просто набирает", "Не та ставка была", "Сейчас отыграемся", "Это был разогрев", "Слот проверяет, достоин ли ты"],
    win: ["О, пошло-поехало!", "Копейка к копейке", "А я говорил!", "Плюс! Теперь ва-банк?", "Прогрели!"],
    big: ["ЗАНОООС!", "Мама, я богат!", "Скрин! Скрин делай!", "Всё, увольняюсь!"],
    broke: ["Баланс не пустой. Он отдыхает", "Это не конец. Это додеп"],
    bonus: ["БОНУСКА! Не дыши!"],
    fly: ["Лети, родная!", "Рано! Рано забирать!", "Жадность — это план"],
    boom: ["Ну ещё бы секундочку…", "Она знала, что ты смотришь", "Это заговор"],
    cash: ["Хладнокровно", "Вот это выдержка!", "Забрал как профи"]
  };
  const DEPS = ["Первый додеп. С кем не бывает", "Сейчас точно отыграешься", "Слот как раз прогрелся", "Ещё один — и точно спать", "Тебе выдали статус «VIP-клиент»", "Менеджер казино прислал открытку", "На твои додепы купили яхту. Назвали «Зуха»",
    "«Мама, я не лудоман, я инвестор»", "Крупье выучил твоё отчество", "Именная кнопка «Додеп имени Зухи»", "Казино ставит тебе памятник. В долг"];

  // ---------- Что помним между заходами ----------
  const st = Object.assign({ bal: 1000, dep: 0, bet: 2, spins: 0, best: 0, top: 1000 }, g.load("state", {}));
  const keep = () => { st.top = Math.max(st.top, st.bal); g.save("state", st); };
  const bet = () => BETS[st.bet];

  // ---------- Разметка ----------
  const cv = g.canvas({ cls: "zk-cv" }), c = cv.ctx;
  const GEM = '<svg class="zk-gem" viewBox="0 0 20 24"><path d="M6 1h8l5 5v12l-5 5H6l-5-5V6z" fill="#10b981"/><path d="M6 1h8l-2 5H8z" fill="#c9ffe7"/><path d="M1 6l5-5 2 5v12l-2 5-5-5z" fill="#34d399"/><path d="M8 18h4l2 5H6z" fill="#047857"/><path d="M8 6h4v12H8z" fill="#6ee7b7"/></svg>';
  const tabs = g.el("div", "zk-tabs");
  const tSlot = g.btn("Слоты", () => tab("slot"), "zk-tab", tabs), tRock = g.btn("Ракета 🚀", () => tab("rocket"), "zk-tab", tabs);
  const pal = g.el("div", "zk-pal"), palFace = g.el("div", "zk-face", "", pal), palSay = g.el("div", "zk-say", "", pal);
  const info = g.el("div", "zk-info");
  const bar = g.el("div", "zk-bar");
  const bBal = g.el("div", "zk-bal", "<small>Баланс</small><b></b>", bar), balB = bBal.querySelector("b");
  const bDep = g.btn("＋ Додеп", () => deposit(), "zk-dep", bar);
  const bGo = g.el("button", "zk-go", "", bar);
  const bBet = g.el("div", "zk-bet", "", bar);
  const bMinus = g.btn("−", () => setBet(st.bet - 1), "zk-sm", bBet), betB = g.el("div", "zk-betn", "<small>Ставка</small><b></b>", bBet), bPlus = g.btn("+", () => setBet(st.bet + 1), "zk-sm", bBet);
  const bAll = g.btn("Ва-банк", () => allIn(), "zk-all", bar), bAuto = g.btn("Авто", () => { auto = !auto; bAuto.classList.toggle("on", auto); if (auto && !busy) go(); }, "zk-auto", bar);
  const bRisk = g.btn("Удвоить?", () => risk(), "zk-risk"); bRisk.hidden = true;
  g.on(bGo, "click", () => go());

  let shown = st.bal, mode = "slot", busy = false, auto = false, allin = 0;
  function setBet(i) { if (busy) return; st.bet = clamp(i, 0, BETS.length - 1); allin = 0; ui(); }
  function allIn() {
    if (busy || st.bal < 10) { if (st.bal < 10) broke(); return; }
    allin = Math.floor(st.bal / 10) * 10; ui(); say("Ва-банк? Уважаю", "wow"); go();
  }
  const cost = () => allin || bet();
  function ui() {
    betB.querySelector("b").textContent = num(cost());
    bDep.classList.toggle("need", st.bal < 10);
    bMinus.disabled = st.bet === 0; bPlus.disabled = st.bet === BETS.length - 1;
    if (mode === "slot") bGo.innerHTML = busy ? "<b>СТОП</b>" : free ? "<b>ФРИСПИН</b>" : "<b>КРУТИТЬ</b>";
    else bGo.innerHTML = rk.st === "fly" && !rk.took ? "<small>Забрать</small><b>" + num(rk.bet * rk.m) + "</b>" : rk.st === "fly" ? "<small>Забрал</small><b>×" + rk.took.toFixed(2) + "</b>" : "<b>ПУСК</b>";
    bGo.classList.toggle("cash", mode === "rocket" && rk.st === "fly" && !rk.took);
    tSlot.classList.toggle("on", mode === "slot"); tRock.classList.toggle("on", mode === "rocket");
    bAuto.hidden = mode !== "slot"; g.stage.classList.toggle("rocket", mode === "rocket");
    info.innerHTML = mode === "slot" ? payTable() : '<h4>Последние ракеты</h4><div class="zk-hist">' + rk.hist.map((x) => '<span class="' + (x >= 10 ? "z" : x >= 2 ? "g" : "") + '">×' + x.toFixed(2) + "</span>").join("") + "</div>" + stats();
  }
  function stats() { return '<div class="zk-stat"><div><small>Рекорд баланса</small><b>' + num(st.top) + "</b></div><div><small>Лучший занос</small><b>×" + (st.best >= 100 ? num(st.best) : st.best.toFixed(1)) + "</b></div><div><small>Додепов</small><b>" + st.dep + "</b></div></div>"; }
  function say(t, mood, sec) {
    palSay.textContent = Array.isArray(t) ? pick(t) : t; palSay.classList.remove("pop"); void palSay.offsetWidth; palSay.classList.add("pop");
    face(mood || "smile"); clearFace && g.stopTimer(clearFace); clearFace = g.after(sec || 3, () => face("smile"));
  }
  let clearFace = null, faceNow = "";
  function face(m) { if (faceNow === m) return; faceNow = m; palFace.innerHTML = g.chih({ mood: m, hat: "crown", seed: 6 }); }

  // ---------- Символы ----------
  let wildImg = null;
  g.image("data:image/svg+xml;charset=utf-8," + encodeURIComponent(g.chih({ mood: "laugh", hat: "santa", seed: 3, feet: false }).replace("<svg ", '<svg width="300" height="339" '))).then((i) => { wildImg = i; cache = {}; ui(); });
  const poly = (x, pts, fill, st2, lw) => { x.beginPath(); pts.forEach((p, i) => (i ? x.lineTo(p[0], p[1]) : x.moveTo(p[0], p[1]))); x.closePath(); if (fill) { x.fillStyle = fill; x.fill(); } if (st2) { x.strokeStyle = st2; x.lineWidth = lw || 2; x.stroke(); } };
  const lin = (x, y0, y1, ...cs) => { const k = x.createLinearGradient(0, y0, 0, y1); cs.forEach((q, i) => k.addColorStop(i / (cs.length - 1), q)); return k; };
  function ribbon(x, t, a, b) {
    x.lineJoin = "round"; x.fillStyle = lin(x, 24, 44, a, b);
    x.beginPath(); x.moveTo(-44, 25); x.lineTo(44, 25); x.lineTo(39, 34.5); x.lineTo(44, 44); x.lineTo(-44, 44); x.lineTo(-39, 34.5); x.closePath(); x.fill();
    x.strokeStyle = "rgba(0,0,0,.45)"; x.lineWidth = 1.6; x.stroke();
    x.fillStyle = "#fff"; x.font = "900 15px Montserrat, sans-serif"; x.textAlign = "center"; x.textBaseline = "middle"; x.fillText(t, 0, 35.2);
  }
  const DRAW = [
    (x) => { // вишня
      x.lineCap = "round"; x.strokeStyle = "#3f7d2a"; x.lineWidth = 5; x.beginPath(); x.moveTo(-17, 12); x.quadraticCurveTo(-12, -20, 14, -36); x.moveTo(20, 14); x.quadraticCurveTo(22, -14, 14, -36); x.stroke();
      x.fillStyle = lin(x, -44, -20, "#a4ec6a", "#3a9a35"); x.beginPath(); x.moveTo(13, -36); x.quadraticCurveTo(-8, -50, -26, -36); x.quadraticCurveTo(-8, -22, 13, -36); x.fill();
      [[-18, 22, 21], [20, 24, 20]].forEach((q) => { const k = x.createRadialGradient(q[0] - 7, q[1] - 8, 2, q[0], q[1], q[2]); k.addColorStop(0, "#ff9aa8"); k.addColorStop(0.35, "#f0203e"); k.addColorStop(1, "#7d0418"); x.fillStyle = k; x.beginPath(); x.arc(q[0], q[1], q[2], 0, 6.3); x.fill(); x.fillStyle = "rgba(255,255,255,.75)"; x.beginPath(); x.ellipse(q[0] - 8, q[1] - 9, 5, 3.2, -0.7, 0, 6.3); x.fill(); });
    },
    (x) => { // лимон
      x.save(); x.rotate(-0.5); const k = x.createRadialGradient(-10, -12, 4, 0, 0, 44); k.addColorStop(0, "#fffbb8"); k.addColorStop(0.45, "#ffdf2e"); k.addColorStop(1, "#d18a00");
      x.fillStyle = k; x.beginPath(); x.moveTo(-46, 0); x.bezierCurveTo(-38, -8, -34, -30, 0, -30); x.bezierCurveTo(34, -30, 38, -8, 47, 0); x.bezierCurveTo(38, 8, 34, 30, 0, 30); x.bezierCurveTo(-34, 30, -38, 8, -46, 0); x.fill();
      x.fillStyle = "rgba(255,255,255,.6)"; x.beginPath(); x.ellipse(-8, -15, 17, 6, -0.12, 0, 6.3); x.fill(); x.restore();
      x.fillStyle = lin(x, -44, -20, "#a4ec6a", "#3a9a35"); x.beginPath(); x.moveTo(24, -28); x.quadraticCurveTo(24, -48, 44, -46); x.quadraticCurveTo(44, -28, 24, -28); x.fill();
    },
    (x) => { // колокол
      x.fillStyle = "#8a4a00"; x.beginPath(); x.arc(0, 36, 9, 0, 6.3); x.fill();
      const k = x.createLinearGradient(-36, 0, 36, 0); k.addColorStop(0, "#b86a00"); k.addColorStop(0.3, "#fff0a6"); k.addColorStop(0.55, "#ffc229"); k.addColorStop(1, "#a35a00");
      x.fillStyle = k; x.beginPath(); x.moveTo(-38, 30); x.bezierCurveTo(-24, 16, -28, -34, 0, -36); x.bezierCurveTo(28, -34, 24, 16, 38, 30); x.quadraticCurveTo(0, 42, -38, 30); x.fill();
      x.strokeStyle = "rgba(120,60,0,.55)"; x.lineWidth = 3; x.beginPath(); x.moveTo(-29, 18); x.quadraticCurveTo(0, 27, 29, 18); x.stroke(); x.fillStyle = "#ffd34f"; x.beginPath(); x.arc(0, -39, 6, 0, 6.3); x.fill();
      x.fillStyle = "rgba(255,255,255,.55)"; x.beginPath(); x.ellipse(-12, -8, 4.5, 17, 0.22, 0, 6.3); x.fill();
    },
    (x) => { // подкова
      x.lineCap = "round"; const arc = (w, s) => { x.lineWidth = w; x.strokeStyle = s; x.beginPath(); x.moveTo(-24, 36); x.bezierCurveTo(-54, -14, -30, -36, 0, -36); x.bezierCurveTo(30, -36, 54, -14, 24, 36); x.stroke(); };
      arc(23, "#123a4d"); arc(18, lin(x, -44, 44, "#e8fbff", "#7cc7e6", "#2c7ea6")); arc(3, "rgba(255,255,255,.5)");
      x.fillStyle = "#0d3040"; [[-34, 6], [-29, -14], [-13, -31], [13, -31], [29, -14], [34, 6]].forEach((p) => { x.beginPath(); x.arc(p[0], p[1], 3, 0, 6.3); x.fill(); });
    },
    (x) => { // аметист
      const P = { a: [-24, -32], b: [24, -32], c: [44, -8], d: [0, 42], e: [-44, -8], t: [0, -32], m1: [-18, -8], m2: [18, -8] };
      poly(x, [P.a, P.e, P.m1], "#c9a1ff"); poly(x, [P.a, P.t, P.m1], "#efe0ff"); poly(x, [P.t, P.m1, P.m2], "#dcbcff"); poly(x, [P.t, P.b, P.m2], "#c084fc"); poly(x, [P.b, P.c, P.m2], "#9333ea");
      poly(x, [P.e, P.m1, P.d], "#a855f7"); poly(x, [P.m1, P.m2, P.d], lin(x, -8, 42, "#c99bff", "#6b21a8")); poly(x, [P.m2, P.c, P.d], "#581c87");
      poly(x, [P.a, P.b, P.c, P.d, P.e], null, "#2e0a57", 3); x.strokeStyle = "rgba(255,255,255,.75)"; x.lineWidth = 2; x.beginPath(); x.moveTo(-22, -29); x.lineTo(20, -29); x.stroke();
    },
    (x) => { // семёрка
      x.lineJoin = "round"; const s = [[-34, -40], [38, -40], [38, -22], [10, 42], [-18, 42], [9, -16], [-18, -16], [-18, -6], [-34, -6]];
      poly(x, s, "#3a0208", "#3a0208", 13); poly(x, s, null, lin(x, -44, 46, "#fff3b0", "#ffc83a", "#b06a00"), 8); poly(x, s, lin(x, -40, 42, "#ff8a8a", "#e01830", "#7a0414"));
      x.fillStyle = "rgba(255,255,255,.55)"; x.beginPath(); x.moveTo(-31, -37); x.lineTo(35, -37); x.lineTo(35, -32); x.lineTo(-31, -30); x.fill();
    },
    (x) => { // изумруд
      const o = [[-22, -45], [22, -45], [37, -29], [37, 29], [22, 45], [-22, 45], [-37, 29], [-37, -29]], n = o.map((p) => [p[0] * 0.56, p[1] * 0.62]), f = ["#e0fff0", "#7ff0bd", "#0f9f6e", "#065f46", "#034c38", "#06734f", "#1fc48a", "#a7ffd9"];
      o.forEach((p, i) => { const j = (i + 1) % 8; poly(x, [p, o[j], n[j], n[i]], f[i]); });
      poly(x, n, lin(x, -28, 28, "#8dfccb", "#1fcf92", "#06855c")); poly(x, o, null, "#02291e", 3);
      x.save(); x.beginPath(); n.forEach((p, i) => (i ? x.lineTo(p[0], p[1]) : x.moveTo(p[0], p[1]))); x.clip(); x.fillStyle = "rgba(255,255,255,.4)"; x.beginPath(); x.moveTo(-26, 6); x.lineTo(4, -32); x.lineTo(14, -32); x.lineTo(-26, 20); x.fill(); x.restore();
      x.fillStyle = "#fff"; x.beginPath(); x.moveTo(24, -44); x.quadraticCurveTo(26, -34, 36, -32); x.quadraticCurveTo(26, -30, 24, -20); x.quadraticCurveTo(22, -30, 12, -32); x.quadraticCurveTo(22, -34, 24, -44); x.fill();
    },
    (x) => { if (wildImg) x.drawImage(wildImg, -40, -53, 80, 90); ribbon(x, "ВАЙЛД", "#10b981", "#065f46"); }, // Чихнёнок
    (x) => { // подарок
      poly(x, [[-33, -12], [33, -12], [30, 34], [-30, 34]], lin(x, -12, 34, "#b45cff", "#5b189c"), "#2a0750", 2.5); poly(x, [[-38, -26], [38, -26], [38, -10], [-38, -10]], lin(x, -26, -10, "#d69aff", "#8b34d8"), "#2a0750", 2.5);
      x.fillStyle = "#ffd34f"; x.fillRect(-8, -26, 16, 60); x.strokeStyle = "#a86b00"; x.lineWidth = 2;
      [-1, 1].forEach((s) => { x.fillStyle = "#ffd34f"; x.beginPath(); x.moveTo(0, -27); x.bezierCurveTo(s * 10, -54, s * 36, -52, s * 28, -36); x.bezierCurveTo(s * 24, -27, s * 10, -26, 0, -27); x.fill(); x.stroke(); });
      ribbon(x, "БОНУС", "#ff9f1c", "#c2410c");
    }
  ];
  let cache = {};
  function sprite(id, s, blur) {
    const k = id + (blur ? "b" : "") + s; if (cache[k]) return cache[k];
    const d = cv.dpr, q = document.createElement("canvas"); q.width = q.height = Math.ceil(s * d);
    const x = q.getContext("2d");
    if (blur) { const base = sprite(id, s); for (let i = -4; i <= 4; i++) { x.globalAlpha = 0.17; x.drawImage(base, 0, i * s * 0.045 * d); } }
    else { x.scale((s * d) / 112, (s * d) / 112); x.translate(56, 56); if (id > 3 && id < 7) { const h = x.createRadialGradient(0, 0, 10, 0, 0, 54), col = ["", "", "", "", "168,85,247", "255,60,60", "52,211,153"][id]; h.addColorStop(0, "rgba(" + col + ",.55)"); h.addColorStop(1, "rgba(" + col + ",0)"); x.fillStyle = h; x.fillRect(-56, -56, 112, 112); } DRAW[id](x); }
    return (cache[k] = q);
  }
  function payTable() {
    const ic = (i) => '<img src="' + sprite(i, 40).toDataURL() + '" alt="">';
    return "<h4>Выплаты ×3 · ×4 · ×5</h4>" + [6, 5, 4, 3, 2, 1, 0].map((i) => "<div>" + ic(i) + "<span>" + PAY[i].map((p) => (p / 10 < 1 ? p / 10 : num(p / 10))).join(" · ") + "</span></div>").join("") + "<div>" + ic(8) + "<span>3 подарка — фриспины ×2</span></div>";
  }

  // ---------- Слот ----------
  let cell = 100, gx = 0, gy = 0, barH = 90, frame = null, free = null;
  const reels = STRIPS.map((s) => ({ s, x: Math.floor(rand(s.length)), st: "idle", hit: 0 }));
  const at = (r, i) => r.s[((Math.floor(i) % r.s.length) + r.s.length) % r.s.length];
  let grid = null, wins = [], winT = 0, won = 0, wonShown = 0, hot = -1, big = null;
  const drops = [];
  function layout() {
    const W = cv.w, H = cv.h; if (!W) return;
    barH = bar.offsetHeight;
    const side = g.phone ? 0 : Math.min(230, W * 0.2);
    const top = g.phone ? 104 : 52, bot = g.phone ? bar.offsetHeight + 118 : bar.offsetHeight + 12;
    cell = Math.floor(Math.min((W - side * 2 - 44) / 5, (H - top - bot - 40) / 3, 132));
    gx = Math.round((W - cell * 5) / 2); gy = Math.round(top + 18 + Math.max(0, H - top - bot - 40 - cell * 3) * (g.phone ? 0.3 : 0.5));
    cache = {}; paintFrame(); place();
  }
  function place() {
    const y = gy + cell * 3 + 34;
    pal.style.cssText = g.phone ? "left:12px;right:12px;top:" + y + "px" : "left:14px;width:" + (gx - 46) + "px;bottom:" + (bar.offsetHeight + 12) + "px";
    info.style.cssText = g.phone ? "" : "right:14px;width:" + (gx - 52) + "px;top:58px";
  }
  function paintFrame() {
    const W = cv.w, H = cv.h, d = cv.dpr; frame = document.createElement("canvas"); frame.width = cv.el.width; frame.height = cv.el.height;
    const x = frame.getContext("2d"); x.scale(d, d);
    const bg = x.createRadialGradient(W / 2, H * 0.3, 40, W / 2, H * 0.45, Math.max(W, H) * 0.75); bg.addColorStop(0, "#0d5a43"); bg.addColorStop(0.45, "#12263a"); bg.addColorStop(1, "#0b0618"); x.fillStyle = bg; x.fillRect(0, 0, W, H);
    // лучи и огоньки зала
    x.globalCompositeOperation = "lighter";
    for (let i = 0; i < 14; i++) { const a = (i / 14) * 6.283; x.fillStyle = i % 2 ? "rgba(52,211,153,.045)" : "rgba(168,85,247,.06)"; x.beginPath(); x.moveTo(W / 2, H * 0.38); x.lineTo(W / 2 + Math.cos(a) * W, H * 0.38 + Math.sin(a) * W); x.lineTo(W / 2 + Math.cos(a + 0.24) * W, H * 0.38 + Math.sin(a + 0.24) * W); x.fill(); }
    for (let i = 0; i < 26; i++) { const r = rand(6, 26), px = rand(W), py = rand(H), k = x.createRadialGradient(px, py, 0, px, py, r), q = pick(["52,211,153", "192,132,252", "255,214,120"]); k.addColorStop(0, "rgba(" + q + ",.22)"); k.addColorStop(0.7, "rgba(" + q + ",.12)"); k.addColorStop(1, "rgba(" + q + ",0)"); x.fillStyle = k; x.fillRect(px - r, py - r, r * 2, r * 2); }
    x.globalCompositeOperation = "source-over";
    if (mode !== "slot") return;
    const b = 18, X = gx - b, Y = gy - b, w = cell * 5 + b * 2, h = cell * 3 + b * 2;
    x.shadowColor = "rgba(0,0,0,.6)"; x.shadowBlur = 34; x.shadowOffsetY = 12;
    const gold = x.createLinearGradient(X, Y, X + w, Y + h); ["#7a4b00", "#ffe9a3", "#c98a12", "#fff3c4", "#a86600", "#ffd978", "#6b3f00"].forEach((q, i) => gold.addColorStop(i / 6, q));
    x.fillStyle = gold; rr(x, X - 5, Y - 5, w + 10, h + 10, 24); x.fill();
    x.shadowColor = "transparent"; x.fillStyle = lin(x, Y, Y + h, "#1c0b36", "#0d3b2e"); rr(x, X, Y, w, h, 20); x.fill();
    for (let i = 0; i < 5; i++) { x.fillStyle = lin(x, gy, gy + cell * 3, "#04120e", "#154a39", "#1b5b47", "#154a39", "#04120e"); rr(x, gx + i * cell + 2, gy, cell - 4, cell * 3, 8); x.fill(); }
    // вывеска
    const pw = Math.min(330, w * 0.72), px = W / 2 - pw / 2, py = Y - 40;
    x.fillStyle = gold; rr(x, px - 3, py - 3, pw + 6, 48, 16); x.fill(); x.fillStyle = lin(x, py, py + 42, "#0b6b4d", "#04281d"); rr(x, px, py, pw, 42, 14); x.fill();
    x.font = "900 " + Math.min(27, pw / 9.5) + "px Raleway, Montserrat, sans-serif"; x.textAlign = "center"; x.textBaseline = "middle"; x.shadowColor = "#34ffb0"; x.shadowBlur = 16; x.fillStyle = "#eafff6"; for (let i = 0; i < 2; i++) x.fillText("И З У М Р У Д", W / 2, py + 23); x.shadowBlur = 0;
  }
  function rr(x, a, b, w, h, r) { x.beginPath(); if (x.roundRect) x.roundRect(a, b, w, h, r); else x.rect(a, b, w, h); }

  function go() {
    if (big) { big.t = 99; return; }
    if (mode === "rocket") return launch();
    if (busy) { reels.forEach((r) => { if (r.st === "spin") r.T = Math.min(r.T, r.t + 0.05 + reels.indexOf(r) * 0.05); }); return; }
    spin();
  }
  function spin() {
    const b = free ? free.bet : cost();
    if (!free) {
      if (st.bal < 10) { stopAuto(); return broke(); }
      if (st.bal < b) { stopAuto(); while (st.bet > 0 && BETS[st.bet] > st.bal) st.bet--; allin = 0; ui(); say("Ставку снизил. Стратегия!", "wow"); if (st.bal < bet()) return broke(); return; }
      st.bal -= b; st.spins++;
    } else free.left--;
    busy = true; canRisk = false; bRisk.hidden = true; wins = []; won = 0; wonShown = 0; hot = -1; spinBet = b;
    grid = reels.map((r) => { r.goal = Math.floor(rand(r.s.length)); return [at(r, r.goal), at(r, r.goal + 1), at(r, r.goal + 2)]; });
    // два подарка уже выпали — последние барабаны крутятся дольше: вдруг бонус
    let sc = 0;
    reels.forEach((r, i) => { r.st = "spin"; r.t = 0; r.from = r.x; r.T = 0.75 + i * 0.27; r.long = false; if (sc >= 2) { r.long = true; r.T = reels[i - 1].T + 1.25; } sc += grid[i].filter((s) => s === 8).length; });
    snd.noise({ f: 700, f2: 2400, t: 0.25, v: 0.12 });
    if (Math.random() < 0.3) say(SAY.idle, "wow", 2);
    keep(); ui();
  }
  let spinBet = 0, canRisk = false;
  function evaluate() {
    const out = []; let sum = 0;
    LINES.forEach((l, li) => {
      const row = l.map((y, i) => grid[i][y]); let a = row.find((s) => s !== 7); if (a === undefined) a = 6;
      if (a === 8) return;
      let n = 0; while (n < 5 && (row[n] === a || row[n] === 7)) n++;
      if (n >= 3) { const p = PAY[a][n - 3] * spinBet / 10 * (free ? 2 : 1); sum += p; out.push({ li, n, a, p }); }
    });
    const gifts = []; grid.forEach((col, i) => col.forEach((s, y) => { if (s === 8) gifts.push([i, y]); }));
    return { out, sum: Math.round(sum), gifts };
  }
  function landed() {
    const r = evaluate(), k = r.sum / spinBet; wins = r.out; winT = 0; won = r.sum; hot = -1;
    if (free) free.win += won; else st.bal += won;
    st.best = Math.max(st.best, k); busy = false;
    const bonus = r.gifts.length >= 3;
    if (bonus) wins.push({ gifts: r.gifts, p: 0, li: -1 });
    if (won) {
      if (k >= 10) { startBig(won, k); say(SAY.big, "love", 5); }
      else { snd.chord(k >= 4 ? [659, 784, 988, 1319] : [659, 880], { t: 0.24, v: 0.12, type: "triangle", step: 0.08 }); say(SAY.win, "laugh"); }
    } else if (!bonus && Math.random() < 0.4) say(SAY.lose, "sad", 2.4);
    keep(); ui();
    if (bonus) {
      say(SAY.bonus, "wow", 4); snd.win();
      g.after(1.6, () => { if (free) { free.left += 5; free.all += 5; g.toast("Ещё 5 фриспинов!"); } else { free = { left: 8 + (r.gifts.length - 3) * 4, all: 8 + (r.gifts.length - 3) * 4, win: 0, bet: spinBet }; g.toast("Фриспины: " + free.left + ". Все выигрыши ×2", 3); g.party(cv.w / 2, gy + cell * 1.5, 80, ["🎁", "🎁", "💚"]); } ui(); g.after(1.4, next); });
      return;
    }
    canRisk = won > 0 && !free && k < 200 && !auto;
    if (canRisk) bRisk.innerHTML = "Удвоить " + num(won) + "?";
    if (allin) { allin = 0; ui(); }
    next();
  }
  function next() {
    if (busy || big) return;
    bRisk.hidden = !canRisk || !!free;
    if (free) {
      if (free.left > 0) { g.after(won ? 1.1 : 0.45, () => { if (!busy && free) spin(); }); return; }
      const f = free; free = null; st.bal += f.win; st.best = Math.max(st.best, f.win / f.bet); keep(); ui(); snd.win();
      g.screen({ title: f.win ? "Бонуска принесла " + num(f.win) : "Бонуска… пустая", text: f.win / f.bet >= 20 ? "Вот это занос! Скрин делай." : f.win ? "Копейка к копейке." : "Казино передаёт привет.", stats: [["×" + (f.win / f.bet).toFixed(1), "от ставки"], [f.all, "фриспинов"]], buttons: [["Забрать", () => { if (auto) go(); }, "main"]] });
      if (f.win) g.party(undefined, undefined, 90, ["💚", "💎", "🎁"]);
      return;
    }
    if (st.bal < 10) { stopAuto(); g.after(0.9, broke); }
    else if (auto) g.after(won ? 1.2 : 0.35, () => { if (auto && !busy && mode === "slot") spin(); });
  }
  function stopAuto() { auto = false; bAuto.classList.remove("on"); }

  // ---------- Додеп ----------
  function broke() {
    say(SAY.broke, "cry", 5); snd.lose();
    g.screen({ top: '<div class="zk-big">' + g.chih({ mood: "cry", hat: "crown", seed: 6 }) + "</div>", title: "Баланс пуст", text: "Но мы-то знаем, что делать.", buttons: [["ДОДЕП +1 000", () => deposit(), "main zk-huge"]] });
  }
  function deposit() {
    st.dep++; st.bal += 1000; keep(); ui(); snd.coin(); snd.chord([784, 988, 1319], { t: 0.3, v: 0.12, type: "triangle", step: 0.07, at: 0.12 });
    for (let i = 0; i < 26; i++) drops.push({ x: rand(cv.w), y: rand(-220, -20), v: rand(260, 460), r: rand(6.3), s: rand(16, 30), life: 3 });
    say(DEPS[Math.min(st.dep, DEPS.length) - 1], st.dep % 3 ? "love" : "cool", 4.5);
    if (st.dep % 5 === 0) g.toast("Додеп №" + st.dep + ". Настоящее казино забрало бы уже " + num(st.dep * 1000) + ". Хорошо, что это игра 😉", 5);
  }

  // ---------- Удвоение ----------
  function risk() {
    if (!won || busy) return;
    const sum = won; bRisk.hidden = true; if (st.bal < sum) return;
    st.bal -= sum; keep(); ui();
    const s = g.screen({ title: "Удвоить " + num(sum) + "?", text: "Угадай, какой камень под карточкой.", html: '<div class="zk-card"><i></i></div>', buttons: [[GEM + " Изумруд", () => flip(0), "main", "keep"], ["Аметист 💜", () => flip(1), "zk-vio", "keep"], ["Забрать", () => { st.bal += sum; keep(); ui(); }]] });
    let done = false;
    function flip(want) {
      if (done) return; done = true;
      const is = Math.random() < 0.5 ? 0 : 1, card = s.querySelector(".zk-card"); card.querySelector("i").innerHTML = '<img alt="" src="' + sprite(is ? 4 : 6, 110).toDataURL() + '">'; card.classList.add("flip"); snd.whoosh();
      s.querySelectorAll(".g-btn").forEach((b) => (b.disabled = true));
      g.after(0.9, () => {
        g.closeScreen();
        if (is === want) { won = sum * 2; st.bal += won; snd.win(); say("УДВОИЛ! Ещё разок?", "love"); if (won / spinBet < 500) { bRisk.hidden = false; bRisk.innerHTML = "Удвоить " + num(won) + "?"; } g.party(undefined, undefined, 50, ["💚", "💚"]); wonShown = won; }
        else { won = 0; snd.lose(); say("Зато как красиво проиграл", "cry"); if (st.bal < 10) g.after(1, broke); }
        keep(); ui();
      });
    }
  }

  // ---------- Большой занос ----------
  function startBig(sum, k) {
    big = { sum, k, t: 0, title: k >= 60 ? "МАКСВИН!!!" : k >= 25 ? "ЖЁСТКИЙ ЗАНОС!" : "ЗАНОС!", dur: k >= 25 ? 4.6 : 3 };
    snd.win(); [0.9, 1.5, 2.1].forEach((t, i) => snd.chord([523 * (1 + i * 0.12), 784 * (1 + i * 0.12), 1047 * (1 + i * 0.12)], { t: 0.5, v: 0.1, type: "triangle", at: t }));
    g.party(cv.w / 2, gy + cell, 90, ["💚", "💎", "🤑", "🎉"]);
    for (let i = 0; i < 60; i++) drops.push({ x: rand(cv.w), y: rand(-900, -20), v: rand(300, 560), r: rand(6.3), s: rand(18, 38), life: 5 });
  }

  // ---------- Ракета ----------
  const rk = { st: "idle", t: 0, m: 1, crash: 2, bet: 0, took: 0, hist: g.load("rockets", [1.42, 3.05, 1.08, 12.6, 2.2]), parts: [], stars: Array.from({ length: 90 }, () => [Math.random(), Math.random(), rand(0.3, 1)]), shake: 0 };
  function launch() {
    if (rk.st === "fly") {
      if (rk.took) return;
      rk.took = rk.m; const sum = Math.floor(rk.bet * rk.m); st.bal += sum; st.best = Math.max(st.best, rk.m); snd.coin(); snd.ok(); say(SAY.cash, "cool"); rk.pop = { t: 0, s: "+" + num(sum) }; g.party(cv.w * 0.5, cv.h * 0.5, 36, ["💚"]); keep(); ui(); return;
    }
    if (rk.st === "boom" && rk.t < 0.5) return;
    if (st.bal < 10) return broke();
    if (st.bal < cost()) { while (st.bet > 0 && BETS[st.bet] > st.bal) st.bet--; allin = 0; ui(); if (st.bal < bet()) return broke(); return; }
    rk.bet = cost(); allin = 0; st.bal -= rk.bet; st.spins++; rk.st = "fly"; rk.t = 0; rk.m = 1; rk.took = 0; rk.pop = null; rk.beep = 0;
    rk.crash = clamp(0.97 / (1 - Math.random()), 1, 1000); snd.noise({ f: 200, f2: 1400, t: 1, v: 0.3, a: 0.3, type: "lowpass" }); keep(); ui();
  }
  function boom() {
    rk.st = "boom"; rk.t = 0; rk.m = rk.crash; rk.hist.unshift(rk.crash); rk.hist.length = Math.min(rk.hist.length, 10); g.save("rockets", rk.hist); rk.shake = 1;
    snd.noise({ f: 900, f2: 60, t: 0.9, v: 0.6, type: "lowpass" }); snd.tone({ f: 120, f2: 30, t: 0.6, v: 0.5 });
    for (let i = 0; i < 70; i++) { const a = rand(6.3), v = rand(40, 340); rk.parts.push({ x: rk.x, y: rk.y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, l: 1, c: pick(["#ffd34f", "#ff7a2f", "#ff3d3d", "#ffffff", "#34d399"]) }); }
    if (!rk.took) { say(SAY.boom, "cry"); if (st.bal < 10) g.after(1.4, broke); } else if (rk.crash > rk.took * 2.5) say("Мог бы дождаться ×" + rk.crash.toFixed(1), "sad"); ui();
  }
  function tab(m) {
    if (busy || free || rk.st === "fly") { g.toast("Сначала доиграй"); return; }
    mode = m; bRisk.hidden = true; wins = []; stopAuto(); paintFrame(); ui(); say(m === "rocket" ? "Забери, пока не улетела!" : SAY.idle, "wow");
  }

  // ---------- Кадр ----------
  let bulbs = 0;
  function drawSlot(dt) {
    const ease = (u) => 1 + 2.1 * Math.pow(u - 1, 3) + 1.1 * Math.pow(u - 1, 2);
    reels.forEach((r, i) => {
      if (r.st === "idle") return;
      r.t += dt;
      if (r.st === "spin") {
        r.x = r.t < 0.12 ? r.from + 0.3 * Math.sin((r.t / 0.12) * 1.57) : r.x - 23 * dt;
        if (Math.floor(r.x) !== r.last) { r.last = Math.floor(r.x); if (i === reels.findIndex((q) => q.st === "spin") && r.last % 2 === 0) snd.tick(r.long ? 1.5 + (r.t - 1) * 0.35 : 0.8); }
        if (r.t >= r.T) { r.st = "stop"; r.t = 0; r.hit = 0; }
        if (r.long && reels.slice(0, i).every((q) => q.st === "idle")) hot = i;
      } else {
        const u = Math.min(1, r.t / 0.44); r.x = r.goal + 3 * (1 - ease(u));
        if (!r.hit && u > 0.45) { r.hit = 1; snd.tone({ f: 150, f2: 60, t: 0.09, v: 0.32 }); snd.noise({ f: 1800, t: 0.04, v: 0.16 }); const n = grid.slice(0, i + 1).reduce((a, q) => a + q.filter((s) => s === 8).length, 0); if (grid[i].indexOf(8) > -1) snd.chord([700 + n * 160, 1050 + n * 240], { t: 0.3, v: 0.15, type: "triangle", step: 0.05 }); }
        if (u >= 1) { r.st = "idle"; r.x = r.goal; if (hot === i) hot = -1; if (reels.every((q) => q.st === "idle")) landed(); }
      }
    });
    winT += dt;
    const lit = {}, cyc = wins.length ? Math.floor(winT / 1.1) % (wins.length + 1) : 0;
    wins.forEach((w, i) => { if (cyc && cyc !== i + 1) return; if (w.gifts) w.gifts.forEach((q) => (lit[q[0] + "," + q[1]] = 1)); else for (let k = 0; k < w.n; k++) lit[k + "," + LINES[w.li][k]] = 1; });
    const any = wins.length && !busy;
    c.save(); c.beginPath(); c.rect(gx - 2, gy, cell * 5 + 4, cell * 3); c.clip();
    reels.forEach((r, i) => {
      const base = Math.floor(r.x), fr = r.x - base, fast = r.st === "spin" && r.t > 0.12, X = gx + i * cell;
      for (let k = -1; k < 4; k++) {
        const y = gy + (k - fr) * cell, row = k, on = any && lit[i + "," + row], s = on ? cell * (0.94 + 0.07 * Math.sin(g.t * 9)) : cell * 0.94;
        if (y > gy + cell * 3 || y < gy - cell) continue;
        if (any && !on) c.globalAlpha = 0.34;
        if (on) { const h = c.createRadialGradient(X + cell / 2, y + cell / 2, 4, X + cell / 2, y + cell / 2, cell * 0.66); h.addColorStop(0, "rgba(255,236,150,.6)"); h.addColorStop(1, "rgba(255,236,150,0)"); c.fillStyle = h; c.fillRect(X, y, cell, cell); }
        c.drawImage(sprite(at(r, base + k), Math.round(cell * 0.94), fast), X + (cell - s) / 2, y + (cell - s) / 2, s, s); c.globalAlpha = 1;
      }
      if (hot === i) { c.strokeStyle = "rgba(255,226,122," + (0.6 + 0.4 * Math.sin(g.t * 16)) + ")"; c.lineWidth = 5; rr(c, X + 3, gy + 2, cell - 6, cell * 3 - 4, 8); c.stroke(); }
    });
    // тень сверху и снизу: барабан выглядит круглым
    const sh = c.createLinearGradient(0, gy, 0, gy + cell * 3); sh.addColorStop(0, "rgba(0,0,0,.62)"); sh.addColorStop(0.17, "rgba(0,0,0,0)"); sh.addColorStop(0.83, "rgba(0,0,0,0)"); sh.addColorStop(1, "rgba(0,0,0,.62)"); c.fillStyle = sh; c.fillRect(gx, gy, cell * 5, cell * 3);
    c.restore();
    if (any) wins.forEach((w, i) => {
      if (w.li < 0 || (cyc && cyc !== i + 1)) return;
      c.lineJoin = c.lineCap = "round"; c.beginPath(); LINES[w.li].forEach((y, k) => { const X = gx + (k + 0.5) * cell, Y = gy + (y + 0.5) * cell; k ? c.lineTo(X, Y) : (c.moveTo(gx - 6, Y), c.lineTo(X, Y)); }); c.lineTo(gx + cell * 5 + 6, gy + (LINES[w.li][4] + 0.5) * cell);
      c.strokeStyle = "rgba(0,0,0,.55)"; c.lineWidth = 8; c.stroke(); c.strokeStyle = LCOL[w.li]; c.lineWidth = 4; c.stroke();
    });
    // лампочки по рамке
    bulbs += dt * (busy ? 14 : any ? 9 : 3);
    const b = 9, X0 = gx - b, Y0 = gy - b, w = cell * 5 + b * 2, h = cell * 3 + b * 2, per = 2 * (w + h), n = Math.round(per / 25);
    for (let i = 0; i < n; i++) {
      let q = (i / n) * per, x, y; if (q < w) { x = X0 + q; y = Y0; } else if ((q -= w) < h) { x = X0 + w; y = Y0 + q; } else if ((q -= h) < w) { x = X0 + w - q; y = Y0 + h; } else { x = X0; y = Y0 + h - (q - w); }
      const on = any ? (Math.floor(bulbs) + i) % 2 === 0 : (i + Math.floor(bulbs)) % 4 < 2;
      if (on) { c.fillStyle = free ? "rgba(216,140,255,.4)" : "rgba(255,220,120,.4)"; c.beginPath(); c.arc(x, y, 7.5, 0, 6.3); c.fill(); }
      c.fillStyle = on ? (free ? "#f3dcff" : "#fff6cf") : "#7a5a1c"; c.beginPath(); c.arc(x, y, 3.4, 0, 6.3); c.fill();
    }
    // табло под барабанами
    if (won && wonShown < won) wonShown = Math.min(won, wonShown + Math.max(1, won * dt * (big ? 0.45 : 1.6)));
    const text = free && !won ? "ФРИСПИНЫ: " + free.left + "   ВЫИГРЫШ: " + num(free.win) : won ? "ВЫИГРЫШ " + num(wonShown) + (free ? "   (×2)" : "") : busy ? "УДАЧИ!" : "10 ЛИНИЙ · СТАВЬ И КРУТИ";
    const ty = gy + cell * 3 + 19; c.font = "800 " + (g.phone ? 13 : 15) + "px Montserrat, sans-serif"; c.textAlign = "center"; c.textBaseline = "middle"; const tw = c.measureText(text).width + 40;
    c.fillStyle = "#04140f"; rr(c, cv.w / 2 - tw / 2, ty - 14, tw, 29, 14); c.fill(); c.strokeStyle = "#ffd978"; c.lineWidth = 2; c.stroke(); c.fillStyle = won ? "#ffe9a3" : "#9ff5cf"; c.fillText(text, cv.w / 2, ty + 1);
  }
  function drawBig(dt) {
    big.t += dt; const u = Math.min(1, big.t / 0.4), W = cv.w, cy = gy + cell * 1.45;
    c.fillStyle = "rgba(3,8,14," + 0.62 * u + ")"; c.fillRect(0, 0, W, cv.h);
    c.save(); c.translate(W / 2, cy); c.globalCompositeOperation = "lighter"; c.rotate(big.t * 0.35);
    for (let i = 0; i < 16; i++) { c.rotate(0.3927); const k = c.createLinearGradient(0, 0, W * 0.5, 0); k.addColorStop(0, "rgba(255,226,122,.34)"); k.addColorStop(1, "rgba(52,211,153,0)"); c.fillStyle = k; c.beginPath(); c.moveTo(0, 0); c.lineTo(W * 0.5, -W * 0.045); c.lineTo(W * 0.5, W * 0.045); c.fill(); }
    c.restore();
    c.save(); c.translate(W / 2, cy); const s = (1 + 2.2 * Math.pow(1 - u, 3)) * (1 + 0.03 * Math.sin(big.t * 9)); c.scale(s, s); c.textAlign = "center"; c.textBaseline = "middle"; c.lineJoin = "round";
    let f = Math.min(66, W / 8.2); c.font = "900 " + f + "px Raleway, Montserrat, sans-serif"; const mw = c.measureText(big.title).width; if (mw > W * 0.86) { f *= (W * 0.86) / mw; c.font = "900 " + f + "px Raleway, Montserrat, sans-serif"; }
    c.lineWidth = f * 0.24; c.strokeStyle = "#12062a"; c.strokeText(big.title, 0, -f * 0.62); c.fillStyle = lin(c, -f * 1.1, -f * 0.1, "#fffbe0", "#ffd34f", "#e08a00"); c.fillText(big.title, 0, -f * 0.62);
    c.font = "900 " + f * 0.86 + "px Montserrat, sans-serif"; c.strokeText(num(wonShown), 0, f * 0.5); c.fillStyle = "#b9ffe0"; c.fillText(num(wonShown), 0, f * 0.5);
    c.font = "800 " + f * 0.32 + "px Montserrat, sans-serif"; c.lineWidth = 6; const kt = "×" + (big.k >= 100 ? num(big.k) : big.k.toFixed(1)) + " от ставки"; c.strokeText(kt, 0, f * 1.22); c.fillStyle = "#fff"; c.fillText(kt, 0, f * 1.22); c.restore();
    if (Math.floor(big.t * 14) !== Math.floor((big.t - dt) * 14) && wonShown < won) snd.tick(1 + big.t * 0.35);
    if (big.t > big.dur) { big = null; wonShown = won; next(); }
  }
  function drawRocket(dt) {
    const W = cv.w, H = cv.h - barH - (g.phone ? 118 : 0), x0 = g.phone ? 12 : 190, y0 = H - 34; rk.t += dt; rk.shake = Math.max(0, rk.shake - dt * 2.2);
    if (rk.st === "fly") { rk.m = Math.exp(0.13 * Math.pow(rk.t, 1.14)); if (rk.m >= rk.crash) boom(); else { rk.beep -= dt; if (rk.beep <= 0) { rk.beep = Math.max(0.07, 0.3 - rk.t * 0.012); snd.tone({ f: 300 + Math.min(900, rk.m * 70), t: 0.06, v: 0.05, type: "triangle" }); } if (!rk.took) bGo.querySelector("b").textContent = num(rk.bet * rk.m); } }
    c.save(); if (rk.shake) c.translate(rand(-9, 9) * rk.shake, rand(-9, 9) * rk.shake);
    const sky = c.createLinearGradient(0, 0, 0, H); sky.addColorStop(0, "rgba(28,10,60,.55)"); sky.addColorStop(1, "rgba(6,40,34,.2)"); c.fillStyle = sky; c.fillRect(0, 0, W, cv.h);
    const sp = rk.st === "fly" ? Math.min(0.34, 0.05 + rk.t * 0.02) : 0.006;
    c.fillStyle = "#fff"; rk.stars.forEach((s) => { s[0] -= sp * dt * s[2]; s[1] += sp * 0.6 * dt * s[2]; if (s[0] < 0) { s[0] = 1; s[1] = Math.random(); } if (s[1] > 1) { s[1] = 0; s[0] = Math.random(); } c.globalAlpha = s[2] * 0.8; c.fillRect(s[0] * W, s[1] * H, s[2] * 2.2 * (1 + sp * 9), s[2] * 1.7); }); c.globalAlpha = 1;
    c.strokeStyle = "rgba(255,255,255,.07)"; c.lineWidth = 1; c.beginPath(); for (let i = 1; i < 6; i++) { c.moveTo(0, (H * i) / 6); c.lineTo(W, (H * i) / 6); c.moveTo((W * i) / 6, 0); c.lineTo((W * i) / 6, H); } c.stroke();
    const p = rk.st === "idle" ? 0 : rk.st === "fly" ? 1 - Math.exp(-rk.t * 0.34) : rk.p || 0; if (rk.st === "fly") rk.p = p;
    const X = (q) => x0 + 24 + (W * (g.phone ? 0.8 : 0.76) - x0) * q, Y = (q) => y0 - 14 - (y0 - H * 0.3) * Math.pow(q, 2.1);
    if (rk.st !== "idle") {
      c.beginPath(); c.moveTo(X(0), Y(0)); for (let i = 1; i <= 40; i++) c.lineTo(X((p * i) / 40), Y((p * i) / 40)); const col = rk.st === "boom" ? "255,80,80" : "52,255,176";
      c.strokeStyle = "rgba(" + col + ",.25)"; c.lineWidth = 14; c.lineCap = "round"; c.stroke(); c.strokeStyle = "rgb(" + col + ")"; c.lineWidth = 5; c.stroke();
      c.lineTo(X(p), y0); c.lineTo(X(0), y0); const fl = c.createLinearGradient(0, H * 0.2, 0, y0); fl.addColorStop(0, "rgba(" + col + ",.34)"); fl.addColorStop(1, "rgba(" + col + ",0)"); c.fillStyle = fl; c.fill();
    }
    rk.x = X(p); rk.y = Y(p);
    if (rk.st !== "boom") {
      const ang = rk.st === "idle" ? 0 : Math.atan2(Y(p + 0.01) - Y(p), X(p + 0.01) - X(p)) + 1.57, k = g.phone ? 0.72 : 1; c.save(); c.translate(rk.x, rk.y - (rk.st === "idle" ? 24 * k : 0) + Math.sin(g.t * 30) * (rk.st === "fly" ? 1.3 : 0)); c.rotate(ang); c.scale(k, k);
      if (rk.st === "fly") { c.globalCompositeOperation = "lighter"; for (let i = 0; i < 3; i++) { const L = rand(38, 74) + i * 8, q = c.createLinearGradient(0, 26, 0, 26 + L); q.addColorStop(0, ["#fff", "#ffe27a", "#34ffb0"][i]); q.addColorStop(1, "rgba(52,255,176,0)"); c.fillStyle = q; c.beginPath(); c.moveTo(-9 + i * 2, 26); c.quadraticCurveTo(rand(-5, 5), 26 + L * 1.1, 9 - i * 2, 26); c.fill(); } c.globalCompositeOperation = "source-over"; }
      c.fillStyle = lin(c, 0, 34, "#c084fc", "#6b21a8"); [-1, 1].forEach((s) => { c.beginPath(); c.moveTo(s * 15, 4); c.quadraticCurveTo(s * 34, 14, s * 30, 36); c.lineTo(s * 13, 26); c.fill(); });
      const bd = c.createLinearGradient(-19, 0, 19, 0); bd.addColorStop(0, "#aebfd6"); bd.addColorStop(0.35, "#fff"); bd.addColorStop(1, "#8d9dba"); c.fillStyle = bd; c.beginPath(); c.moveTo(0, -56); c.bezierCurveTo(24, -28, 21, 10, 14, 28); c.lineTo(-14, 28); c.bezierCurveTo(-21, 10, -24, -28, 0, -56); c.fill();
      c.fillStyle = lin(c, -56, -26, "#6ee7b7", "#059669"); c.beginPath(); c.moveTo(0, -56); c.bezierCurveTo(10, -44, 15, -36, 17.5, -27); c.quadraticCurveTo(0, -21, -17.5, -27); c.bezierCurveTo(-15, -36, -10, -44, 0, -56); c.fill();
      c.fillStyle = "#123"; c.beginPath(); c.arc(0, -6, 13, 0, 6.3); c.fill(); c.save(); c.beginPath(); c.arc(0, -6, 11, 0, 6.3); c.fillStyle = "#7dd3fc"; c.fill(); c.clip(); if (wildImg) c.drawImage(wildImg, -14, -23, 28, 31.6); c.restore(); c.restore();
    }
    for (let i = rk.parts.length - 1; i >= 0; i--) { const q = rk.parts[i]; q.l -= dt * 0.9; if (q.l <= 0) { rk.parts.splice(i, 1); continue; } q.x += q.vx * dt; q.y += q.vy * dt; q.vy += 160 * dt; c.globalAlpha = q.l; c.fillStyle = q.c; c.beginPath(); c.arc(q.x, q.y, 5 * q.l + 1, 0, 6.3); c.fill(); } c.globalAlpha = 1;
    const f = Math.min(92, W / 6), cx = W * (g.phone ? 0.5 : 0.42), cy = Math.max(H * 0.36, 96); c.textAlign = "center"; c.textBaseline = "middle"; c.font = "900 " + f + "px Montserrat, sans-serif"; c.lineJoin = "round";
    const t = rk.st === "idle" ? "×1.00" : "×" + rk.m.toFixed(2); c.lineWidth = 12; c.strokeStyle = "rgba(6,4,20,.75)"; c.strokeText(t, cx, cy); c.fillStyle = rk.st === "boom" ? "#ff5b5b" : rk.m >= 10 ? "#ffd34f" : rk.m >= 2 ? "#7dffc8" : "#fff"; c.fillText(t, cx, cy);
    c.font = "700 " + (g.phone ? 14 : 17) + "px Montserrat, sans-serif"; c.fillStyle = "#d6fff0"; c.fillText(rk.st === "boom" ? (rk.took ? "Забрал на ×" + rk.took.toFixed(2) : "Улетела без тебя") : rk.st === "idle" ? (g.phone ? "Забери до взрыва!" : "Жми «Пуск» и забери выигрыш до взрыва") : rk.took ? "Забрал ×" + rk.took.toFixed(2) + ", а она всё летит…" : (g.phone ? "Терпи… или забирай" : "Чем дольше ждёшь, тем больше… или ноль"), cx, cy + f * 0.72);
    if (rk.pop) { rk.pop.t += dt; if (rk.pop.t < 1.4) { c.globalAlpha = 1 - rk.pop.t / 1.4; c.font = "900 " + f * 0.5 + "px Montserrat, sans-serif"; c.fillStyle = "#ffe27a"; c.fillText(rk.pop.s, cx, cy - f * 0.8 - rk.pop.t * 40); c.globalAlpha = 1; } }
    c.restore();
  }
  g.onResize(layout);
  g.loop((dt) => {
    c.setTransform(1, 0, 0, 1, 0, 0); if (frame) c.drawImage(frame, 0, 0); c.setTransform(cv.dpr, 0, 0, cv.dpr, 0, 0);
    if (free) { c.fillStyle = "rgba(120,30,200,.22)"; c.fillRect(0, 0, cv.w, cv.h); }
    if (mode === "slot") drawSlot(dt); else drawRocket(dt);
    if (big) drawBig(dt);
    for (let i = drops.length - 1; i >= 0; i--) { const q = drops[i]; q.y += q.v * dt; q.r += dt * 2; if (q.y > cv.h + 40) { drops.splice(i, 1); continue; } if (q.y > -40) { c.save(); c.translate(q.x, q.y); c.rotate(q.r); c.drawImage(sprite(6, 60), -q.s / 2, -q.s / 2, q.s, q.s); c.restore(); } }
    if (Math.abs(shown - st.bal) > 0.5) { shown += (st.bal - shown) * Math.min(1, dt * 9); if (Math.abs(shown - st.bal) < 1) shown = st.bal; balB.innerHTML = GEM + num(shown); }
  });
  g.keys((e, down) => { if (e.code === "Space" || e.code === "Enter") { if (down && !e.repeat && !g.stage.querySelector(".g-screen")) go(); return !g.stage.querySelector(".g-screen"); } return false; });

  balB.innerHTML = GEM + num(st.bal); shown = st.bal;
  face("smile"); ui(); layout(); say(st.dep ? "С возвращением! Скучал по тебе" : "Добро пожаловать! Первая 1 000 — от заведения", "love", 4);
  g.debug = { st, rk, reels, PAY, LINES, go, tab, ui, deposit, evaluate, set grid(v) { grid = v; }, get grid() { return grid; }, get s() { return { busy, free, won, wins, big, mode, auto }; }, force(gr, b) { grid = gr; spinBet = b || 50; landed(); }, broke, risk };
});
