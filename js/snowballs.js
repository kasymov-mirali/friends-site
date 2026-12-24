// ============================================================
// Снежки и снеговики (на всех страницах).
//  - Зажми сугроб внизу страницы — в руке появится снежок.
//    Катай его по снегу, не отпуская, — он растёт в большой ком.
//  - Поставь ком на ком — получится снеговик, из двух или трёх.
//    Внизу должен быть самый большой: тяжёлый раздавит маленький и упадёт.
//    Четвёртый тоже не удержится. Пунктир показывает, куда встанет ком,
//    красный пунктир — не удержится.
//  - Брось снежок в край экрана — он сплющивается и разлетается.
//  - Верхний ком можно снова взять в руку.
//  - На главной снег можно брать и под ёлкой, а снежок, попавший
//    в ёлку, стряхивает с веток снег (поле и ёлку даёт js/home.js).
// Пока ничего не происходит, скрипт спит и не тратит процессор.
// ============================================================
(function () {

  // Холст размером с экран лежит на странице и едет вместе с ней, поэтому снеговики
  // не дрожат при прокрутке. Рамка вокруг не даёт ему сделать страницу длиннее.
  var layer = document.createElement("div"), cv = document.createElement("canvas");
  layer.id = "snowballs";
  layer.setAttribute("aria-hidden", "true");
  layer.style.display = "none";
  layer.appendChild(cv);
  document.body.appendChild(layer);
  var ctx = cv.getContext("2d");
  var W, H, dpr;

  var held = null;    // ком в руке (координаты экрана)
  var flying = [];    // летящие (координаты страницы)
  var stacks = [];    // лежащие стопки: { x, on: "ground" | "field", y, balls: [{ r, rot, dx, wob, sq }] } снизу вверх
  var bits = [];      // осколки и снежная пыль
  var impacts = [];   // снежок сплющивается о край экрана перед тем, как разлететься
  var rings = [];     // волны от удара
  var splats = [];    // снежные следы на краю экрана
  var samples = [];   // последние положения руки — чтобы понять силу броска
  var suppressClick = false;
  var G = 0.45;       // притяжение
  var MAXR = 80;      // самый большой ком, зависит от экрана (см. resize)
  var MAX_STACKS = 8;
  var count = 0;      // сколько стопок поставили — чтобы убирать самую старую
  var learned = 0;    // подсказки: 0 — ещё не катал ком, 1 — катал, 2 — слепил снеговика

  function rand(a, b) { return a + Math.random() * (b - a); }
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function sy() { return window.pageYOffset || document.documentElement.scrollTop || 0; }
  // размер кома по количеству снега и обратно
  function radius(V) { return clamp(Math.sqrt(V / Math.PI) * 1.5, 6, MAXR); }
  function volume(r) { return Math.PI * Math.pow(r / 1.5, 2); }

  function resize() {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    W = window.innerWidth;
    H = window.innerHeight;
    MAXR = clamp(Math.min(W * 0.17, H * 0.125), 40, 100);
    cv.width = W * dpr;
    cv.height = H * dpr;
    cv.style.width = W + "px";
    cv.style.height = H + "px";
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.imageSmoothingQuality = "high";
    paintSkins();
  }

  // ---------- Живой сугроб внизу страницы ----------
  // Настоящая поверхность снега: где лепишь — остаётся ямка, разбитый снежок
  // насыпает горку, крутые склоны осыпаются, а снегопад потихоньку заметает следы.
  var DCOL = 3;      // ширина столбика сугроба, px
  var DMAX = 56;     // глубже этого снег не копается (дальше — «земля»)
  var HEAD = 46;     // запас над подвалом: сюда могут вырасти горки снега
  var drift = null;  // { el, cv, c, w, h, n, base: [], top: [], dirty }
  var frame = 0;

  function initDrift() {
    var f = document.querySelector("footer");
    if (!f) return;
    var c = document.createElement("canvas");
    c.className = "drift-cv";
    c.setAttribute("aria-hidden", "true");
    f.insertBefore(c, f.firstChild);
    f.classList.add("has-drift");
    var cs = getComputedStyle(f), col = ["--drift1", "--drift2", "--drift3"].map(function (v, i) {
      return cs.getPropertyValue(v).trim() || ["#ffffff", "#eef2f8", "#e2e8f1"][i];
    });
    drift = { el: f, col: col, cv: c, c: c.getContext("2d"), w: 0, h: 0, n: 0, base: [], top: [],
              seed: [rand(0, 6.3), rand(0, 6.3), rand(0, 6.3)], dirty: true };
    sizeDrift();
  }
  // естественный бугристый край сугроба (отступ поверхности от верха подвала)
  function baseLine(x) {
    var k = drift.seed;
    return 24 + Math.sin(x / 97 + k[0]) * 8 + Math.sin(x / 41 + k[1]) * 3.5 + Math.sin(x / 17 + k[2]) * 1.2;
  }
  function sizeDrift() {
    var r = drift.el.getBoundingClientRect();
    var w = Math.ceil(r.width), h = Math.ceil(r.height);
    if (w === drift.w && h === drift.h && drift.cv.width) return;
    var n = Math.ceil(w / DCOL) + 1, old = drift.top, oldBase = drift.base, base = [], top = [];
    for (var i = 0; i < n; i++) {
      var b = baseLine(i * DCOL);
      base.push(b);
      top.push(old[i] != null ? old[i] - oldBase[i] + b : b); // ямки не пропадают
    }
    drift.base = base; drift.top = top; drift.n = n; drift.w = w; drift.h = h;
    drift.cv.width = w * dpr; drift.cv.height = (h + HEAD) * dpr;
    drift.cv.style.width = w + "px"; drift.cv.style.height = h + HEAD + "px"; drift.cv.style.top = -HEAD + "px";
    drift.dirty = true;
  }
  // поверхность сугроба под точкой x (координаты экрана); null — тут сугроба нет
  function driftY(x) {
    if (!drift || !drift.n) return null;
    var r = drift.el.getBoundingClientRect(), f = (x - r.left) / DCOL;
    if (f < 0 || f > drift.n - 1) return null;
    var i = Math.floor(f), t = f - i, a = drift.top[i], b = drift.top[Math.min(drift.n - 1, i + 1)];
    return r.top + a + (b - a) * t;
  }
  // проходим по столбикам под «кистью» радиуса rad вокруг x; fn(i, k), k — сила от 0 до 1
  function brush(x, rad, fn) {
    var left = drift.el.getBoundingClientRect().left;
    var c0 = Math.max(0, Math.floor((x - left - rad) / DCOL)), c1 = Math.min(drift.n - 1, Math.ceil((x - left + rad) / DCOL));
    for (var i = c0; i <= c1; i++) {
      var dx = (left + i * DCOL - x) / rad, k = 1 - dx * dx;
      if (k > 0) fn(i, k);
    }
  }
  // выкопать снег; вернуть, сколько взяли (площадь, px²)
  function dig(x, rad, depth) {
    if (!drift) return 0;
    var got = 0;
    brush(x, rad, function (i, k) {
      var d = Math.max(0, Math.min(depth * k, DMAX - drift.top[i]));
      drift.top[i] += d;
      got += d * DCOL;
    });
    if (got > 0) drift.dirty = true;
    return got;
  }
  // насыпать снег горкой (разбился снежок, упали комочки)
  function heap(x, rad, h) {
    if (!drift) return;
    // чем выше горка, тем хуже на ней держится новый снег — вершина остаётся круглой
    brush(x, rad, function (i, k) { drift.top[i] -= h * k * clamp((drift.top[i] + HEAD - 8) / 46, 0, 1); });
    drift.dirty = true;
  }
  // крутые склоны осыпаются, а снегопад медленно возвращает сугроб к прежней форме
  // steps — сколько кадров прошло (во сне снег заметает раз в полсекунды); true — ещё есть что сглаживать
  function settleDrift(steps) {
    if (!drift) return false;
    var t = drift.top, b = drift.base, n = drift.n, ch = false, i, m;
    for (i = 1; i < n; i++) {
      var d = t[i] - t[i - 1];
      if (d > 2.4) { m = (d - 2.4) * 0.3; t[i] -= m; t[i - 1] += m; ch = true; }
      else if (d < -2.4) { m = (-d - 2.4) * 0.3; t[i] += m; t[i - 1] -= m; ch = true; }
    }
    // мелкие неровности там, где трогали снег, оплывают
    for (i = 1; i < n - 1; i++) if (Math.abs(t[i] - b[i]) > 0.8) t[i] += (t[i - 1] + t[i + 1] - 2 * t[i]) * 0.12;
    for (i = 0; i < n; i++) {
      if (t[i] > b[i] + 0.05) { t[i] = Math.max(b[i], t[i] - 0.006 * steps); ch = true; }      // ямку заметает
      else if (t[i] < b[i] - 0.05) { t[i] = Math.min(b[i], t[i] + 0.004 * steps); ch = true; } // горка оседает
    }
    if (ch && (steps > 1 || frame % 12 === 0)) drift.dirty = true;
    return ch;
  }
  function drawDrift() {
    var c = drift.c, w = drift.w, h = drift.h, t = drift.top, b = drift.base, i;
    c.setTransform(dpr, 0, 0, dpr, 0, HEAD * dpr);
    c.clearRect(0, -HEAD, w, h + HEAD);
    // тело сугроба
    c.beginPath();
    c.moveTo(0, h);
    for (i = 0; i < drift.n; i++) c.lineTo(i * DCOL, t[i]);
    c.lineTo(w, h);
    c.closePath();
    var g = c.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, drift.col[0]);
    g.addColorStop(0.3, drift.col[1]);
    g.addColorStop(1, drift.col[2]);
    c.fillStyle = g;
    c.fill();
    // ямки и следы — голубоватая тень: чем глубже, тем толще. Три слоя дают мягкий край
    c.fillStyle = "rgba(112, 144, 202, 0.13)";
    [1, 0.66, 0.36].forEach(function (k) {
      c.beginPath();
      for (i = 0; i < drift.n; i++) c.lineTo(i * DCOL, t[i]);
      for (i = drift.n - 1; i >= 0; i--) c.lineTo(i * DCOL, t[i] + Math.min(24, Math.max(0, t[i] - b[i]) * 0.8) * k);
      c.fill();
    });
    // мягкая тень под кромкой и яркий блик по самому краю
    c.lineJoin = "round";
    c.beginPath();
    for (i = 0; i < drift.n; i++) c.lineTo(i * DCOL, t[i] + 3);
    c.strokeStyle = "rgba(150, 175, 215, 0.22)";
    c.lineWidth = 4;
    c.stroke();
    c.beginPath();
    for (i = 0; i < drift.n; i++) c.lineTo(i * DCOL, t[i] + 0.6);
    c.strokeStyle = "#ffffff";
    c.lineWidth = 1.6;
    c.stroke();
    drift.dirty = false;
  }

  // ---------- Где «земля» ----------
  // снежное поле сцены на главной: { top, bottom } на экране или null
  function field() { return window.snowField ? window.snowField() : null; }
  // сугроб над подвалом
  function groundY() {
    var f = document.querySelector("footer");
    return f ? f.getBoundingClientRect().top + sy() + 26 : document.documentElement.scrollHeight - 30;
  }
  // поверхность сугроба под x в координатах страницы
  function groundAt(x) {
    var y = driftY(x);
    return y == null ? groundY() : y + sy();
  }
  // расстояние между центрами нижнего (a) и верхнего (b) комьев: они чуть вдавлены друг в друга
  function gap(a, b) { return a * 0.76 + b * 0.86; }
  function baseOf(st) { return st.on === "field" ? st.y : groundAt(st.x); }
  // центры комьев в стопке, снизу вверх. dx — ком ещё доезжает до середины, sq — насколько сплющен
  function positions(st) {
    var out = [], y = baseOf(st), i, b, p;
    for (i = 0; i < st.balls.length; i++) {
      b = st.balls[i];
      p = st.balls[i - 1];
      y -= (p ? p.r * (p.sq || 1) * 0.76 : 0) + b.r * (b.sq || 1) * (p ? 0.86 : 0.93);
      out.push({ x: st.x + (b.dx || 0), y: y, r: b.r });
    }
    return out;
  }
  // Удержится ли сверху ком радиуса r: "" — да, "heavy" — раздавит нижний, "tall" — четвёртый лишний
  function misfit(st, r) {
    if (r > st.balls[st.balls.length - 1].r * 1.12 + 2) return "heavy";
    return st.balls.length >= 3 ? "tall" : "";
  }

  // ---------- Взять снег ----------
  // сугроб внизу страницы (весь белый подвал), точка в координатах экрана
  function onDrift(x, y) {
    var gy = driftY(x);
    if (gy == null) return false;
    return y >= gy - 4 && y <= drift.el.getBoundingClientRect().bottom;
  }
  // под ёлкой снег берём мышкой: на телефоне там прокрутка страницы, для пальца — сугроб внизу
  function inField(x, y) {
    var f = field();
    return !!f && y >= f.top && y <= f.bottom;
  }
  function topBallAt(x, y) {
    for (var i = stacks.length - 1; i >= 0; i--) {
      if (stacks[i].fall) continue;
      var t = positions(stacks[i]).pop();
      if (Math.hypot(x - t.x, y - t.y) <= t.r + 5) return { st: stacks[i], i: i, ball: t };
    }
    return null;
  }

  document.addEventListener("pointerdown", function (e) {
    if (held || (e.pointerType === "mouse" && e.button !== 0)) return;
    if (e.target.closest && e.target.closest(".sbar, .lightbox, .topnav")) return;
    var x = e.clientX, y = e.clientY, V = 0, gx = 0, gy = 0, rot = 0;

    var hit = topBallAt(x, y + sy());
    if (hit) {
      // берём лежащий ком обратно в руку — за то место, за которое схватили
      V = volume(hit.ball.r);
      gx = hit.ball.x - x;
      gy = hit.ball.y - y - sy();
      rot = hit.st.balls.pop().rot || 0;
      hit.st.face = 0; // теперь голова — следующий ком
      if (!hit.st.balls.length) stacks.splice(hit.i, 1);
    } else if (onDrift(x, y) && !(e.target.closest && e.target.closest("a, button, input, textarea"))) {
      V = dig(x, 15, 9) * 0.6; // зачерпнули снег — в сугробе остаётся ямка
    } else if (e.pointerType !== "touch" && inField(x, y) && !(window.treeAt && window.treeAt(x, y)) && !(e.target.closest && e.target.closest("a, button, input, .tree-bar"))) {
      V = 110; // снег под ёлкой
    }
    if (V <= 0) return;

    e.preventDefault();
    e.stopPropagation(); // без салюта по клику
    try { e.target.setPointerCapture(e.pointerId); } catch (err) {}
    held = { gx: gx, gy: gy, mx: x + gx, my: y + gy, x: x + gx, y: y + gy, px: x + gx, py: y + gy, V: V, r: radius(V), rot: rot, id: e.pointerId, born: performance.now(), crumbs: 0 };
    settle();
    wake();
    samples = [{ x: x, y: y, t: performance.now() }];
    suppressClick = true;
    document.documentElement.classList.add("holding-snow");
  }, true);

  document.addEventListener("pointermove", function (e) {
    if (!held || e.pointerId !== held.id) return;
    held.mx = e.clientX + held.gx;
    held.my = e.clientY + held.gy;
    var now = performance.now();
    samples.push({ x: e.clientX, y: e.clientY, t: now });
    while (samples.length > 2 && now - samples[0].t > 90) samples.shift();
    settle();
    // упёрся в край экрана — прижимается, а если сильно — разбивается
    if (pressWall()) return;
    roll();
    held.px = held.x;
    held.py = held.y;
  }, true);

  // Куда ком может встать на самом деле: сугроб, снег под ёлкой и другие комья его не пропускают
  function settle() {
    var r = held.r, s = sy(), f = field(), best = 1e9, on = null, i;
    held.x = held.mx;
    held.y = held.my;
    held.sup = 0;      // лежит на чём-то: как сильно прижат, px
    held.snow = "";    // по какому снегу катится
    held.over = null;  // над какой стопкой держим

    for (i = stacks.length - 1; i >= 0; i--) {
      var st = stacks[i];
      if (st.fall) continue;
      var t = positions(st).pop(), ty = t.y - s, dx = held.x - t.x, reach = gap(t.r, r);
      if (Math.abs(dx) < t.r * 0.85 && held.y < ty && ty - held.y < Math.min(best, 420)) { best = ty - held.y; held.over = st; }
      // коснулся верхушки сверху — катится по ней, а не проваливается внутрь
      if (Math.abs(dx) < reach * 0.94) {
        var cy = ty - Math.sqrt(reach * reach - dx * dx), d = held.my - cy;
        if (d > 0 && d < r + t.r && (held.on === st || held.py < ty - t.r * 0.5)) {
          held.y = cy;
          held.sup = Math.min(d, r * 0.5);
          held.over = on = st;
          break;
        }
      }
    }
    held.on = on;
    if (on) return;

    // сугроб внизу страницы: ком чуть утопает и катится по его поверхности
    var gy = driftY(held.x);
    if (gy != null && held.y + r > gy) {
      held.sup = Math.min(held.y + r - gy, r * 0.5);
      held.y = gy - r * 0.93;
      held.snow = "drift";
      return;
    }
    // снег под ёлкой: ближе переднего края не опускается
    if (f && held.my < f.bottom + r && held.y + r * 0.93 >= f.top) {
      var low = held.y + r * 0.93 - (f.bottom - 4);
      if (low > 0) {
        held.y -= low;
        held.sup = Math.min(low, r * 0.4);
      }
      held.snow = "field";
    }
  }

  // Катишь по снегу — ком растёт: чем он больше и чем дальше прокатил, тем больше снега налипает
  function roll() {
    var mx = held.x - held.px, dist = Math.abs(mx) + (held.snow === "field" ? Math.abs(held.y - held.py) * 0.6 : 0);
    held.rot += mx / held.r;
    if (!held.snow || held.wall || dist < 0.5) return;
    dist = Math.min(dist, 70);
    var add = dist * (0.6 + held.r * 0.036);
    // за комом остаётся борозда; где снег уже собрали — растёт медленнее
    if (held.snow === "drift" && !dig(held.x, held.r * 0.8, Math.min(2.6, dist * 0.06))) add *= 0.35;
    held.V = Math.min(volume(MAXR), held.V + add);
    held.r = radius(held.V);
    if (!learned && held.r > 34) learned = 1;
    if (held.r >= MAXR - 0.01 && !held.full) { // больше уже некуда
      held.full = true;
      rings.push({ x: held.x, y: held.y + sy(), r: held.r, max: held.r * 1.7, life: 0, nx: 0, ny: -1, all: true });
    }
    // крошки из-под кома
    held.crumbs += dist;
    if (held.crumbs > 26) {
      held.crumbs = 0;
      bits.push({ kind: "chunk", x: held.x - Math.sign(mx || 1) * held.r * 0.5, y: held.y + held.r * 0.8 + sy(), vx: -Math.sign(mx || 1) * rand(0.4, 1.6), vy: -rand(0.8, 2.4),
        r: rand(0.8, 1.6 + held.r * 0.03), life: 0, max: rand(22, 40) });
    }
    settle();
  }

  // Ком в руке у края экрана: сплющивается о кромку, дальше не идёт.
  // Резко ткнул или продавил — разбивается. true — его больше нет.
  function pressWall() {
    var r = held.r, x = held.x, y = held.y, w = null;
    if (x < r) w = { nx: 1, ny: 0, d: r - x, at: 0 };
    else if (x > W - r) w = { nx: -1, ny: 0, d: x - (W - r), at: W };
    else if (y < r) w = { nx: 0, ny: 1, d: r - y, at: 0 };
    else if (y > H - r && !held.sup && !held.snow) w = { nx: 0, ny: -1, d: y - (H - r), at: H };
    held.wall = w;
    if (!w) return false;
    // скорость, с которой рука давит в край
    var v = 0;
    if (samples.length > 1) {
      var a = samples[samples.length - 2], b = samples[samples.length - 1];
      v = -((b.x - a.x) * w.nx + (b.y - a.y) * w.ny) / Math.max(8, b.t - a.t) * 16.67;
    }
    if (w.d < r * 0.9 && v < 24) return false;
    // бах о край
    if (w.nx) hitWall({ r: r }, w.at, y + sy(), w.nx, 0, Math.max(v, 8));
    else hitWall({ r: r }, x, w.at + sy(), 0, w.ny, Math.max(v, 8));
    held = null;
    drop();
    return true;
  }
  // где на снегу под ёлкой окажется ком, если его отпустить
  function floorUnder(f) {
    var low = held.y + held.r * 0.93;
    return Math.min(f.bottom - 4, low > f.top ? low : f.top + (f.bottom - f.top) * 0.65);
  }
  function drop() {
    document.documentElement.classList.remove("holding-snow");
    setTimeout(function () { suppressClick = false; }, 60);
  }

  function letGo(e, cancel) {
    if (!held || e.pointerId !== held.id) return;
    if (!cancel && e.clientX != null) { held.mx = e.clientX + held.gx; held.my = e.clientY + held.gy; settle(); }
    // отпустил, прижав к краю, — ком остаётся у кромки, а не за ней
    if (held.wall) {
      held.x = clamp(held.x, held.r, W - held.r);
      held.y = clamp(held.y, held.r, H - held.r);
    }
    var vx = 0, vy = 0, lastT = samples.length ? samples[samples.length - 1].t : 0;
    // если перед броском рука замерла — ком просто падает
    if (!cancel && samples.length > 1 && performance.now() - lastT < 70) {
      var a = samples[0], z = samples[samples.length - 1], dt = Math.max(16, z.t - a.t);
      vx = (z.x - a.x) / dt * 16.67;
      vy = (z.y - a.y) / dt * 16.67;
      var sp = Math.hypot(vx, vy);
      if (sp > 42) { vx *= 42 / sp; vy *= 42 / sp; }
    }
    var b = { x: held.x, y: held.y + sy(), vx: vx, vy: vy, r: held.r, rot: held.rot }, on = held.on, f = field();
    // отпустил прямо на верхушке — ком уже стоит
    if (on && Math.hypot(vx, vy) < 10 && Math.abs(b.x - positions(on).pop().x) < on.balls[on.balls.length - 1].r * 0.85) stackOn(on, b);
    else {
      if (f && held.y < f.bottom) {
        // бросил над снежным полем — упадёт на него, туда, где видна тень
        b.floor = floorUnder(f) + sy();
        if (Math.hypot(vx, vy) > 3) b.tree = 3 + Math.round(Math.random() * 9); // сколько кадров летит «вглубь», до веток
      }
      flying.push(b);
    }
    held = null;
    drop();
  }
  document.addEventListener("pointerup", function (e) { letGo(e, false); }, true);
  document.addEventListener("pointercancel", function (e) { letGo(e, true); }, true);
  // после броска не открываем страницу друга
  document.addEventListener("click", function (e) {
    if (suppressClick) {
      e.preventDefault();
      e.stopPropagation();
      suppressClick = false;
    }
  }, true);

  // ---------- Разбивается ----------
  // nx, ny — куда «отскакивают» осколки (от стены)
  function shatter(x, y, r, nx, ny, power, edge) {
    var n = Math.round(16 + r * 1.3), i, a;
    for (i = 0; i < n; i++) {
      a = Math.atan2(ny, nx) + rand(-1.25, 1.25);
      var sp = rand(1.2, 3.5 + power * 0.22), from = Math.sqrt(Math.random()) * r * 0.7, fa = rand(0, 6.28);
      bits.push({
        kind: "chunk", x: x + Math.cos(fa) * from, y: y + Math.sin(fa) * from,
        vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - rand(0, 2),
        r: rand(0.8, 1.2 + r * 0.14), life: 0, max: rand(45, 95)
      });
    }
    for (i = 0; i < 9; i++) {
      a = Math.atan2(ny, nx) + rand(-1.4, 1.4);
      bits.push({
        kind: "puff", x: x, y: y,
        vx: Math.cos(a) * rand(0.3, 1.4), vy: Math.sin(a) * rand(0.3, 1.4) - 0.3,
        r: rand(r * 0.5, r * 1.1), life: 0, max: rand(40, 70)
      });
    }
    rings.push({ x: x, y: y, r: r * 0.6, max: r * 2 + 30, life: 0, nx: nx, ny: ny });
    if (edge) splats.push({ x: x, y: y, r: r * 1.15, nx: nx, ny: ny, life: 0, max: 300, drip: rand(0.03, 0.08) });
    if (bits.length > 700) bits.splice(0, bits.length - 700);
  }
  // тяжёлый ком опустился на снег — из-под него вылетает снежная пыль
  function thump(x, y, r) {
    for (var i = 0, n = Math.round(r / 6); i < n; i++) {
      var d = i % 2 ? 1 : -1;
      bits.push({ kind: "puff", x: x + d * r * rand(0.4, 0.8), y: y, vx: d * rand(0.5, 1.8), vy: -rand(0.1, 0.6), r: rand(r * 0.12, r * 0.3), life: 0, max: rand(26, 46) });
    }
  }

  // ---------- Положить ком ----------
  function place(b, on) {
    var x = clamp(b.x, b.r, W - b.r), y = b.floor, i, st;
    // место занято другой стопкой — откатывается в сторону
    for (i = 0; i < stacks.length; i++) {
      st = stacks[i];
      if (st.on !== on || (on === "field" && Math.abs(st.y - y) > 34)) continue;
      var need = (st.balls[0].r + b.r) * 0.92, dx = x - st.x;
      if (Math.abs(dx) >= need) continue;
      var side = dx < 0 ? -1 : 1;
      if (st.x + side * need < b.r || st.x + side * need > W - b.r) side = -side;
      x = st.x + side * need;
    }
    st = { x: x, on: on, y: y, n: ++count, face: 0, balls: [{ r: b.r, rot: b.rot || 0, dx: b.x - x, wob: 1 }] };
    var f = on === "field" && field();
    if (f) st.up = f.bottom + sy() - y; // высота над передним краем поля — чтобы не сбилась, если окно поменяет размер
    stacks.push(st);
    thump(b.x, on === "field" ? y : groundAt(b.x), b.r);
    // дальние снеговики рисуем раньше ближних
    if (on === "field") stacks.sort(function (p, q) { return (p.y || 1e9) - (q.y || 1e9); });
    if (stacks.length > MAX_STACKS) {
      var old = stacks.reduce(function (p, q) { return p.n < q.n ? p : q; });
      stacks.splice(stacks.indexOf(old), 1);
      positions(old).forEach(function (p) { shatter(p.x, p.y, p.r, 0, -1, 2, false); });
    }
  }

  // Поставили ком на ком
  function stackOn(st, b) {
    var why = misfit(st, b.r), t = positions(st).pop();
    if (why) undress(st);
    st.balls.push({ r: b.r, rot: b.rot || 0, dx: b.x - st.x, wob: 1 }); // сам доедет до середины
    thump(t.x, t.y - t.r * 0.7, b.r * 0.7);
    if (why) {
      st.fall = { why: why, t: 0, i: st.balls.length - 2, dir: Math.abs(b.x - st.x) > 3 ? (b.x < st.x ? -1 : 1) : Math.random() < 0.5 ? -1 : 1 };
      return;
    }
    st.face = 0;
    learned = 2;
    // снеговик! Чем он больше, тем наряднее салют
    t = positions(st).pop();
    var tall = baseOf(st) - t.y + t.r, x = st.x, y = t.y - sy() - t.r;
    if (window.fxBurst) window.fxBurst(x, y, clamp(tall / 170, 0.6, 1.7));
    if (tall > 210 && st.balls.length === 3 && window.fxConfetti) window.fxConfetti(x, y, 40, ["❄️", "⛄", "⭐", "🎉"]);
  }

  // снеговик ломается: шапка, морковка и руки-веточки разлетаются и ложатся на снег
  function undress(st) {
    if (st.balls.length < 2 || st.fall) return;
    var ps = positions(st), top = ps[ps.length - 1], mid = ps[ps.length - 2], floor = st.on === "field" ? st.y : null;
    function fly(what, x, y, r, vx, vy) {
      bits.push({ kind: "prop", what: what, x: x, y: y, r: r, vx: vx, vy: vy, rot: 0, vr: vx * 0.05, life: 0, max: 170, floor: floor });
    }
    fly(st.n % 2 ? hat : bucket, top.x, top.y - top.r * 0.7, top.r, rand(-2, 2), -rand(5, 7));
    fly(carrot, top.x + top.r * 0.3, top.y, top.r, rand(1.5, 3), -rand(2, 4));
    fly(twig, mid.x - mid.r, mid.y, -mid.r, -rand(1.5, 3), -rand(2, 4));
    fly(twig, mid.x + mid.r, mid.y, mid.r, rand(1.5, 3), -rand(2, 4));
  }

  // наклон башни, которая вот-вот развалится
  function tilt(st) {
    var f = st.fall;
    if (!f) return st.hit ? Math.sin(st.hit * 0.9) * 0.05 * st.hit / 20 : 0; // или просто качнулась от удара
    if (f.why !== "tall") return f.dir * 0.05 * Math.pow(f.t / 24, 2);
    var k = f.t / 26;
    return f.dir * (k * k * 0.55) + Math.sin(f.t * 0.9) * 0.05 * (1 - k);
  }
  // точка стопки с учётом наклона
  function leaned(st, p) {
    var a = tilt(st), base = baseOf(st), dx = p.x - st.x, dy = p.y - base;
    return { x: st.x + dx * Math.cos(a) - dy * Math.sin(a), y: base + dx * Math.sin(a) + dy * Math.cos(a) };
  }
  function tumble(st, p, i, vx, vy) {
    var q = leaned(st, p);
    flying.push({ x: q.x, y: q.y, vx: vx, vy: vy, r: p.r, rot: st.balls[i].rot || 0, crumble: true, skip: st, floor: st.on === "field" ? st.y : undefined });
  }
  // башня развалилась: комья скатываются в сторону и разбиваются
  function crumble(st) {
    positions(st).forEach(function (p, i) {
      tumble(st, p, i, st.fall.dir * rand(1, 2.2) * (0.6 + i * 0.8) + rand(-0.5, 0.5), -rand(0.5, 2.5) - i * 0.4);
    });
    st.balls = [];
  }
  // тяжёлый раздавил маленький: тот лопается, а тяжёлый падает и разбивается. Что стояло ниже — остаётся
  function crush(st) {
    var f = st.fall, ps = positions(st), small = ps[f.i];
    shatter(small.x, small.y, small.r, 0, -0.35, 9, false);
    if (st.on === "ground" && !f.i) heap(small.x, small.r * 1.6, small.r * 0.35);
    tumble(st, ps[f.i + 1], f.i + 1, f.dir * rand(2.8, 3.8), -rand(3, 4));
    st.balls.length = f.i;
    st.fall = null;
    st.face = 0;
  }

  // удар о край экрана: снежок долетает до кромки и сплющивается
  function hitWall(b, wx, wy, nx, ny, sp) {
    impacts.push({ x: wx, y: wy, r: b.r, rot: b.rot || 0, nx: nx, ny: ny, sp: sp, t: 0 });
  }

  // столкновения на одном маленьком шаге; true — ком «закончился»
  function collide(b, sp, s, step) {
    // край экрана
    if (b.x - b.r <= 0 && b.vx < 0) { hitWall(b, 0, b.y, 1, 0, sp); return true; }
    if (b.x + b.r >= W && b.vx > 0) { hitWall(b, W, b.y, -1, 0, sp); return true; }
    if (b.y - b.r - s <= 0 && b.vy < 0) { hitWall(b, b.x, s, 0, 1, sp); return true; }

    // попал в стопку / снеговика
    var soft = Math.abs(b.vx) < 9 && b.vy < 25;
    for (var k = stacks.length - 1; k >= 0; k--) {
      var st = stacks[k];
      if (st.fall || st === b.skip) continue;
      var ps = positions(st);
      for (var m = ps.length - 1; m >= 0; m--) {
        var p = ps[m], dx = b.x - p.x, dy = b.y - p.y, d = Math.hypot(dx, dy) || 1, near = dy < 0 ? gap(p.r, b.r) : (b.r + p.r) * 0.88;
        if (d >= near) continue;
        if (b.crumble) { shatter(b.x, b.y, b.r, dx / d, -0.6, sp, false); return true; }
        // опустился сверху — встаёт
        if (m === ps.length - 1 && soft && b.vy > 0 && dy < 0 && Math.abs(dx) < p.r * 0.85) { stackOn(st, b); return true; }
        // задел боком — соскальзывает и падает рядом
        if (soft) {
          b.x = p.x + dx / d * near;
          b.y = p.y + dy / d * near;
          b.vx = (dx < 0 ? -1 : 1) * Math.max(1.8, Math.abs(b.vx) * 0.5);
          b.vy = Math.min(b.vy, 3);
          return false;
        }
        // сильный удар: тяжёлый снежок сбивает верхний ком, лёгкий только качнёт
        shatter(b.x, b.y, b.r, dx / d, -0.6, sp, false);
        var t = ps[ps.length - 1];
        if (b.r > t.r * 0.35) {
          undress(st);
          st.face = 0;
          st.balls.pop();
          shatter(t.x, t.y, t.r, b.vx > 0 ? 1 : -1, -0.5, sp, false);
          if (!st.balls.length) stacks.splice(k, 1);
        } else st.hit = 20;
        return true;
      }
    }

    // ёлка: снежок застревает в ветках, а с них сыплется снег
    if (step === 0 && b.tree != null && window.treeAt && window.treeAt(b.x, b.y - s)) {
      if (--b.tree <= 0) {
        window.treeHit(b.x, b.y - s, b.vx, b.vy, b.r);
        shatter(b.x, b.y, b.r, -b.vx / (sp + 1), -0.5, sp * 0.6, false);
        return true;
      }
    }
    // снежное поле под ёлкой
    if (b.floor != null && b.vy >= 0 && b.y + b.r * 0.93 >= b.floor) {
      if (sp > 27 || b.crumble) shatter(b.x, b.floor - b.r * 0.5, b.r, 0, -1, Math.max(sp, 6), false);
      else place(b, "field");
      return true;
    }
    // сугроб внизу страницы — по его настоящей поверхности (мягкий: ком чуть утопает)
    var gx = groundAt(b.x);
    if (b.vy >= 0 && b.y + b.r * 0.9 >= gx) {
      if (sp > 27 || b.crumble) {
        shatter(b.x, gx, b.r, 0, -1, Math.max(sp, 6), false);
        heap(b.x, b.r * 1.8, b.r * 0.3); // разбился — получилась горка снега
      } else {
        dig(b.x, b.r * 0.8, Math.min(4, sp * 0.4)); // мягко упал — вмятина
        place(b, "ground");
      }
      return true;
    }
    return false;
  }

  // ---------- Обновление ----------
  function update() {
    var s = sy(), gy = groundY(), i;

    for (i = flying.length - 1; i >= 0; i--) {
      var b = flying[i];
      b.vy += G;
      b.vx *= 0.995;
      b.rot += b.vx / b.r;
      var sp = Math.hypot(b.vx, b.vy);
      // быстрый снежок двигаем мелкими шагами — так он честно касается края
      var n = Math.max(1, Math.ceil(sp / Math.max(3, b.r * 0.4)));
      for (var q = 0, gone = false; q < n && !gone; q++) {
        b.x += b.vx / n;
        b.y += b.vy / n;
        gone = collide(b, sp, s, q);
      }
      if (gone) flying.splice(i, 1);
    }

    // сплющивание о край, потом — разлетается
    for (i = impacts.length - 1; i >= 0; i--) {
      var im = impacts[i];
      if (++im.t >= 6) {
        shatter(im.x, im.y, im.r, im.nx, im.ny === 0 ? -0.25 : im.ny, im.sp, true);
        impacts.splice(i, 1);
      }
    }

    for (i = stacks.length - 1; i >= 0; i--) {
      var st = stacks[i];
      st.moving = false;
      // комья доезжают до своего места и перестают дрожать
      st.balls.forEach(function (b) {
        if (b.dx) {
          var d = b.dx * 0.16;
          b.dx -= d;
          b.rot -= d / b.r;
          if (Math.abs(b.dx) < 0.3) b.dx = 0;
          st.moving = true;
        }
        if (b.wob) { b.wob *= 0.86; if (b.wob < 0.02) b.wob = 0; st.moving = true; }
      });
      if (st.hit && --st.hit >= 0) st.moving = true;
      if (st.balls.length > 1 && !st.fall && st.face < 1) { st.face = Math.min(1, st.face + 0.028); st.moving = true; } // наряжается
      // одиночный ком на склоне сугроба скатывается в ложбинку
      if (st.on === "ground" && st.balls.length === 1 && !st.fall) {
        var r = st.balls[0].r, l = driftY(st.x - r * 0.7), z = driftY(st.x + r * 0.7);
        var slope = l == null || z == null ? 0 : (z - l) / (r * 1.4);
        // чем тяжелее ком, тем крепче он стоит; в соседа не закатывается
        if (Math.abs(slope) > 0.08 + r * 0.002) {
          var go = clamp(slope * 2.5, -1.5, 1.5), to = st.x + go;
          var busyAt = stacks.some(function (q) { return q !== st && q.on === "ground" && Math.abs(q.x - to) < Math.min(Math.abs(q.x - st.x), (q.balls[0].r + r) * 0.94); });
          if (!busyAt && to > r && to < W - r) {
            st.x = to;
            st.balls[0].rot += go / r;
            st.moving = true;
          }
        }
      }
      // не удержались
      if (st.fall) {
        st.moving = true;
        st.fall.t++;
        if (st.fall.why === "heavy") {
          var k = Math.min(1, st.fall.t / 24);
          st.balls[st.fall.i].sq = 1 - 0.45 * k * k;
          if (k >= 1) crush(st);
        } else if (st.fall.t > 26) crumble(st);
        if (!st.balls.length) stacks.splice(i, 1);
      }
    }

    for (i = bits.length - 1; i >= 0; i--) {
      var c = bits[i];
      c.life++;
      if (c.kind !== "puff") {
        c.vy += G * 0.7;
        c.vx *= 0.985;
        if (c.vr) c.rot += c.vr;
      } else {
        c.vx *= 0.96;
        c.vy = c.vy * 0.96 + 0.02;
        c.r += 0.25;
      }
      c.x += c.vx;
      c.y += c.vy;
      if (c.kind !== "puff" && c.vy > 0 && (drift || c.floor)) {
        var cg = c.floor || groundAt(c.x);
        if (c.y >= cg && c.kind === "chunk") { heap(c.x, 3 + c.r, c.r * 0.25); bits.splice(i, 1); continue; }
        if (c.y >= cg) { c.y = cg; c.vy = 0; c.vx *= 0.7; c.vr = 0; } // шапка лежит на снегу и тает
      }
      if (c.life > c.max || c.y > gy + 60) bits.splice(i, 1);
    }
    for (i = rings.length - 1; i >= 0; i--) if (++rings[i].life > 28) rings.splice(i, 1);
    for (i = splats.length - 1; i >= 0; i--) {
      splats[i].life++;
      splats[i].y += splats[i].drip; // потихоньку сползает
      if (splats[i].life > splats[i].max) splats.splice(i, 1);
    }
  }

  // ---------- Рисование ----------
  function sheet(size, fn) {
    var c = document.createElement("canvas");
    c.width = c.height = Math.ceil(size);
    var g = c.getContext("2d");
    g.translate(c.width / 2, c.height / 2);
    fn(g);
    return c;
  }
  // круглый градиент: stops — [место, цвет, место, цвет…]
  function radial(g, x0, y0, r0, x1, y1, r1, stops) {
    var q = g.createRadialGradient(x0, y0, r0, x1, y1, r1);
    for (var i = 0; i < stops.length; i += 2) q.addColorStop(stops[i], stops[i + 1]);
    return q;
  }
  function dot(g, x, y, r) { g.beginPath(); g.arc(x, y, r, 0, 6.2832); g.fill(); }

  // Ком рисуем заранее: бугристый снег крутится вместе с комом, а свет и тень поверх стоят на месте.
  // Два размера — чтобы маленькие снежки тоже были чёткими.
  var skins = null, shade = null;
  function paintSkins() {
    var R = Math.round(Math.min(200, MAXR * dpr));
    if (skins && skins[0].r === R) return;
    skins = [skin(R), skin(40)];
    shade = shade || sheet(128, function (g) {
      g.fillStyle = radial(g, 0, 0, 0, 0, 0, 64, [0, "rgba(14, 24, 70, 0.62)", 0.45, "rgba(14, 24, 70, 0.34)", 1, "rgba(14, 24, 70, 0)"]);
      g.fillRect(-64, -64, 128, 128);
    });
  }
  function skin(r) {
    var size = r * 2.1 + 4;
    return {
      r: r,
      snow: sheet(size, function (g) {
        var i, a, d;
        g.beginPath();
        for (i = 0; i < 140; i++) {
          a = i / 140 * 6.2832;
          d = r * (0.995 + 0.004 * Math.sin(a * 5 + 1) + 0.005 * Math.sin(a * 11 + 2) + 0.004 * Math.sin(a * 23 + 4));
          g.lineTo(Math.cos(a) * d, Math.sin(a) * d);
        }
        g.closePath();
        g.fillStyle = "#f8fbff";
        g.fill();
        g.clip();
        // крупные мягкие вмятины
        for (i = 0; i < 16; i++) {
          a = i * 2.39996 + 0.7;
          d = Math.sqrt((i + 0.5) / 16) * r * 0.95;
          var x = Math.cos(a) * d, y = Math.sin(a) * d, q = r * (0.16 + 0.12 * ((i * 37) % 11) / 11);
          g.fillStyle = radial(g, x, y, 0, x, y, q, i % 2 ? [0, "rgba(116, 146, 206, 0.2)", 1, "rgba(116, 146, 206, 0)"] : [0, "rgba(255, 255, 255, 0.8)", 1, "rgba(255, 255, 255, 0)"]);
          dot(g, x, y, q);
        }
        // мелкое снежное зерно
        for (i = 0; i < 620; i++) {
          a = i * 2.39996;
          d = Math.sqrt((i + 0.5) / 620) * r;
          q = r * (0.007 + 0.017 * ((i * 7919) % 97) / 97);
          g.fillStyle = i % 5 < 3 ? "rgba(108, 138, 200, 0.13)" : "rgba(255, 255, 255, 0.8)";
          dot(g, Math.cos(a) * d + q * ((i * 31) % 7 - 3), Math.sin(a) * d + q * ((i * 17) % 7 - 3), q);
        }
        // полосы — следы того, как его катали
        g.strokeStyle = "rgba(118, 146, 204, 0.1)";
        g.lineCap = "round";
        for (i = 0; i < 5; i++) {
          g.lineWidth = r * (0.02 + 0.012 * (i % 3));
          g.beginPath();
          g.arc(r * (0.12 - 0.07 * i), r * (0.05 * i - 0.1), r * (0.24 + i * 0.15), i * 1.9, i * 1.9 + 1.9);
          g.stroke();
        }
      }),
      light: sheet(size, function (g) {
        g.beginPath();
        g.arc(0, 0, r * 0.998, 0, 6.2832);
        g.fillStyle = radial(g, -r * 0.4, -r * 0.46, r * 0.2, -r * 0.12, -r * 0.14, r * 1.2,
          [0, "rgba(96, 126, 200, 0)", 0.42, "rgba(96, 126, 200, 0.05)", 0.74, "rgba(82, 110, 188, 0.27)", 1, "rgba(56, 82, 162, 0.6)"]);
        g.fill();
        // снизу подсвечивает сугроб
        g.fillStyle = radial(g, r * 0.12, r * 1.06, 0, r * 0.12, r * 1.06, r * 0.72, [0, "rgba(222, 233, 255, 0.6)", 1, "rgba(222, 233, 255, 0)"]);
        g.fill();
        // мягкий блик
        g.fillStyle = radial(g, -r * 0.42, -r * 0.48, 0, -r * 0.42, -r * 0.48, r * 0.62, [0, "rgba(255, 255, 255, 0.95)", 0.5, "rgba(255, 255, 255, 0.32)", 1, "rgba(255, 255, 255, 0)"]);
        g.fill();
      })
    };
  }
  function ball(x, y, r, sx, syy, rot) {
    var q = skins[r * dpr > 46 ? 0 : 1], k = r / q.r, c = q.snow.width / 2;
    ctx.save();
    ctx.translate(x, y);
    ctx.scale((sx || 1) * k, (syy || 1) * k);
    ctx.rotate(rot || 0);
    ctx.drawImage(q.snow, -c, -c);
    ctx.rotate(-(rot || 0));
    ctx.drawImage(q.light, -c, -c);
    ctx.restore();
  }
  function shadow(x, y, r, a) {
    ctx.globalAlpha = a == null ? 1 : a;
    ctx.drawImage(shade, x - r * 1.35, y - r * 0.3, r * 2.7, r * 0.6);
    ctx.globalAlpha = 1;
  }

  // ---------- Наряд снеговика. Всё рисуется вокруг точки (0, 0), r — радиус кома ----------
  function twig(r) { // рука; r < 0 — левая
    var d = r < 0 ? -1 : 1, q = Math.abs(r);
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    [["#3b2213", 0.1, 0], ["#8a5c38", 0.04, -0.018]].forEach(function (p) {
      ctx.strokeStyle = p[0];
      ctx.lineWidth = Math.max(1, q * p[1]);
      ctx.beginPath();
      ctx.moveTo(-d * q * 0.22, q * (0.1 + p[2]));
      ctx.quadraticCurveTo(d * q * 0.4, q * (-0.02 + p[2]), d * q * 0.95, q * (-0.5 + p[2]));
      ctx.moveTo(d * q * 0.62, q * (-0.19 + p[2]));
      ctx.lineTo(d * q * 0.98, q * (-0.2 + p[2]));
      ctx.moveTo(d * q * 0.74, q * (-0.3 + p[2]));
      ctx.lineTo(d * q * 0.72, q * (-0.66 + p[2]));
      ctx.stroke();
    });
  }
  function coal(x, y, r) {
    ctx.fillStyle = "#15161f";
    dot(ctx, x, y, r);
    ctx.fillStyle = "rgba(255, 255, 255, 0.55)";
    dot(ctx, x - r * 0.3, y - r * 0.35, r * 0.28);
  }
  function carrot(r) {
    var g = ctx.createLinearGradient(0, -r * 0.13, 0, r * 0.18);
    g.addColorStop(0, "#ffb45c");
    g.addColorStop(0.5, "#ff8420");
    g.addColorStop(1, "#c94f08");
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(0, -r * 0.12);
    ctx.quadraticCurveTo(r * 0.45, -r * 0.08, r * 0.8, r * 0.1);
    ctx.quadraticCurveTo(r * 0.4, r * 0.17, 0, r * 0.15);
    ctx.quadraticCurveTo(-r * 0.09, 0, 0, -r * 0.12);
    ctx.fill();
    ctx.strokeStyle = "rgba(150, 60, 0, 0.5)";
    ctx.lineWidth = Math.max(0.6, r * 0.018);
    [0.18, 0.34, 0.5].forEach(function (x, i) {
      ctx.beginPath();
      ctx.moveTo(r * x, r * (i % 2 ? 0.12 : -0.07));
      ctx.lineTo(r * (x + 0.02), r * (i % 2 ? 0.05 : 0));
      ctx.stroke();
    });
  }
  function hat(r) { // новогодняя шапка с помпоном; (0, 0) — низ шапки
    var g = ctx.createLinearGradient(-r * 0.8, 0, r * 0.8, 0), i;
    g.addColorStop(0, "#b80f2c");
    g.addColorStop(0.35, "#f0324f");
    g.addColorStop(1, "#8d0a20");
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(-r * 0.76, 0);
    ctx.bezierCurveTo(-r * 0.66, -r * 0.95, r * 0.05, -r * 1.35, r * 0.72, -r * 0.94);
    ctx.quadraticCurveTo(r * 0.98, -r * 0.74, r * 1.02, -r * 0.42);
    ctx.quadraticCurveTo(r * 0.72, -r * 0.62, r * 0.6, -r * 0.52);
    ctx.quadraticCurveTo(r * 0.78, -r * 0.25, r * 0.76, 0);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = "rgba(90, 0, 18, 0.35)"; // складка
    ctx.lineWidth = r * 0.05;
    ctx.beginPath();
    ctx.moveTo(r * 0.6, -r * 0.52);
    ctx.quadraticCurveTo(r * 0.3, -r * 0.8, -r * 0.02, -r * 0.72);
    ctx.stroke();
    // пушистый край и помпон
    for (i = -5; i <= 5; i++) {
      ctx.fillStyle = "#cfdcf5";
      dot(ctx, i * r * 0.155, r * 0.05 + Math.abs(i) * -r * 0.006, r * 0.17);
    }
    for (i = -5; i <= 5; i++) {
      ctx.fillStyle = "#ffffff";
      dot(ctx, i * r * 0.155 - r * 0.01, Math.abs(i) * -r * 0.006, r * 0.15);
    }
    ctx.fillStyle = "#cfdcf5";
    dot(ctx, r * 1.03, -r * 0.33, r * 0.2);
    ctx.fillStyle = "#ffffff";
    dot(ctx, r * 1.01, -r * 0.36, r * 0.175);
  }
  function bucket(r) { // ведро — как в старых сказках
    ctx.save();
    ctx.rotate(-0.16);
    var g = ctx.createLinearGradient(-r * 0.7, 0, r * 0.7, 0);
    g.addColorStop(0, "#2d6fb0");
    g.addColorStop(0.3, "#8fd0ff");
    g.addColorStop(0.55, "#4796d8");
    g.addColorStop(1, "#1c4b80");
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(-r * 0.74, r * 0.02);
    ctx.lineTo(-r * 0.5, -r * 0.98);
    ctx.quadraticCurveTo(0, -r * 1.12, r * 0.5, -r * 0.98);
    ctx.lineTo(r * 0.74, r * 0.02);
    ctx.quadraticCurveTo(0, r * 0.26, -r * 0.74, r * 0.02);
    ctx.fill();
    ctx.lineWidth = r * 0.075;
    ctx.strokeStyle = "#cfeaff";
    ctx.beginPath();
    ctx.moveTo(-r * 0.75, r * 0.01);
    ctx.quadraticCurveTo(0, r * 0.25, r * 0.75, r * 0.01);
    ctx.stroke();
    ctx.lineWidth = r * 0.04;
    ctx.strokeStyle = "rgba(18, 48, 90, 0.45)";
    ctx.beginPath();
    ctx.moveTo(-r * 0.62, -r * 0.5);
    ctx.quadraticCurveTo(0, -r * 0.33, r * 0.62, -r * 0.5);
    ctx.stroke();
    // снег на донышке
    ctx.fillStyle = "#ffffff";
    ctx.beginPath();
    ctx.ellipse(0, -r * 1.03, r * 0.5, r * 0.12, 0, 0, 6.2832);
    ctx.fill();
    ctx.restore();
  }
  // шарф — в цвет страницы друга
  var wool = null;
  function scarf(r) {
    if (!wool) {
      ctx.fillStyle = "#e0234e";
      ctx.fillStyle = getComputedStyle(document.body).getPropertyValue("--accent").trim() || "#e0234e";
      var n = parseInt(String(ctx.fillStyle).slice(1), 16), c = [n >> 16 & 255, n >> 8 & 255, n & 255];
      // слишком светлый на снегу не виден — тогда красный
      if (isNaN(n) || c[0] * 0.3 + c[1] * 0.59 + c[2] * 0.11 > 190 || document.body.getAttribute("data-theme") === "home") c = [224, 35, 78];
      wool = [1, 0.62].map(function (k) { return "rgb(" + c.map(function (v) { return Math.round(v * k); }) + ")"; });
    }
    var g = ctx.createLinearGradient(-r * 0.95, 0, r * 0.95, 0);
    g.addColorStop(0, wool[1]);
    g.addColorStop(0.32, wool[0]);
    g.addColorStop(1, wool[1]);
    // конец шарфа
    ctx.save();
    ctx.translate(r * 0.42, r * 0.9);
    ctx.rotate(-0.12);
    ctx.fillStyle = wool[1];
    ctx.fillRect(-r * 0.17, 0, r * 0.36, r * 0.82);
    ctx.fillStyle = wool[0];
    ctx.fillRect(-r * 0.17, 0, r * 0.3, r * 0.82);
    ctx.fillStyle = "rgba(255, 255, 255, 0.88)";
    ctx.fillRect(-r * 0.17, r * 0.42, r * 0.36, r * 0.1);
    ctx.fillRect(-r * 0.17, r * 0.6, r * 0.36, r * 0.1);
    ctx.strokeStyle = wool[0];
    ctx.lineWidth = Math.max(1, r * 0.045);
    ctx.beginPath();
    for (var i = 0; i < 5; i++) { ctx.moveTo(r * (-0.14 + i * 0.075), r * 0.8); ctx.lineTo(r * (-0.15 + i * 0.08), r * 0.97); }
    ctx.stroke();
    ctx.restore();
    // сам шарф: огибает шею
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(-r * 0.84, r * 0.5);
    ctx.quadraticCurveTo(0, r * 1.02, r * 0.84, r * 0.5);
    ctx.quadraticCurveTo(r * 0.98, r * 0.64, r * 0.88, r * 0.8);
    ctx.quadraticCurveTo(0, r * 1.4, -r * 0.88, r * 0.8);
    ctx.quadraticCurveTo(-r * 0.98, r * 0.64, -r * 0.84, r * 0.5);
    ctx.fill();
    ctx.strokeStyle = "rgba(255, 255, 255, 0.8)";
    ctx.lineWidth = Math.max(1, r * 0.05);
    ctx.beginPath();
    ctx.moveTo(-r * 0.9, r * 0.66);
    ctx.quadraticCurveTo(0, r * 1.22, r * 0.9, r * 0.66);
    ctx.stroke();
  }

  // Наряжается по очереди: пуговицы, руки, глаза, морковка, шарф, шапка. k — от 0 до 1
  // часть наряда появляется, пока k идёт от a до b, чуть «пружиня»
  function part(k, a, b, x, y, fn, r) {
    var t = clamp((k - a) / (b - a), 0, 1) - 1;
    if (t <= -1) return;
    var q = 1 + 2.4 * t * t * t + 1.4 * t * t;
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(q, q);
    fn(r);
    ctx.restore();
  }
  // руки торчат из-за кома p; пока снеговик радуется — машет ими
  function arms(p, k) {
    var wave = Math.sin(k * 34) * 0.3 * (1 - k);
    [-1, 1].forEach(function (d) {
      part(k, 0.1, 0.45, p.x + d * p.r * 0.9, p.y - p.r * 0.18, function (r) { ctx.rotate(-d * wave); twig(d * r); }, p.r);
    });
  }
  function snowman(ps, k, n) {
    var top = ps[ps.length - 1], mid = ps[ps.length - 2], low = ps[0], i;
    part(k, 0, 0.3, mid.x, mid.y, function (r) {
      for (i = 0; i < 3; i++) coal(-r * 0.02, r * (0.12 + i * 0.29), Math.max(1.4, r * 0.075));
    }, mid.r);
    if (low !== mid) part(k, 0.05, 0.35, low.x, low.y, function (r) { coal(0, -r * 0.42, Math.max(1.4, r * 0.065)); coal(0, -r * 0.12, Math.max(1.4, r * 0.065)); }, low.r);
    part(k, 0.25, 0.55, top.x, top.y, function (r) {
      // румянец
      [-1, 1].forEach(function (d) {
        ctx.fillStyle = radial(ctx, d * r * 0.56, r * 0.16, 0, d * r * 0.56, r * 0.16, r * 0.24, [0, "rgba(255, 110, 140, 0.55)", 1, "rgba(255, 110, 140, 0)"]);
        dot(ctx, d * r * 0.56, r * 0.16, r * 0.24);
        coal(d * r * 0.3, -r * 0.17, Math.max(1.5, r * 0.105));
      });
      for (i = -2; i <= 2; i++) coal(i * r * 0.165, r * (0.47 - i * i * 0.045), Math.max(0.9, r * 0.05));
    }, top.r);
    part(k, 0.4, 0.7, top.x + top.r * 0.02, top.y + top.r * 0.04, carrot, top.r);
    part(k, 0.5, 0.8, top.x, top.y, scarf, top.r);
    // шапка падает сверху
    var h = clamp((k - 0.6) / 0.3, 0, 1);
    if (h > 0) part(k, 0.55, 0.75, top.x, top.y - top.r * 0.62 - (1 - h * h) * top.r * 1.6, n % 2 ? hat : bucket, top.r);
  }

  // трещины на коме, который вот-вот раздавит
  function cracks(p, k) {
    ctx.strokeStyle = "rgba(52, 78, 150, " + 0.75 * k + ")";
    ctx.lineWidth = Math.max(1, p.r * 0.05);
    ctx.lineJoin = "round";
    [-0.55, -0.1, 0.35, 0.7].forEach(function (a, i) {
      var x = p.x + a * p.r * 0.7, y = p.y - p.r * 0.62, n = Math.ceil(k * 5);
      ctx.beginPath();
      ctx.moveTo(x, y);
      for (var j = 1; j <= n; j++) ctx.lineTo(x + (j % 2 ? 1 : -0.4) * p.r * 0.13 * (i % 2 ? 1 : -1) + a * j * p.r * 0.07, y + j * p.r * 0.24);
      ctx.stroke();
    });
  }

  // подсказка в тёмной плашке
  function hint(text, x, y, bad) {
    ctx.font = "600 14px Montserrat, system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    var w = ctx.measureText(text).width / 2 + 14;
    x = clamp(x, w + 6, Math.max(w + 6, W - w - 6));
    y = clamp(y, 84, H - 30);
    ctx.fillStyle = bad ? "rgba(122, 16, 44, 0.92)" : "rgba(12, 18, 66, 0.88)";
    ctx.beginPath();
    ctx.arc(x - w + 16, y, 16, Math.PI / 2, Math.PI * 1.5);
    ctx.arc(x + w - 16, y, 16, -Math.PI / 2, Math.PI / 2);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = "#ffffff";
    ctx.fillText(text, x, y + 1);
  }

  // Пунктир: куда встанет ком. Красный — не удержится
  function preview(s) {
    var st = held.over;
    if (!st) {
      if (!learned && held.snow && held.r < 34) hint("Катай по снегу — ком будет расти", held.x, held.y - held.r - 34);
      return;
    }
    var why = misfit(st, held.r), t = positions(st).pop(), y = t.y - s - gap(t.r, held.r);
    ctx.save();
    ctx.setLineDash([9, 7]);
    ctx.lineDashOffset = -performance.now() / 45;
    ctx.lineWidth = 2.5;
    ctx.strokeStyle = "rgba(14, 22, 74, 0.4)"; // тёмная подложка — чтобы было видно и на снегу
    ctx.beginPath();
    ctx.arc(t.x, y + 1.5, held.r, 0, 6.2832);
    ctx.stroke();
    ctx.strokeStyle = why ? "#ff4d6a" : "#ffffff";
    ctx.beginPath();
    ctx.arc(t.x, y, held.r, 0, 6.2832);
    ctx.stroke();
    ctx.restore();
    var up = Math.min(y, held.y) - held.r - 26;
    if (why) hint(why === "heavy" ? "Слишком тяжёлый — раздавит!" : "Четвёртый не удержится", t.x, up, true);
    else if (learned < 2) hint("Отпусти — и встанет", t.x, up);
  }

  function render() {
    var s = sy();
    // холст — ровно там, где сейчас экран
    if (cv.at !== s) { cv.at = s; cv.style.transform = "translateY(" + s + "px)"; }
    ctx.clearRect(0, 0, W, H);

    // следы на краю экрана: «лепёшка» с подтёками
    splats.forEach(function (p) {
      var a = 1 - p.life / p.max;
      ctx.save();
      ctx.globalAlpha = Math.min(1, a * 1.6) * 0.9;
      ctx.fillStyle = "#f4f8ff";
      ctx.translate(p.x, p.y - s);
      ctx.rotate(Math.atan2(p.ny, p.nx));
      ctx.beginPath();
      ctx.ellipse(0, 0, p.r * 0.35, p.r * 1.05, 0, -Math.PI / 2, Math.PI / 2);
      ctx.fill();
      // капельки вокруг
      for (var i = 0; i < 5; i++) {
        var ang = -1.1 + i * 0.55;
        dot(ctx, Math.cos(ang) * p.r * 0.75, Math.sin(ang) * p.r * 1.25, p.r * (0.08 + (i % 2) * 0.05));
      }
      ctx.restore();
    });

    // волна удара
    rings.forEach(function (g) {
      var t = g.life / 28, a0 = Math.atan2(g.ny, g.nx);
      ctx.strokeStyle = "rgba(255, 255, 255, " + (0.7 * (1 - t)) + ")";
      ctx.lineWidth = 2.5 * (1 - t) + 0.5;
      ctx.beginPath();
      ctx.arc(g.x, g.y - s, g.r + (g.max - g.r) * t, g.all ? 0 : a0 - 1.6, g.all ? 6.2832 : a0 + 1.6);
      ctx.stroke();
    });

    // лежащие комья и снеговики — не залезают на верхнее меню
    var nav = document.querySelector(".topnav"), navB = nav ? nav.getBoundingClientRect().bottom : 0;
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, navB, W, H);
    ctx.clip();
    // снеговики под ёлкой держатся за снежное поле, даже если окно поменяло размер
    var f = stacks.some(function (st) { return st.on === "field"; }) && field();
    stacks.forEach(function (st) {
      if (f && st.up != null) st.y = f.bottom + s - st.up;
      var ps = positions(st);
      if (!ps.length) return;
      var low = ps[0], by = baseOf(st) - s, k = st.fall ? st.fall.t / 24 : 0;
      if (by < -60 || ps[ps.length - 1].y - s > H + 120) return;
      ps.forEach(function (p) { p.y -= s; });
      shadow(low.x + low.r * 0.12, by, low.r);
      var a = tilt(st);
      ctx.save();
      if (a) { // качается вокруг нижней точки
        ctx.translate(st.x, by);
        ctx.rotate(a);
        ctx.translate(-st.x, -by);
      }
      // держишь слишком тяжёлый ком над снеговиком — он боится
      if (held && held.over === st && misfit(st, held.r)) ctx.translate(Math.sin(performance.now() / 28) * 1.3, 0);
      ps.forEach(function (p, i) {
        var b = st.balls[i], sq = (b.sq || 1) * (1 - (b.wob || 0) * 0.1);
        if (i) { // тень от верхнего кома на нижнем
          var q = ps[i - 1];
          ctx.save();
          ctx.beginPath();
          ctx.arc(q.x, q.y, q.r, 0, 6.2832);
          ctx.clip();
          shadow(p.x + p.r * 0.06, q.y - q.r * (st.balls[i - 1].sq || 1) * 0.72, p.r * 0.86, 0.75);
          ctx.restore();
        }
        if (ps.length > 1 && !st.fall && i === ps.length - 2) arms(p, st.face);
        ball(p.x, p.y, p.r, 1 + (1 - sq) * 0.6, sq, b.rot);
        if (st.fall && st.fall.why === "heavy" && i === st.fall.i) cracks(p, Math.min(1, k));
      });
      if (ps.length > 1 && !st.fall) snowman(ps, st.face, st.n);
      ctx.restore();
    });
    ctx.restore();

    // снежок прижался к краю: со стороны края он плоский, вдоль края — шире
    impacts.forEach(function (im) {
      var k = im.t / 6, flat = 1 - 0.55 * k, wide = 1 + 0.4 * k;
      var cx = im.x + im.nx * im.r * flat, cy = im.y - s + im.ny * im.r * flat;
      if (im.nx) ball(cx, cy, im.r, flat, wide, im.rot);
      else ball(cx, cy, im.r, wide, flat, im.rot);
      // белая вспышка в месте касания
      ctx.fillStyle = "rgba(255, 255, 255, " + (0.6 * k) + ")";
      if (im.nx) ctx.fillRect(im.x - (im.nx > 0 ? 0 : 3), cy - im.r * wide, 3, im.r * wide * 2);
      else ctx.fillRect(cx - im.r * wide, im.y - s, im.r * wide * 2, 3);
    });

    // летящие — с тенью на снегу
    flying.forEach(function (b) {
      var gy = b.floor != null ? b.floor : groundAt(b.x), h = gy - b.y;
      if (h > 0 && h < 520) shadow(b.x, gy - s, b.r * (1 - h / 1200), 0.75 * (1 - h / 520));
      ball(b.x, b.y - s, b.r, 1, 1, b.rot);
    });

    // осколки, пыль и разлетевшийся наряд
    bits.forEach(function (c) {
      var a = 1 - c.life / c.max;
      if (c.kind === "prop") {
        ctx.save();
        ctx.globalAlpha = Math.min(1, a * 3);
        ctx.translate(c.x, c.y - s);
        ctx.rotate(c.rot);
        c.what(c.r);
        ctx.restore();
      } else if (c.kind === "chunk") {
        ctx.globalAlpha = Math.min(1, a * 1.4);
        ctx.fillStyle = "#ffffff";
        if (c.r > 3) ball(c.x, c.y - s, c.r, 1, 1, c.life * 0.12);
        else dot(ctx, c.x, c.y - s, c.r);
      } else {
        ctx.globalAlpha = a * 0.35;
        ctx.fillStyle = radial(ctx, c.x, c.y - s, 0, c.x, c.y - s, c.r, [0, "rgba(255,255,255,0.9)", 1, "rgba(255,255,255,0)"]);
        dot(ctx, c.x, c.y - s, c.r);
      }
    });
    ctx.globalAlpha = 1;

    if (held) {
      // тень показывает, куда ком упадёт
      if (!held.over && !held.wall) {
        var ff = field(), fl = ff && held.my < ff.bottom + held.r ? floorUnder(ff) : driftY(held.x), up = fl == null ? 1e4 : fl - held.y - held.r * 0.9;
        if (up < 520) shadow(held.x + held.r * 0.1, fl, held.r * (1 - Math.max(0, up) / 1200), 0.85 * (1 - Math.max(0, up) / 520));
      }
      var w = held.wall, r = held.r;
      if (w) { // у края плющится о кромку
        var p = Math.min(1, w.d / r), flat = 1 - 0.5 * p, wide = 1 + 0.3 * p;
        if (w.nx) ball(w.at + w.nx * r * flat, held.y, r, flat, wide, held.rot);
        else ball(held.x, w.at + w.ny * r * flat, r, wide, flat, held.rot);
      } else if (held.sup) { // лежит на снегу или на другом коме — чуть приплюснут снизу
        var z = 1 - 0.07 * Math.min(1, held.sup / r * 2);
        ball(held.x, held.y + r * (1 - z), r, 1 + (1 - z) * 0.5, z, held.rot);
      } else { // только что слепили — ещё мягкий
        var t = (performance.now() - held.born) / 1000, m = Math.sin(t * 11) * 0.07 * Math.max(0, 1 - t * 1.4);
        ball(held.x, held.y, r, 1 + m, 1 - m, held.rot);
      }
      preview(s);
    }
  }

  // Скрипт спит, пока снежков нет: просыпается, когда взяли снег, и засыпает,
  // когда всё улеглось. Стоящие снеговики едут вместе со страницей сами.
  var raf = 0, cool = 0, lastT = 0, spare = 0;
  function wake(n) {
    cool = Math.max(cool, n || 40);
    layer.style.display = "";
    if (!raf) raf = requestAnimationFrame(tick);
  }
  function busy() {
    return held || flying.length || impacts.length || bits.length || rings.length || splats.length ||
      stacks.some(function (st) { return st.fall || st.moving; });
  }
  function tick(now) {
    raf = 0;
    frame++;
    // мир считается ровно 60 раз в секунду — на быстрых мониторах снежки не ускоряются
    var ms = lastT ? now - lastT : 16.67;
    lastT = now;
    spare = Math.min(50, spare + (ms > 12 && ms < 22 ? 16.67 : ms));
    while (spare > 16) { spare -= 16.67; update(); }
    if (drift) {
      settleDrift(1);
      if (drift.dirty) drawDrift();
    }
    render();
    if (busy()) cool = Math.max(cool, 20);
    if (--cool > 0) raf = requestAnimationFrame(tick);
    else {
      lastT = spare = 0;
      if (!stacks.length) layer.style.display = "none"; // пустой холст видеокарте не нужен
    }
  }
  // снегопад заметает следы и во сне, только редко и помаленьку
  setInterval(function () {
    if (!drift || document.hidden) return;
    sizeDrift(); // подвал мог поменять размер
    if (raf) return;
    var top = Math.round(drift.el.getBoundingClientRect().top + sy());
    if (settleDrift(30) || top !== drift.at) {
      drift.at = top;
      drawDrift();
      if (stacks.length) wake(1); // снеговики стоят на снегу — сдвигаем вместе с ним
    }
  }, 500);
  window.addEventListener("scroll", function () { if (stacks.length) wake(2); }, { passive: true });

  resize();
  initDrift();
  if (drift) drawDrift();
  window.addEventListener("resize", function () {
    resize();
    if (drift) { sizeDrift(); drawDrift(); }
    stacks.forEach(function (st) { st.x = clamp(st.x, st.balls[0].r, Math.max(st.balls[0].r, W - st.balls[0].r)); });
    if (stacks.length) wake(2);
  });
})();
