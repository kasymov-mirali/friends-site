// ============================================================
// Снежки и снеговик (на всех страницах).
//  - Зажми сугроб внизу страницы — в руке появится снежок.
//    Води по сугробу, не отпуская, — снежок растёт.
//  - Брось его в край экрана — он сплющивается и разлетается.
//  - Отпусти — снежок падает на сугроб.
//  - Из двух или трёх снежков получается снеговик, четвёртый —
//    и башня качается и разваливается.
//  - Лежащий снежок можно снова взять в руку.
// ============================================================
(function () {

  var cv = document.createElement("canvas");
  cv.id = "snowballs";
  cv.setAttribute("aria-hidden", "true");
  document.body.appendChild(cv);
  var ctx = cv.getContext("2d");
  var W, H, dpr;

  var held = null;    // снежок в руке (координаты экрана)
  var flying = [];    // летящие снежки (координаты страницы)
  var stacks = [];    // лежащие стопки: { x, on: "rope" | "ground", balls: [{ r }] }
  var bits = [];      // осколки и снежная пыль
  var impacts = [];   // снежок сплющивается о край экрана перед тем, как разлететься
  var rings = [];     // волны от удара
  var splats = [];    // снежные следы на краю экрана
  var samples = [];   // последние положения пальца — чтобы понять силу броска
  var suppressClick = false;
  var G = 0.45;       // притяжение
  var MAXR = 30;      // самый большой снежок
  var MAX_STACKS = 10;

  function rand(a, b) { return a + Math.random() * (b - a); }
  function sy() { return window.pageYOffset || document.documentElement.scrollTop || 0; }
  // размер снежка по количеству снега
  function radius(V) { return Math.max(6, Math.min(MAXR, Math.sqrt(V / Math.PI) * 1.5)); }
  function volume(r) { return Math.PI * Math.pow(r / 1.5, 2); }

  function resize() {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    W = window.innerWidth;
    H = window.innerHeight;
    cv.width = W * dpr;
    cv.height = H * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  // ---------- Где «земля» ----------
  // верёвка (с учётом снега на ней), в координатах страницы
  function ropeAt(x) {
    var r = window.snowApi && window.snowApi.rope && window.snowApi.rope(x);
    if (!r || x < r.left || x > r.right) return null;
    return r.top + sy() - r.snow + 3;
  }
  // сугроб над подвалом
  function groundY() {
    var f = document.querySelector("footer");
    return f ? f.getBoundingClientRect().top + sy() + 26 : document.documentElement.scrollHeight - 30;
  }
  function baseOf(st) {
    if (st.on === "rope") {
      var y = ropeAt(st.x);
      return y == null ? groundY() : y;
    }
    return groundY();
  }
  // центры снежков в стопке (снизу вверх)
  function positions(st) {
    var out = [], y = baseOf(st);
    for (var i = 0; i < st.balls.length; i++) {
      var r = st.balls[i].r;
      y = i === 0 ? y - r * 0.92 : y - st.balls[i - 1].r * 0.72 - r * 0.88;
      out.push({ x: st.x, y: y, r: r });
    }
    return out;
  }

  // ---------- Взять снег ----------
  // сугроб внизу страницы (весь белый подвал), точка в координатах экрана
  function onDrift(x, y) {
    var f = document.querySelector("footer");
    if (!f) return false;
    var r = f.getBoundingClientRect();
    return x >= r.left && x <= r.right && y >= r.top + 16 && y <= r.bottom;
  }
  function topBallAt(x, y) {
    for (var i = stacks.length - 1; i >= 0; i--) {
      if (stacks[i].collapse) continue;
      var ps = positions(stacks[i]);
      var t = ps[ps.length - 1];
      if (t && Math.hypot(x - t.x, y - t.y) <= t.r + 6) return { st: stacks[i], i: i, ball: t };
    }
    return null;
  }

  document.addEventListener("pointerdown", function (e) {
    if (held || (e.pointerType === "mouse" && e.button !== 0)) return;
    if (e.target.closest && e.target.closest(".sbar, .lightbox, .topnav")) return;
    var x = e.clientX, y = e.clientY, V = 0;

    var hit = topBallAt(x, y + sy());
    if (hit) {
      // берём лежащий снежок обратно в руку
      V = volume(hit.ball.r);
      hit.st.balls.pop();
      if (!hit.st.balls.length) stacks.splice(hit.i, 1);
    } else if (onDrift(x, y) && !(e.target.closest && e.target.closest("a, button, input, textarea"))) {
      V = 160;
    } else if (window.snowApi && window.snowApi.hasSnow && window.snowApi.hasSnow(x, y)) {
      V = window.snowApi.take(x, y, 10);
    }
    if (V <= 0) return;

    e.preventDefault();
    e.stopPropagation(); // без салюта по клику
    try { e.target.setPointerCapture(e.pointerId); } catch (err) {}
    held = { x: x, y: y, V: V, r: radius(V), id: e.pointerId, born: performance.now() };
    samples = [{ x: x, y: y, t: performance.now() }];
    suppressClick = true;
    document.documentElement.classList.add("holding-snow");
  }, true);

  document.addEventListener("pointermove", function (e) {
    if (!held || e.pointerId !== held.id) return;
    held.x = e.clientX;
    held.y = e.clientY;
    var now = performance.now();
    samples.push({ x: held.x, y: held.y, t: now });
    while (samples.length > 2 && now - samples[0].t > 90) samples.shift();
    // упёрся в край экрана — прижимается, а если сильно — разбивается
    if (pressWall()) return;
    ropeTouch();
    // водишь по снегу — снежок налипает
    if (!held.wall && held.r < MAXR) {
      var add = onDrift(held.x, held.y) ? 7 : (window.snowApi && window.snowApi.take ? window.snowApi.take(held.x, held.y, 4) : 0);
      if (add > 0) {
        held.V += add * 0.8;
        held.r = radius(held.V);
      }
    }
  }, true);

  // Снежок в руке у края экрана: сплющивается о кромку, дальше не идёт.
  // Резко ткнул или продавил — разбивается. true — снежка больше нет.
  function pressWall() {
    var r = held.r, w = null;
    if (held.x < r) w = { nx: 1, ny: 0, d: r - held.x, at: 0 };
    else if (held.x > W - r) w = { nx: -1, ny: 0, d: held.x - (W - r), at: W };
    else if (held.y < r) w = { nx: 0, ny: 1, d: r - held.y, at: 0 };
    else if (held.y > H - r) w = { nx: 0, ny: -1, d: held.y - (H - r), at: H };
    held.wall = w;
    if (!w) return false;
    // скорость, с которой рука давит в край
    var v = 0;
    if (samples.length > 1) {
      var a = samples[samples.length - 2], b = samples[samples.length - 1];
      var dt = Math.max(8, b.t - a.t);
      v = -((b.x - a.x) * w.nx + (b.y - a.y) * w.ny) / dt * 16.67;
    }
    if (w.d < r * 0.9 && v < 24) return false;
    // бах о край
    var s = sy();
    if (w.nx) hitWall({ r: r }, w.at, held.y + s, w.nx, 0, Math.max(v, 8));
    else hitWall({ r: r }, held.x, w.at + s, 0, w.ny, Math.max(v, 8));
    held = null;
    document.documentElement.classList.remove("holding-snow");
    setTimeout(function () { suppressClick = false; }, 60);
    return true;
  }

  // Снежок в руке касается верёвки: лежит на ней сверху (или упирается снизу)
  // и чуть сплющивается. Сильно продавил — проскальзывает на другую сторону.
  function ropeTouch() {
    held.rope = null;
    if (held.wall) return; // край экрана важнее
    var el = document.querySelector(".rope");
    var info = window.snowApi && window.snowApi.rope && window.snowApi.rope(held.x);
    if (!el || !info) { held.side = null; return; } // не над верёвкой
    var rc = el.getBoundingClientRect();
    var top = rc.top - info.snow, bot = rc.bottom, R = held.r;
    // с какой стороны верёвки снежок (запоминаем при первом касании)
    if (held.side == null) held.side = held.y < (top + bot) / 2 ? -1 : 1;
    var d = held.side < 0 ? held.y + R - top : bot - (held.y - R);
    if (d <= 0) return;
    if (d > R + 55) { held.side = -held.side; return; } // сильно продавил — проскочил
    held.rope = { nx: 0, ny: held.side < 0 ? -1 : 1, d: d, at: held.side < 0 ? top : bot, soft: true };
  }

  function letGo(e, cancel) {
    if (!held || e.pointerId !== held.id) return;
    if (!cancel && e.clientX != null) { held.x = e.clientX; held.y = e.clientY; }
    // отпустил, прижав к краю, — снежок остаётся у кромки, а не за ней
    if (held.wall) {
      held.x = Math.max(held.r, Math.min(W - held.r, held.x));
      held.y = Math.max(held.r, Math.min(H - held.r, held.y));
    }
    // отпустил на верёвке — снежок с её поверхности, а не из-под неё
    if (held.rope) held.y = held.rope.at + held.rope.ny * held.r;
    var vx = 0, vy = 0;
    var lastT = samples.length ? samples[samples.length - 1].t : 0;
    // если перед броском рука замерла — снежок просто падает
    if (!cancel && samples.length > 1 && performance.now() - lastT < 70) {
      var a = samples[0], b = samples[samples.length - 1];
      var dt = Math.max(16, b.t - a.t);
      vx = (b.x - a.x) / dt * 16.67;
      vy = (b.y - a.y) / dt * 16.67;
      var sp = Math.hypot(vx, vy);
      if (sp > 42) { vx *= 42 / sp; vy *= 42 / sp; }
    }
    flying.push({ x: held.x, y: held.y + sy(), vx: vx, vy: vy, r: held.r, py: held.y + sy(), spin: 0 });
    held = null;
    document.documentElement.classList.remove("holding-snow");
    setTimeout(function () { suppressClick = false; }, 60);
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
    var n = Math.round(16 + r * 1.3);
    for (var i = 0; i < n; i++) {
      var ang = Math.atan2(ny, nx) + rand(-1.25, 1.25);
      var sp = rand(1.2, 3.5 + power * 0.22);
      bits.push({
        kind: "chunk", x: x, y: y,
        vx: Math.cos(ang) * sp, vy: Math.sin(ang) * sp - rand(0, 2),
        r: rand(0.8, 1.2 + r * 0.16), life: 0, max: rand(45, 95)
      });
    }
    for (var k = 0; k < 9; k++) {
      var a2 = Math.atan2(ny, nx) + rand(-1.4, 1.4);
      bits.push({
        kind: "puff", x: x, y: y,
        vx: Math.cos(a2) * rand(0.3, 1.4), vy: Math.sin(a2) * rand(0.3, 1.4) - 0.3,
        r: rand(r * 0.5, r * 1.1), life: 0, max: rand(40, 70)
      });
    }
    rings.push({ x: x, y: y, r: r * 0.6, max: r * 3.2, life: 0, nx: nx, ny: ny });
    if (edge) splats.push({ x: x, y: y, r: r * 1.15, nx: nx, ny: ny, life: 0, max: 300, drip: rand(0.03, 0.08) });
    if (bits.length > 600) bits.splice(0, bits.length - 600);
  }

  // ---------- Положить снежок ----------
  function place(b, on) {
    // рядом уже есть стопка — кладём сверху
    for (var i = 0; i < stacks.length; i++) {
      var st = stacks[i];
      if (st.on === on && Math.abs(st.x - b.x) < st.balls[0].r + b.r * 0.6) {
        if (st.collapse) { shatter(b.x, b.y, b.r, 0, -1, 4, false); return; }
        stackOn(st, b);
        return;
      }
    }
    stacks.push({ x: b.x, on: on, balls: [{ r: b.r }], born: performance.now() });
    if (stacks.length > MAX_STACKS) {
      var old = stacks.shift();
      var ps = positions(old);
      ps.forEach(function (p) { shatter(p.x, p.y, p.r, 0, -1, 2, false); });
    }
  }

  function stackOn(st, b) {
    // снежок встаёт ровно по центру, чуть «прилипая»
    st.balls.push({ r: b.r, wobble: 1 });
    // больше трёх — башня качается и разваливается
    if (st.balls.length > 3) {
      st.collapse = 1;
      st.dir = Math.random() < 0.5 ? -1 : 1;
      return;
    }
    // из двух и из трёх снежков — снеговик
    if (st.balls.length >= 2) {
      var top = positions(st).pop();
      if (window.fxBurst) window.fxBurst(top.x, top.y - sy() - top.r, 0.6);
    }
  }

  // наклон башни, которая вот-вот развалится
  function tilt(st) {
    if (!st.collapse) return 0;
    var k = st.collapse / 26;
    return st.dir * (k * k * 0.55) + Math.sin(st.collapse * 0.9) * 0.05 * (1 - k);
  }

  // башня развалилась: снежки скатываются в стороны и разбиваются
  function crumble(st) {
    var ps = positions(st), base = baseOf(st), a = tilt(st);
    ps.forEach(function (p, i) {
      var dx = p.x - st.x, dy = p.y - base;
      flying.push({
        x: st.x + dx * Math.cos(a) - dy * Math.sin(a),
        y: base + dx * Math.sin(a) + dy * Math.cos(a),
        vx: st.dir * rand(1, 2.2) * (0.6 + i * 0.8) + rand(-0.5, 0.5),
        vy: -rand(0.5, 2.5) - i * 0.4,
        r: p.r, spin: 0, crumble: true
      });
    });
  }

  // удар о край экрана: снежок долетает до кромки и сплющивается
  function hitWall(b, wx, wy, nx, ny, sp) {
    impacts.push({ x: wx, y: wy, r: b.r, nx: nx, ny: ny, sp: sp, t: 0 });
  }

  // столкновения на одном маленьком шаге; true — снежок «закончился»
  function collide(b, sp, s, gy) {
    // край экрана
    if (b.x - b.r <= 0) { hitWall(b, 0, b.y, 1, 0, sp); return true; }
    if (b.x + b.r >= W) { hitWall(b, W, b.y, -1, 0, sp); return true; }
    if (b.y - b.r - s <= 0 && b.vy < 0) { hitWall(b, b.x, s, 0, 1, sp); return true; }

    // попал в стопку / снеговика
    for (var k = stacks.length - 1; k >= 0; k--) {
      var st = stacks[k], ps = positions(st);
      if (st.collapse) continue;
      for (var m = 0; m < ps.length; m++) {
        var p = ps[m];
        if (Math.hypot(b.x - p.x, b.y - p.y) >= b.r + p.r * 0.85) continue;
        var isTop = m === ps.length - 1;
        if (!b.crumble && isTop && b.vy > 0 && b.y < p.y && sp < 15) {
          stackOn(st, b);
        } else {
          // сильный удар сбивает верхний снежок
          shatter(b.x, b.y, b.r, (b.x - p.x) / p.r, -0.6, sp, false);
          if (sp > 14 && !b.crumble) {
            var t = ps[ps.length - 1];
            st.balls.pop();
            shatter(t.x, t.y, t.r, b.vx > 0 ? 1 : -1, -0.5, sp, false);
            if (!st.balls.length) stacks.splice(k, 1);
          }
        }
        return true;
      }
    }

    // верёвка (только если летит сверху вниз)
    var ry = ropeAt(b.x);
    if (ry != null && b.vy > 0 && b.py + b.r <= ry && b.y + b.r >= ry) {
      if (sp > 17 || b.crumble) shatter(b.x, ry, b.r, 0, -1, Math.max(sp, 6), false);
      else place(b, "rope");
      return true;
    }
    // сугроб внизу страницы
    if (b.y + b.r >= gy) {
      if (sp > 22 || b.crumble) shatter(b.x, gy, b.r, 0, -1, Math.max(sp, 6), false);
      else place(b, "ground");
      return true;
    }
    return false;
  }

  // ---------- Обновление ----------
  function update() {
    var s = sy(), gy = groundY();

    for (var i = flying.length - 1; i >= 0; i--) {
      var b = flying[i];
      b.vy += G;
      b.vx *= 0.995;
      b.spin += b.vx * 0.03;
      var sp = Math.hypot(b.vx, b.vy);
      // быстрый снежок двигаем мелкими шагами — так он честно касается края
      var n = Math.max(1, Math.ceil(sp / Math.max(3, b.r * 0.4)));
      var gone = false;
      for (var q = 0; q < n && !gone; q++) {
        b.py = b.y;
        b.x += b.vx / n;
        b.y += b.vy / n;
        gone = collide(b, sp, s, gy);
      }
      if (gone) flying.splice(i, 1);
    }

    // сплющивание о край, потом — разлетается
    for (var w = impacts.length - 1; w >= 0; w--) {
      var im = impacts[w];
      if (++im.t >= 6) {
        shatter(im.x, im.y, im.r, im.nx, im.ny === 0 ? -0.25 : im.ny, im.sp, true);
        impacts.splice(w, 1);
      }
    }

    // башни выше трёх снежков качаются и падают
    for (var c2 = stacks.length - 1; c2 >= 0; c2--) {
      var stc = stacks[c2];
      if (stc.collapse && ++stc.collapse > 26) {
        crumble(stc);
        stacks.splice(c2, 1);
      }
    }

    for (var j = bits.length - 1; j >= 0; j--) {
      var c = bits[j];
      c.life++;
      if (c.kind === "chunk") {
        c.vy += G * 0.7;
        c.vx *= 0.985;
      } else {
        c.vx *= 0.96;
        c.vy = c.vy * 0.96 + 0.02;
        c.r += 0.25;
      }
      c.x += c.vx;
      c.y += c.vy;
      if (c.life > c.max || c.y > gy + 20) bits.splice(j, 1);
    }
    for (var q = rings.length - 1; q >= 0; q--) if (++rings[q].life > 28) rings.splice(q, 1);
    for (var z = splats.length - 1; z >= 0; z--) {
      var sp2 = splats[z];
      sp2.life++;
      sp2.y += sp2.drip; // потихоньку сползает
      if (sp2.life > sp2.max) splats.splice(z, 1);
    }
  }

  // ---------- Рисование ----------
  function ball(x, y, r, sx, syy) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(sx || 1, syy || 1);
    var g = ctx.createRadialGradient(-r * 0.35, -r * 0.4, r * 0.1, 0, 0, r);
    g.addColorStop(0, "#ffffff");
    g.addColorStop(0.55, "#eef4fb");
    g.addColorStop(1, "#b7c8de");
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fill();
    // зернистость снега
    ctx.fillStyle = "rgba(150, 175, 205, 0.28)";
    for (var i = 0; i < 6; i++) {
      var a = i * 2.4 + r, d = r * (0.3 + (i % 3) * 0.2);
      ctx.beginPath();
      ctx.arc(Math.cos(a) * d, Math.sin(a) * d, Math.max(0.8, r * 0.07), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  function shadow(x, y, r) {
    ctx.fillStyle = "rgba(0, 10, 30, 0.25)";
    ctx.beginPath();
    ctx.ellipse(x, y, r * 0.9, r * 0.22, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // лицо, пуговицы, руки-веточки, шарф и шапка
  function snowman(ps) {
    // из двух снежков: нижний — тело, верхний — голова
    var mid = ps.length === 2 ? ps[0] : ps[1], top = ps[ps.length - 1];
    // руки
    ctx.strokeStyle = "#6b4226";
    ctx.lineWidth = Math.max(1.5, mid.r * 0.09);
    ctx.lineCap = "round";
    [-1, 1].forEach(function (d) {
      var x0 = mid.x + d * mid.r * 0.8, y0 = mid.y - mid.r * 0.2;
      var x1 = x0 + d * mid.r * 1.1, y1 = y0 - mid.r * 0.6;
      ctx.beginPath();
      ctx.moveTo(x0, y0);
      ctx.lineTo(x1, y1);
      ctx.moveTo(x0 + d * mid.r * 0.7, y0 - mid.r * 0.38);
      ctx.lineTo(x0 + d * mid.r * 0.8, y0 - mid.r * 0.75);
      ctx.stroke();
    });
    // пуговицы
    ctx.fillStyle = "#1d1d26";
    for (var i = 0; i < 3; i++) {
      ctx.beginPath();
      ctx.arc(mid.x, mid.y - mid.r * 0.45 + i * mid.r * 0.42, Math.max(1.3, mid.r * 0.09), 0, Math.PI * 2);
      ctx.fill();
    }
    // шарф
    var sy0 = top.y + top.r * 0.82;
    ctx.fillStyle = "#e0234e";
    ctx.beginPath();
    ctx.ellipse(top.x, sy0, top.r * 0.95, top.r * 0.22, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillRect(top.x + top.r * 0.25, sy0, top.r * 0.32, top.r * 0.9);
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(top.x + top.r * 0.25, sy0 + top.r * 0.45, top.r * 0.32, top.r * 0.12);
    // глаза и улыбка-угольки
    ctx.fillStyle = "#1d1d26";
    [-1, 1].forEach(function (d) {
      ctx.beginPath();
      ctx.arc(top.x + d * top.r * 0.32, top.y - top.r * 0.2, Math.max(1.4, top.r * 0.1), 0, Math.PI * 2);
      ctx.fill();
    });
    for (var k = -2; k <= 2; k++) {
      ctx.beginPath();
      // улыбка дугой: в середине ниже, по краям выше
      ctx.arc(top.x + k * top.r * 0.17, top.y + top.r * 0.44 - k * k * top.r * 0.05, Math.max(0.9, top.r * 0.055), 0, Math.PI * 2);
      ctx.fill();
    }
    // нос-морковка
    ctx.fillStyle = "#ff8a1f";
    ctx.beginPath();
    ctx.moveTo(top.x, top.y - top.r * 0.06);
    ctx.lineTo(top.x + top.r * 0.75, top.y + top.r * 0.06);
    ctx.lineTo(top.x, top.y + top.r * 0.16);
    ctx.closePath();
    ctx.fill();
    // шапка
    var hy = top.y - top.r * 0.72;
    ctx.fillStyle = "#c8102e";
    ctx.beginPath();
    ctx.moveTo(top.x - top.r * 0.75, hy);
    ctx.quadraticCurveTo(top.x - top.r * 0.2, hy - top.r * 1.1, top.x + top.r * 0.55, hy - top.r * 0.9);
    ctx.lineTo(top.x + top.r * 0.75, hy);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(top.x - top.r * 0.8, hy - top.r * 0.08, top.r * 1.6, top.r * 0.22);
    ctx.beginPath();
    ctx.arc(top.x + top.r * 0.58, hy - top.r * 0.92, top.r * 0.17, 0, Math.PI * 2);
    ctx.fill();
  }

  function render() {
    var s = sy();
    ctx.clearRect(0, 0, W, H);

    // следы на краю экрана: «лепёшка» с подтёками
    splats.forEach(function (p) {
      var a = 1 - p.life / p.max;
      var x = p.x, y = p.y - s;
      ctx.save();
      ctx.globalAlpha = Math.min(1, a * 1.6) * 0.9;
      ctx.fillStyle = "#f4f8ff";
      ctx.translate(x, y);
      ctx.rotate(Math.atan2(p.ny, p.nx));
      ctx.beginPath();
      ctx.ellipse(0, 0, p.r * 0.35, p.r * 1.05, 0, -Math.PI / 2, Math.PI / 2);
      ctx.fill();
      // капельки вокруг
      for (var i = 0; i < 5; i++) {
        var ang = -1.1 + i * 0.55;
        ctx.beginPath();
        ctx.arc(Math.cos(ang) * p.r * 0.75, Math.sin(ang) * p.r * 1.25, p.r * (0.08 + (i % 2) * 0.05), 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    });

    // волна удара
    rings.forEach(function (g) {
      var t = g.life / 28;
      ctx.strokeStyle = "rgba(255, 255, 255, " + (0.7 * (1 - t)) + ")";
      ctx.lineWidth = 2.5 * (1 - t) + 0.5;
      ctx.beginPath();
      var a0 = Math.atan2(g.ny, g.nx);
      ctx.arc(g.x, g.y - s, g.r + (g.max - g.r) * t, a0 - 1.6, a0 + 1.6);
      ctx.stroke();
    });

    // лежащие снежки и снеговики — не залезают на верхнее меню
    var nav = document.querySelector(".topnav");
    var navB = nav ? nav.getBoundingClientRect().bottom : 0;
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, navB, W, H);
    ctx.clip();
    stacks.forEach(function (st) {
      var ps = positions(st);
      if (!ps.length) return;
      var by = ps[0].y + ps[0].r * 0.92 - s;
      if (by < -100 || ps[ps.length - 1].y - s > H + 100) return;
      shadow(st.x, by, ps[0].r);
      var a = tilt(st);
      ctx.save();
      if (a) {
        // качается вокруг нижней точки
        ctx.translate(st.x, by);
        ctx.rotate(a);
        ctx.translate(-st.x, -by);
      }
      ps.forEach(function (p, i) {
        var b = st.balls[i], sq = 1;
        if (b.wobble) { b.wobble *= 0.85; if (b.wobble < 0.02) b.wobble = 0; sq = 1 - b.wobble * 0.15; }
        ball(p.x, p.y - s, p.r, 2 - sq, sq);
      });
      if (ps.length >= 2 && ps.length <= 3 && !st.collapse) {
        ctx.translate(0, -s);
        snowman(ps);
      }
      ctx.restore();
    });
    ctx.restore();

    // снежок прижался к краю: со стороны края он плоский, вдоль края — шире
    impacts.forEach(function (im) {
      var k = im.t / 6;
      var flat = 1 - 0.55 * k, wide = 1 + 0.4 * k;
      var cx = im.x + im.nx * im.r * flat, cy = im.y - s + im.ny * im.r * flat;
      if (im.nx) ball(cx, cy, im.r, flat, wide);
      else ball(cx, cy, im.r, wide, flat);
      // белая вспышка в месте касания
      ctx.fillStyle = "rgba(255, 255, 255, " + (0.6 * k) + ")";
      if (im.nx) ctx.fillRect(im.x - (im.nx > 0 ? 0 : 3), cy - im.r * wide, 3, im.r * wide * 2);
      else ctx.fillRect(cx - im.r * wide, im.y - s, im.r * wide * 2, 3);
    });

    // летящие
    flying.forEach(function (b) {
      ball(b.x, b.y - s, b.r);
    });

    // осколки и пыль
    bits.forEach(function (c) {
      var a = 1 - c.life / c.max;
      if (c.kind === "chunk") {
        ctx.globalAlpha = Math.min(1, a * 1.4);
        ctx.fillStyle = "#ffffff";
        ctx.beginPath();
        ctx.arc(c.x, c.y - s, c.r, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.globalAlpha = a * 0.35;
        var g = ctx.createRadialGradient(c.x, c.y - s, 0, c.x, c.y - s, c.r);
        g.addColorStop(0, "rgba(255,255,255,0.9)");
        g.addColorStop(1, "rgba(255,255,255,0)");
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(c.x, c.y - s, c.r, 0, Math.PI * 2);
        ctx.fill();
      }
    });
    ctx.globalAlpha = 1;

    // снежок в руке: чуть «мнётся», пока лепишь; у края — плющится о кромку
    if (held) {
      var w = held.wall || held.rope;
      if (w) {
        var press = Math.min(1, w.d / held.r) * (w.soft ? 0.6 : 1);
        var flat = 1 - 0.5 * press, wide = 1 + 0.3 * press;
        if (w.nx) ball(w.at + w.nx * held.r * flat, held.y, held.r, flat, wide);
        else ball(held.x, w.at + w.ny * held.r * flat, held.r, wide, flat);
      } else {
        var t = (performance.now() - held.born) / 1000;
        var k = 1 + Math.sin(t * 9) * 0.04;
        ball(held.x, held.y, held.r, k, 2 - k);
      }
    }
  }

  function tick() {
    update();
    render();
    requestAnimationFrame(tick);
  }

  resize();
  window.addEventListener("resize", resize);
  requestAnimationFrame(tick);
})();
