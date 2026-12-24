// ============================================================
// Падающие частицы на фоне. У каждого человека своё:
// снег, листья, неон, код, осколки, блёстки, конфетти, монеты...
//
// Снег «живой»: есть глубина (дальние снежинки мелкие и медленные,
// ближние — крупные и мягкие), меняющийся ветер с порывами и слабый
// ветерок от курсора. Каждая частица — заранее нарисованная картинка,
// поэтому даже на телефоне снег почти ничего не стоит процессору.
// ============================================================
(function () {
  var canvas = document.getElementById("snow");
  if (!canvas) return;
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

  var ctx = canvas.getContext("2d");
  var theme = document.body.getAttribute("data-theme") || "home";
  var W = 0, H = 0, dpr = 1;
  var particles = [];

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

  function pick(arr) { return arr[Math.floor(Math.random() * arr.length)]; }
  function rand(a, b) { return a + Math.random() * (b - a); }
  function hexA(hex, a) {
    var n = parseInt(hex.slice(1), 16);
    return "rgba(" + ((n >> 16) & 255) + "," + ((n >> 8) & 255) + "," + (n & 255) + "," + a + ")";
  }

  // ---------- Картинки частиц: рисуем каждую один раз, потом только штампуем ----------
  var S = 96, U = 26; // размер картинки и «радиус» фигуры на ней, px
  var sprites = {};
  function sprite(p) {
    var key = p.kind + p.color + (p.kind === "code" ? p.text : "");
    if (sprites[key]) return sprites[key];
    var c = document.createElement("canvas");
    c.width = c.height = S;
    var g = c.getContext("2d");
    g.translate(S / 2, S / 2);
    g.fillStyle = g.strokeStyle = p.color;
    switch (p.kind) {
      case "snow":
        halo(g, p.color, S / 2, [[0, 1], [0.3, 1], [0.55, 0.45], [1, 0]]);
        break;
      case "glow":
        halo(g, p.color, S / 2, [[0, 0.75], [0.35, 0.28], [1, 0]]);
        g.fillStyle = p.color;
        g.beginPath(); g.arc(0, 0, U * 0.42, 0, 6.3); g.fill();
        break;
      case "gem":
        g.beginPath();
        g.moveTo(0, -U); g.lineTo(U * 0.6, 0); g.lineTo(0, U); g.lineTo(-U * 0.6, 0);
        g.closePath(); g.fill();
        // грань посветлее — камень объёмный
        g.fillStyle = "rgba(255,255,255,.35)";
        g.beginPath(); g.moveTo(0, -U); g.lineTo(-U * 0.6, 0); g.lineTo(0, 0); g.fill();
        break;
      case "leaf":
        g.beginPath(); g.ellipse(0, 0, U, U * 0.5, 0, 0, 6.3); g.fill();
        g.globalAlpha = 0.5; g.strokeStyle = "#3b1a08"; g.lineWidth = 3;
        g.beginPath(); g.moveTo(-U, 0); g.lineTo(U * 1.3, 0); g.stroke();
        break;
      case "code":
        g.font = "600 34px 'JetBrains Mono', monospace";
        g.textAlign = "center"; g.textBaseline = "middle";
        g.globalAlpha = 0.4;
        g.fillText(p.text, 0, 0, S);
        break;
      case "sparkle":
        halo(g, p.color, U * 0.8, [[0, 0.5], [1, 0]]);
        g.fillStyle = p.color;
        g.beginPath();
        for (var i = 0; i < 4; i++) {
          g.rotate(Math.PI / 2);
          g.moveTo(0, 0);
          g.quadraticCurveTo(U * 0.15, U * 0.15, 0, U);
          g.quadraticCurveTo(-U * 0.15, U * 0.15, 0, 0);
        }
        g.fill();
        break;
      case "heart":
        g.scale(U * 0.12, U * 0.12);
        g.beginPath();
        g.moveTo(0, 3); g.bezierCurveTo(-6, -2, -3, -7, 0, -3); g.bezierCurveTo(3, -7, 6, -2, 0, 3);
        g.fill();
        break;
      case "confetti":
        g.fillRect(-U / 2, -U / 4, U, U / 2);
        break;
      case "coin":
        g.beginPath(); g.arc(0, 0, U * 0.8, 0, 6.3); g.fill();
        g.globalAlpha = 0.6; g.strokeStyle = "#8a6d1f"; g.lineWidth = 4;
        g.beginPath(); g.arc(0, 0, U * 0.55, 0, 6.3); g.stroke();
        break;
    }
    return (sprites[key] = c);
  }
  function halo(g, color, r, stops) {
    var gr = g.createRadialGradient(0, 0, 0, 0, 0, r);
    stops.forEach(function (s) { gr.addColorStop(s[0], hexA(color, s[1])); });
    g.fillStyle = gr;
    g.fillRect(-r, -r, r * 2, r * 2);
  }
  // шрифт для «кода» мог догрузиться позже — перерисуем надписи
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { sprites = {}; });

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
        p.wx = Math.max(-5, Math.min(5, p.wx + cur.vx * f * 0.06));
        p.wy = Math.max(-3, Math.min(3, p.wy + cur.vy * f * 0.035));
      }
    }
    if (p.wx || p.wy) {
      p.x += p.wx * dt;
      p.y += p.wy * dt;
      var damp = Math.pow(0.955, dt); // толчок затухает плавно
      p.wx = Math.abs(p.wx) < 0.01 ? 0 : p.wx * damp;
      p.wy = Math.abs(p.wy) < 0.01 ? 0 : p.wy * damp;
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
    var w = canvas.clientWidth, h = canvas.clientHeight;
    // на телефоне адресная строка прячется и меняет высоту — не пересоздаём холст из-за мелочей
    if (w === W && h <= H && H - h < 120) return;
    dpr = Math.min(window.devicePixelRatio || 1, 1.5); // снег мягкий, большая чёткость ему не нужна
    W = w; H = h;
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);
  }

  function make(initial, p) {
    var kind = pick(style.kinds), snow = kind === "snow";
    p = p || {};
    p.kind = kind;
    // Белый снег не красим в цвет листьев и т.п.
    p.color = snow && (theme === "lili" || theme === "katya") ? "#ffffff" : pick(style.colors);
    // Глубина: 0 — далеко (мелкие, медленные), 1 — близко. Дальних больше.
    var z = p.z = Math.pow(Math.random(), 1.7);
    p.x = initial ? Math.random() * W : rand(-120, W + 120) - wind * 150;
    p.y = initial ? Math.random() * H : rand(-40, -8);
    p.r = snow ? 0.6 + z * 3.2 : 4 + Math.random() * 6;
    p.vy = snow ? 0.22 + z * 0.95 + Math.random() * 0.15 : 0.35 + Math.random() * (kind === "leaf" || kind === "confetti" ? 1.2 : 0.9);
    p.vx = snow ? 0 : (Math.random() - 0.5) * 0.4;
    p.rot = kind === "code" || snow ? 0 : Math.random() * 6.283;
    p.vr = kind === "code" || snow ? 0 : (Math.random() - 0.5) * 0.05;
    p.sway = Math.random() * 6.283;
    p.swaySpeed = snow ? rand(0.008, 0.03) : 0.015;
    p.swayAmp = snow ? rand(0.12, 0.55) : 0.4;
    p.alpha = snow ? 0.3 + z * 0.65 : 0.5 + Math.random() * 0.5;
    p.wx = p.wy = 0; // толчок от ветерка курсора
    p.text = kind === "code" ? pick(CODE) : "";
    // во сколько раз уменьшить картинку
    p.k = snow ? p.r * (1.6 + z * 0.9) * 2 / S : kind === "code" ? (10 + p.r) / 34 : p.r / U;
    p.img = null;
    return p;
  }

  function draw(p) {
    var k = p.k * dpr, x = p.x * dpr, y = p.y * dpr;
    ctx.globalAlpha = p.alpha;
    if (p.rot || p.kind === "coin") {
      var c = Math.cos(p.rot) * k, s = Math.sin(p.rot) * k;
      var f = p.kind === "coin" ? Math.cos(p.sway * 2) : 1; // монетка «переворачивается» в полёте
      ctx.setTransform(c * f, s * f, -s, c, x, y);
      ctx.drawImage(sprite(p), -S / 2, -S / 2);
      ctx.setTransform(1, 0, 0, 1, 0, 0);
    } else {
      ctx.drawImage(sprite(p), x - S / 2 * k, y - S / 2 * k, S * k, S * k);
    }
  }

  // Движение одной частицы
  function move(p, dt) {
    p.sway += p.swaySpeed * dt;
    if (p.kind === "snow") {
      // ближние снежинки ветер сносит заметнее (так кажется из-за глубины)
      p.x += (wind * (0.35 + p.z * 0.9) + Math.sin(p.sway) * p.swayAmp) * dt;
    } else {
      p.x += (p.vx + Math.sin(p.sway) * 0.4 + wind * 0.3) * dt;
      p.rot += p.vr * dt;
    }
    p.y += p.vy * dt;
    breeze(p, dt);
  }

  // Меньше частиц на телефонах
  function count() { return Math.round(Math.min(170, (W * H) / 11000)); }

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
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    var need = count();
    while (particles.length < need) particles.push(make(true));
    if (particles.length > need) particles.length = need;

    for (var i = 0; i < particles.length; i++) {
      var p = particles[i];
      move(p, dt);
      if (p.y > H + 20 || p.x < -150 || p.x > W + 150) make(false, p);
      draw(p);
    }
    ctx.globalAlpha = 1;
    requestAnimationFrame(tick);
  }

  resize();
  window.addEventListener("resize", resize);
  requestAnimationFrame(tick);
})();
