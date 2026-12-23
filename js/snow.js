// ============================================================
// Падающие частицы на фоне. У каждого человека своё:
// снег, листья, неон, код, осколки, блёстки, конфетти, монеты...
//
// Снег «живой»: есть глубина (дальние снежинки мелкие и медленные,
// ближние — крупные и мягкие), меняющийся ветер с порывами.
// На главной снег копится на шариках друзей и осыпается с них.
// ============================================================
(function () {
  var canvas = document.getElementById("snow");
  if (!canvas) return;
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

  var ctx = canvas.getContext("2d");
  var theme = document.body.getAttribute("data-theme") || "home";
  var W, H, dpr;
  var particles = []; // основной поток
  var spill = [];     // снег, который осыпался с шариков

  // Настройки частиц для каждой темы
  var STYLES = {
    home:     { kinds: ["snow"], colors: ["#ffffff"] },
    vadim:    { kinds: ["snow", "snow", "confetti"], colors: ["#ffffff", "#ffffff", "#9a9a9a", "#d11a1a"] },
    zukha:    { kinds: ["snow", "gem"], colors: ["#d1fae5", "#10b981", "#c084fc"] },
    lili:     { kinds: ["leaf", "snow"], colors: ["#e07a1f", "#c2410c", "#f4c95d", "#9a3412", "#ffffff"] },
    slava:    { kinds: ["glow", "snow"], colors: ["#ff3d6e", "#5ee7ff", "#ffd166", "#eef8ff"] },
    anton:    { kinds: ["code"], colors: ["#39ff88", "#7dd3fc"] },
    ira:      { kinds: ["heart", "sparkle", "snow"], colors: ["#d1193f", "#e8c4b0", "#ffd6a5", "#ffffff"] },
    katya:    { kinds: ["sparkle", "snow"], colors: ["#ff5fa2", "#f7c873", "#ffffff"] },
    katyusha: { kinds: ["snow", "snow", "heart"], colors: ["#f1e4dd", "#d9a3ae", "#a9cfc2"] },
    lena:     { kinds: ["confetti"], colors: ["#ff3e8a", "#ffe14d", "#3ee0ff", "#7c3aed", "#ffffff"] },
    lyokha:   { kinds: ["snow", "snow", "code"], colors: ["#e6eefc", "#3b82f6", "#34d399"] },
    vadik:    { kinds: ["snow", "snow", "coin", "sparkle"], colors: ["#ffffff", "#f5c542", "#ff5a36"] },
    lera:     { kinds: ["snow", "heart", "sparkle"], colors: ["#ffffff", "#ff4fd8", "#c084fc"] }
  };
  var style = STYLES[theme] || STYLES.home;
  var CODE = ["0", "1", "{", "}", ";", "=>", "</>", "()", "*", "2027"];

  function pick(arr) {
    return arr[Math.floor(Math.random() * arr.length)];
  }
  function rand(a, b) {
    return a + Math.random() * (b - a);
  }

  // ---------- Мягкая снежинка: заранее рисуем «пушистый» кружок ----------
  var sprites = {};
  function sprite(color) {
    if (sprites[color]) return sprites[color];
    var c = document.createElement("canvas");
    c.width = c.height = 64;
    var g = c.getContext("2d");
    var gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    gr.addColorStop(0, color);
    gr.addColorStop(0.3, color);
    gr.addColorStop(0.55, hexA(color, 0.45));
    gr.addColorStop(1, hexA(color, 0));
    g.fillStyle = gr;
    g.fillRect(0, 0, 64, 64);
    sprites[color] = c;
    return c;
  }
  function hexA(hex, a) {
    var n = parseInt(hex.slice(1), 16);
    return "rgba(" + ((n >> 16) & 255) + "," + ((n >> 8) & 255) + "," + (n & 255) + "," + a + ")";
  }

  // ---------- Ветерок от курсора: снег рядом с мышкой/пальцем летит туда же ----------
  var cur = { x: -9999, y: -9999, vx: 0, vy: 0, t: 0 };
  var BREEZE_R = 200; // радиус, в котором чувствуется ветерок
  window.addEventListener("pointermove", function (e) {
    var now = performance.now();
    if (cur.t && now - cur.t < 120) {
      var k = 16.67 / Math.max(8, now - cur.t);
      cur.vx = cur.vx * 0.4 + (e.clientX - cur.x) * k * 0.6;
      cur.vy = cur.vy * 0.4 + (e.clientY - cur.y) * k * 0.6;
    }
    cur.x = e.clientX;
    cur.y = e.clientY;
    cur.t = now;
  }, { passive: true });

  function breeze(p, dt) {
    if (Math.abs(cur.vx) + Math.abs(cur.vy) > 0.4) {
      var dx = p.x - cur.x, dy = p.y - cur.y, d2 = dx * dx + dy * dy;
      if (d2 < BREEZE_R * BREEZE_R) {
        var f = 1 - Math.sqrt(d2) / BREEZE_R;
        f *= f * (0.5 + p.z) * dt;
        p.wx += cur.vx * f * 0.06;
        p.wy += cur.vy * f * 0.035;
        if (p.wx > 5) p.wx = 5; else if (p.wx < -5) p.wx = -5;
        if (p.wy > 3) p.wy = 3; else if (p.wy < -3) p.wy = -3;
      }
    }
    if (p.wx || p.wy) {
      p.x += p.wx * dt;
      p.y += p.wy * dt;
      var damp = Math.pow(0.955, dt); // толчок затухает плавно
      p.wx *= damp;
      p.wy *= damp;
      if (Math.abs(p.wx) < 0.01) p.wx = 0;
      if (Math.abs(p.wy) < 0.01) p.wy = 0;
    }
  }

  // ---------- Ветер: плавные волны + редкие порывы ----------
  var wind = 0, gust = 0, gustTarget = 0, nextGust = 0;
  function updateWind(t, dt) {
    if (t > nextGust) {
      gustTarget = Math.random() < 0.35 ? rand(-0.9, 0.9) : 0;
      nextGust = t + rand(3000, 9000);
    }
    gust += (gustTarget - gust) * 0.01 * dt;
    wind = Math.sin(t * 0.00035) * 0.35 + Math.sin(t * 0.0011 + 1.7) * 0.15 + gust;
  }

  function resize() {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    W = canvas.clientWidth;
    H = canvas.clientHeight;
    canvas.width = W * dpr;
    canvas.height = H * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function make(initial) {
    var kind = pick(style.kinds);
    // Белый снег не красим в цвет листьев и т.п.
    var color = kind === "snow" ? (theme === "lili" || theme === "katya" ? "#ffffff" : pick(style.colors)) : pick(style.colors);
    // Глубина: 0 — далеко (мелкие, медленные), 1 — близко. Дальних больше.
    var z = Math.pow(Math.random(), 1.7);
    var snow = kind === "snow";
    return {
      kind: kind,
      color: color,
      z: z,
      x: initial ? Math.random() * W : rand(-120, W + 120) - wind * 150,
      y: initial ? Math.random() * H : rand(-40, -8),
      py: 0,
      r: snow ? 0.6 + z * 3.2 : 4 + Math.random() * 6,
      vy: snow ? 0.22 + z * 0.95 + Math.random() * 0.15 : 0.35 + Math.random() * (kind === "leaf" || kind === "confetti" ? 1.2 : 0.9),
      vx: snow ? 0 : (Math.random() - 0.5) * 0.4,
      rot: Math.random() * Math.PI * 2,
      vr: (Math.random() - 0.5) * 0.05,
      sway: Math.random() * Math.PI * 2,
      swaySpeed: snow ? rand(0.008, 0.03) : 0.015,
      swayAmp: snow ? rand(0.12, 0.55) : 0.4,
      alpha: snow ? 0.3 + z * 0.65 : 0.5 + Math.random() * 0.5,
      wx: 0, wy: 0, // толчок от ветерка курсора
      text: pick(CODE)
    };
  }

  function draw(p) {
    if (p.kind === "snow") {
      // мягкий кружок; ближние снежинки чуть крупнее и «размытее»
      var R = p.r * (1.6 + p.z * 0.9);
      ctx.globalAlpha = p.alpha;
      ctx.drawImage(sprite(p.color), p.x - R, p.y - R, R * 2, R * 2);
      return;
    }

    ctx.save();
    ctx.globalAlpha = p.alpha;
    ctx.translate(p.x, p.y);
    ctx.rotate(p.rot);
    ctx.fillStyle = p.color;
    ctx.strokeStyle = p.color;

    switch (p.kind) {
      case "dot":
        ctx.beginPath();
        ctx.arc(0, 0, p.r * 0.5, 0, Math.PI * 2);
        ctx.fill();
        break;
      case "glow":
        ctx.shadowColor = p.color;
        ctx.shadowBlur = 12;
        ctx.beginPath();
        ctx.arc(0, 0, p.r * 0.35, 0, Math.PI * 2);
        ctx.fill();
        break;
      case "gem":
        ctx.beginPath();
        ctx.moveTo(0, -p.r);
        ctx.lineTo(p.r * 0.6, 0);
        ctx.lineTo(0, p.r);
        ctx.lineTo(-p.r * 0.6, 0);
        ctx.closePath();
        ctx.fill();
        break;
      case "leaf":
        ctx.beginPath();
        ctx.ellipse(0, 0, p.r, p.r * 0.5, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = p.alpha * 0.5;
        ctx.strokeStyle = "#3b1a08";
        ctx.lineWidth = 0.8;
        ctx.beginPath();
        ctx.moveTo(-p.r, 0);
        ctx.lineTo(p.r * 1.3, 0);
        ctx.stroke();
        break;
      case "code":
        ctx.rotate(-p.rot);
        ctx.font = "600 " + (10 + p.r) + "px 'JetBrains Mono', monospace";
        ctx.globalAlpha = p.alpha * 0.35;
        ctx.fillText(p.text, 0, 0);
        break;
      case "shard":
        ctx.beginPath();
        ctx.moveTo(0, -p.r * 1.2);
        ctx.lineTo(p.r * 0.35, p.r * 0.6);
        ctx.lineTo(-p.r * 0.25, p.r * 0.3);
        ctx.closePath();
        ctx.fill();
        break;
      case "sparkle":
        ctx.beginPath();
        for (var i = 0; i < 4; i++) {
          ctx.rotate(Math.PI / 2);
          ctx.moveTo(0, 0);
          ctx.quadraticCurveTo(p.r * 0.15, p.r * 0.15, 0, p.r);
          ctx.quadraticCurveTo(-p.r * 0.15, p.r * 0.15, 0, 0);
        }
        ctx.fill();
        break;
      case "heart":
        var s = p.r * 0.12;
        ctx.scale(s, s);
        ctx.beginPath();
        ctx.moveTo(0, 3);
        ctx.bezierCurveTo(-6, -2, -3, -7, 0, -3);
        ctx.bezierCurveTo(3, -7, 6, -2, 0, 3);
        ctx.fill();
        break;
      case "confetti":
        ctx.fillRect(-p.r / 2, -p.r / 4, p.r, p.r / 2);
        break;
      case "coin":
        ctx.scale(Math.cos(p.sway * 2), 1); // «переворачивается» в полёте
        ctx.beginPath();
        ctx.arc(0, 0, p.r * 0.8, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = p.alpha * 0.6;
        ctx.strokeStyle = "#8a6d1f";
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.arc(0, 0, p.r * 0.55, 0, Math.PI * 2);
        ctx.stroke();
        break;
    }
    ctx.restore();
  }

  // Движение одной частицы
  function move(p, dt) {
    p.py = p.y;
    p.sway += p.swaySpeed * dt;
    if (p.kind === "snow") {
      // ближние снежинки ветер сносит заметнее (так кажется из-за глубины)
      var drift = wind * (0.35 + p.z * 0.9);
      p.x += (drift + Math.sin(p.sway) * p.swayAmp + p.vx) * dt;
      if (p.vx) p.vx *= Math.pow(0.97, dt);
      // осыпавшийся снег сначала медленный, потом разгоняется
      if (p.fall != null && p.fall < p.vy) p.fall = Math.min(p.vy, p.fall + 0.035 * dt);
      p.y += (p.fall != null ? p.fall : p.vy) * dt;
    } else {
      p.x += (p.vx + Math.sin(p.sway) * 0.4 + wind * 0.3) * dt;
      p.y += p.vy * dt;
      p.rot += p.vr * dt;
    }
    breeze(p, dt);
  }

  function count() {
    // Меньше частиц на телефонах
    return Math.round(Math.min(170, (W * H) / 11000));
  }

  // ============================================================
  // Сугробы на шариках (только на главной)
  // У каждого шарика — «карта высоты» снега по столбикам 2 px.
  // Снег съезжает, если склон слишком крутой, и сыплется с краёв.
  // ============================================================
  var piles = [];
  var COL = 2;        // ширина столбика, px
  var CAP = 30;       // запас сверху для сугроба, px
  var REPOSE = 0.75;  // насколько крутой склон держит снег
  var MAXH = 18;      // выше этого сугроб обваливается

  // el — на чём лежит снег, host — куда положить холст со снегом,
  // flat — ровная поверхность (верёвка), иначе купол шарика
  function addPile(el, host, flat) {
    var cv = document.createElement("canvas");
    cv.className = "snowcap";
    cv.setAttribute("aria-hidden", "true");
    host.appendChild(cv);
    // узкая полоска над снегом, за которую можно взяться (страница при этом прокручивается как обычно)
    var grip = document.createElement("div");
    grip.className = "snowgrip";
    grip.setAttribute("aria-hidden", "true");
    host.appendChild(grip);
    var pile = { toy: el, cv: cv, grip: grip, cx: cv.getContext("2d"), flat: flat, n: 0, h: null, base: null, spillL: 0, spillR: 0, nextDrop: 0, dirty: true };
    piles.push(pile);
    return pile;
  }

  function setupPiles() {
    if (theme !== "home") return;
    // красно-белая верёвка, на которой висят шарики
    var rope = document.querySelector(".rope");
    if (rope) piles.rope = addPile(rope, rope, true);
    var cards = document.querySelectorAll(".friend-card");
    Array.prototype.forEach.call(cards, function (card) {
      var toy = card.querySelector(".toy");
      if (!toy) return;
      var pile = addPile(toy, card, false);
      // Задел сам шарик — снег с него осыпается (над снегом можно спокойно водить, чтобы взять снежок)
      toy.addEventListener("mouseenter", function () { shake(pile, 0.5); });
    });
    layoutPiles(true);
  }

  // Форма верхушки шарика: скругление из CSS (border-radius)
  function layoutPiles(first) {
    piles.forEach(function (p) {
      var w = p.toy.offsetWidth, hh = p.toy.offsetHeight;
      if (!w) return;
      var cs = getComputedStyle(p.toy);
      var rt = parseFloat(cs.borderTopLeftRadius) || 0;
      var rb = parseFloat(cs.borderBottomLeftRadius) || 0;
      var r = p.flat ? 0 : (rt ? rt * Math.min(1, w / (2 * rt), hh / (rt + rb)) : 0);
      var n = Math.ceil(w / COL);
      var old = p.h;
      p.h = new Float32Array(n);
      p.base = new Float32Array(n);
      for (var i = 0; i < n; i++) {
        var x = (i + 0.5) * COL;
        var d = x < r ? r - x : (x > w - r ? x - (w - r) : 0);
        p.base[i] = r - Math.sqrt(Math.max(0, r * r - d * d));
        if (old && old.length) p.h[i] = old[Math.min(old.length - 1, Math.round(i * old.length / n))];
        // Сразу немного снега на макушке, чтобы было зимне с первой секунды
        else if (first) p.h[i] = p.flat ? 4 + Math.sin(i * 0.07) * 1.5 + Math.sin(i * 0.23) : Math.max(0, 8 - p.base[i] * 0.4);
      }
      p.n = n; p.w = w; p.r = r;
      // неровности кромки, чтобы снег выглядел пушистым, а не как линейка
      p.fluff = new Float32Array(n);
      var ph1 = Math.random() * 6, ph2 = Math.random() * 6;
      for (i = 0; i < n; i++) p.fluff[i] = Math.sin(i * 0.55 + ph1) * 0.6 + Math.sin(i * 1.7 + ph2) * 0.35;
      // зона захвата: над верёвкой целиком, у шарика — только макушка
      var gw = p.flat ? w : Math.max(40, w - r * 1.1);
      p.grip.style.left = (w - gw) / 2 + "px";
      p.grip.style.width = gw + "px";
      p.grip.style.top = -22 + "px";
      p.grip.style.height = (p.flat ? 30 : 40) + "px";
      p.cv.style.top = -CAP + "px";
      p.cv.style.width = w + "px";
      p.cv.style.height = CAP + r + 4 + "px";
      p.cv.width = Math.round(w * dpr);
      p.cv.height = Math.round((CAP + r + 4) * dpr);
      p.cx.setTransform(dpr, 0, 0, dpr, 0, 0);
      p.dirty = true;
    });
  }

  // Снег съезжает с крутых мест; за краем — осыпается
  function relax(p) {
    var h = p.h, b = p.base, n = p.n, lim = REPOSE * COL;
    for (var pass = 0; pass < 2; pass++) {
      for (var i = 0; i < n; i++) {
        if (h[i] < 0.02) continue;
        var top = b[i] - h[i];
        // соседи (за краем — «обрыв»)
        var lt = i > 0 ? b[i - 1] - h[i - 1] : top + 99;
        var rt = i < n - 1 ? b[i + 1] - h[i + 1] : top + 99;
        var j = lt > rt ? i - 1 : i + 1;
        var diff = Math.max(lt, rt) - top;
        if (diff <= lim) continue;
        var amt = Math.min(h[i], (diff - lim) * 0.35);
        h[i] -= amt;
        if (j < 0) p.spillL += amt;
        else if (j >= n) p.spillR += amt;
        else h[j] += amt;
        p.dirty = true;
      }
    }
  }

  // Положить снежинку на сугроб (с небольшим разбросом)
  function deposit(p, col, amount) {
    for (var k = -3; k <= 3; k++) {
      var j = col + k;
      if (j < 0 || j >= p.n) continue;
      p.h[j] += amount * Math.exp(-(k * k) / 4) / 3.5;
    }
    p.dirty = true;
  }

  // Выпустить осыпавшийся снег в полёт
  function release(x, y, dir, power) {
    if (spill.length > 160) return null;
    var s = make(false);
    s.kind = "snow";
    s.color = "#ffffff";
    s.z = rand(0.55, 0.9);
    s.r = rand(0.8, 2.2);
    s.alpha = rand(0.7, 0.95);
    s.x = x;
    s.y = y;
    s.vx = dir * rand(0.2, 0.9) * power;
    s.fall = rand(0.05, 0.4);
    s.vy = 0.6 + s.z * 0.8;
    s.swayAmp = rand(0.05, 0.25);
    s.from = null;
    spill.push(s);
    return s;
  }

  // Сбросить часть снега (наведение мышкой)
  function shake(p, part) {
    if (!p.n) return;
    var rect = p.toy.getBoundingClientRect();
    var left = rect.left + (rect.width - p.w) / 2;
    for (var i = 0; i < p.n; i++) {
      var take = p.h[i] * part;
      p.h[i] -= take;
      // примерно одна снежинка на каждые ~3 px² снега
      if (take > 0.05 && Math.random() < take * COL / 3) {
        var s = release(left + (i + 0.5) * COL, rect.top + p.base[i] - p.h[i] - rand(0, 4), i < p.n / 2 ? -1 : 1, 1.4);
        if (s) s.from = p;
      }
    }
    p.dirty = true;
  }

  // Небольшой обвал в случайном месте
  function avalanche(p, col) {
    for (var k = -6; k <= 6; k++) {
      var j = col + k;
      if (j < 0 || j >= p.n) continue;
      var take = p.h[j] * 0.45;
      p.h[j] -= take;
      if (Math.random() < take / 4) {
        var s = release(p.left + (j + 0.5) * COL, p.top + p.base[j] - p.h[j], j < p.n / 2 ? -1 : 1, 1);
        if (s) s.from = p;
      }
    }
    p.dirty = true;
  }

  function updatePiles(t) {
    for (var q = 0; q < piles.length; q++) {
      var p = piles[q];
      if (!p.n) continue;
      var rect = p.toy.getBoundingClientRect();
      p.left = rect.left + (rect.width - p.w) / 2;
      p.top = rect.top;
      relax(p);

      // съехавший за край снег сыплется вниз
      while (p.spillL > 2.5) {
        p.spillL -= 2.5;
        var a = release(p.left + rand(0, 3), p.top + p.base[0] - rand(0, 6), -1, 0.6);
        if (a) a.from = p;
      }
      while (p.spillR > 2.5) {
        p.spillR -= 2.5;
        var b = release(p.left + p.w - rand(0, 3), p.top + p.base[p.n - 1] - rand(0, 6), 1, 0.6);
        if (b) b.from = p;
      }

      // слишком высокий сугроб обваливается; иногда шарик качнулся и стряхнул немного
      var peak = 0, at = 0;
      for (var i = 0; i < p.n; i++) if (p.h[i] > peak) { peak = p.h[i]; at = i; }
      if (peak > MAXH) avalanche(p, at + Math.round(rand(-8, 8)));
      else if (t > p.nextDrop) {
        if (peak > 10 && Math.random() < 0.5) avalanche(p, at + Math.round(rand(-12, 12)));
        p.nextDrop = t + rand(5000, 14000);
      }

      if (p.dirty) drawPile(p);
    }
  }

  // Попала ли снежинка на какой-нибудь шарик
  function land(s) {
    if (s.kind !== "snow" || s.z < 0.3) return false; // дальние пролетают «позади»
    for (var q = 0; q < piles.length; q++) {
      var p = piles[q];
      if (!p.n || p === s.from) continue;
      var x = s.x - p.left;
      if (x < 0 || x >= p.w) continue;
      var col = Math.floor(x / COL);
      var surf = p.top + p.base[col] - p.h[col];
      if (s.y + s.r * 0.5 >= surf && s.py + s.r * 0.5 < surf + 4) {
        deposit(p, col, 3 + s.r * 3);
        return true;
      }
    }
    return false;
  }

  // Рисуем «шапку» снега прямо на шарике (она качается вместе с ним)
  function drawPile(p) {
    var c = p.cx, n = p.n, h = p.h, b = p.base, i;
    p.dirty = false;
    c.clearRect(0, 0, p.w, CAP + p.r + 4);
    var any = false;
    for (i = 0; i < n; i++) if (h[i] > 0.25) { any = true; break; }
    if (!any) return;

    // верхняя кромка снега (сглаженная) и нижняя — по форме шарика
    var tops = new Float32Array(n);
    for (i = 0; i < n; i++) {
      var hv = (h[Math.max(0, i - 1)] + h[i] * 2 + h[Math.min(n - 1, i + 1)]) / 4;
      tops[i] = hv > 0.25 ? CAP + b[i] - hv - (hv > 2 ? p.fluff[i] : 0) : CAP + b[i] + 1;
    }

    c.beginPath();
    c.moveTo(0, CAP + b[0] + 1);
    for (i = 0; i < n; i++) c.lineTo((i + 0.5) * COL, tops[i]);
    c.lineTo(p.w, CAP + b[n - 1] + 1);
    for (i = n - 1; i >= 0; i--) c.lineTo((i + 0.5) * COL, CAP + b[i] + 1.5);
    c.closePath();

    var g = c.createLinearGradient(0, CAP - MAXH, 0, CAP + 20);
    g.addColorStop(0, "#ffffff");
    g.addColorStop(1, "#d9e6f5");
    c.save();
    c.shadowColor = "rgba(10, 20, 50, 0.45)";
    c.shadowBlur = 5;
    c.shadowOffsetY = 2;
    c.fillStyle = g;
    c.fill();
    c.restore();

    // блеск по верхней кромке
    c.beginPath();
    var on = false;
    for (i = 0; i < n; i++) {
      if (h[i] > 0.8) {
        if (!on) { c.moveTo((i + 0.5) * COL, tops[i] + 0.8); on = true; }
        else c.lineTo((i + 0.5) * COL, tops[i] + 0.8);
      } else on = false;
    }
    c.strokeStyle = "rgba(255, 255, 255, 0.95)";
    c.lineWidth = 1.2;
    c.stroke();
  }

  // ---------- Для снежков (js/snowballs.js): найти снег под пальцем и взять его ----------
  function pileAt(cx, cy) {
    for (var q = 0; q < piles.length; q++) {
      var p = piles[q];
      if (!p.n || p.left == null) continue;
      var x = cx - p.left;
      if (x < 0 || x >= p.w) continue;
      var col = Math.floor(x / COL);
      var surf = p.top + p.base[col] - p.h[col];
      if (cy >= surf - 14 && cy <= p.top + p.base[col] + 14) return { p: p, col: col };
    }
    return null;
  }
  window.snowApi = {
    // есть ли тут снег, которого хватит на снежок
    hasSnow: function (cx, cy) {
      var hit = pileAt(cx, cy);
      if (!hit) return false;
      var sum = 0;
      for (var k = -5; k <= 5; k++) {
        var j = hit.col + k;
        if (j >= 0 && j < hit.p.n) sum += hit.p.h[j];
      }
      return sum > 8;
    },
    // забрать снег вокруг точки; возвращает «объём» (px²)
    take: function (cx, cy, reach) {
      var hit = pileAt(cx, cy);
      if (!hit) return 0;
      var p = hit.p, n = Math.round(reach / COL), total = 0;
      for (var k = -n; k <= n; k++) {
        var j = hit.col + k;
        if (j < 0 || j >= p.n) continue;
        var t = p.h[j] * 0.9;
        p.h[j] -= t;
        total += t * COL;
      }
      p.dirty = true;
      return total;
    },
    // верёвка: где её верх (на экране) и сколько на ней снега в точке x
    rope: function (cx) {
      var p = piles.rope;
      if (!p || !p.n || p.left == null) return null;
      var x = cx - p.left;
      var col = Math.max(0, Math.min(p.n - 1, Math.floor(x / COL)));
      return { top: p.top, left: p.left, right: p.left + p.w, snow: p.h[col] };
    }
  };

  // ---------- Главный цикл ----------
  var last = 0;
  function tick(t) {
    var dt = last ? Math.min(3, (t - last) / 16.67) : 1;
    last = t;
    updateWind(t, dt);
    // мышка остановилась — ветерок стихает
    var calm = Math.pow(0.86, dt);
    cur.vx *= calm;
    cur.vy *= calm;
    ctx.clearRect(0, 0, W, H);

    var need = count();
    while (particles.length < need) particles.push(make(true));
    if (particles.length > need) particles.length = need;

    if (piles.length) updatePiles(t);

    for (var i = 0; i < particles.length; i++) {
      var p = particles[i];
      move(p, dt);
      if (p.y > H + 20 || p.x < -150 || p.x > W + 150 || (piles.length && land(p))) {
        particles[i] = p = make(false);
      }
      draw(p);
    }

    for (var k = spill.length - 1; k >= 0; k--) {
      var s = spill[k];
      move(s, dt);
      // ушла ниже «своего» шарика — может упасть на другой
      if (s.from && s.y > s.from.top + s.from.r + 10) s.from = null;
      if (s.y > H + 20 || s.x < -150 || s.x > W + 150 || land(s)) {
        spill.splice(k, 1);
        continue;
      }
      draw(s);
    }
    ctx.globalAlpha = 1;
    requestAnimationFrame(tick);
  }

  resize();
  // Карточки на главной рисует home.js, он подключён позже — ждём, пока страница соберётся
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", setupPiles);
  else setupPiles();
  var rTimer;
  window.addEventListener("resize", function () {
    resize();
    clearTimeout(rTimer);
    rTimer = setTimeout(function () { layoutPiles(false); }, 150);
  });
  // шрифты догрузились — размеры шариков могли поменяться
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { layoutPiles(false); });
  requestAnimationFrame(tick);
})();
