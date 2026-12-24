// ============================================================
// Новогодние эффекты поверх страницы:
//  - салют по клику / тапу (в цветах страницы)
//  - падающие звёзды
//  - фоновый салют на главной, над деревней
//  - конфетти и сюрпризы (подарки под ёлкой)
//  - в полночь 1 января — салют на всех страницах
// Холст один, и пока ничего не летит — он ничего не рисует.
// ============================================================
(function () {
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

  var canvas = document.createElement("canvas");
  canvas.id = "fx";
  canvas.setAttribute("aria-hidden", "true");
  document.body.appendChild(canvas);
  var ctx = canvas.getContext("2d");
  var W, H, dpr;
  var home = document.body.getAttribute("data-theme") === "home";

  var sparks = [];   // искры салюта
  var flashes = [];  // вспышки в момент взрыва
  var rockets = [];  // ракеты, которые летят вверх
  var stars = [];    // падающие звёзды
  var paper = [];    // конфетти и сюрпризы
  var running = false, last = 0;

  function resize() {
    dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    W = window.innerWidth;
    H = window.innerHeight;
    canvas.width = Math.round(W * dpr);
    canvas.height = Math.round(H * dpr);
  }

  // Цвета гирлянды текущей темы
  function palette() {
    if (home) return ["#ff4d6d", "#ffd166", "#4cc9f0", "#7dff6b", "#ff5ef1", "#ff9f1c", "#fff3c4"];
    var cs = getComputedStyle(document.body);
    var list = ["--g1", "--g2", "--g3", "--accent"].map(function (v) {
      return cs.getPropertyValue(v).trim();
    }).filter(Boolean);
    return list.length ? list : ["#ffffff"];
  }
  var colors = palette();

  function rand(a, b) { return a + Math.random() * (b - a); }
  function pick(a) { return a[Math.floor(Math.random() * a.length)]; }

  function spark(x, y, vx, vy, color, o) {
    sparks.push({
      x: x, y: y, vx: vx, vy: vy, life: 1, color: color,
      decay: rand(o.d0, o.d1), g: o.g, drag: o.drag, r: rand(1.1, 2.2) * (o.w || 1), glit: o.glit || 0
    });
  }

  // Взрыв салюта в точке; kind: шар, кольцо, «ива» или сердце
  function burst(x, y, size, kind) {
    size = size || 1;
    var c1 = pick(colors), c2 = pick(colors), i, n;
    kind = kind || "ball";
    if (kind === "ring") {
      var tilt = rand(0, 3.14), sq = rand(0.25, 0.8);
      n = Math.round(44 * size);
      for (i = 0; i < n; i++) {
        var a = 6.283 * i / n, ex = Math.cos(a) * 4 * size, ey = Math.sin(a) * 4 * size * sq;
        spark(x, y, ex * Math.cos(tilt) - ey * Math.sin(tilt), ex * Math.sin(tilt) + ey * Math.cos(tilt), c1, { d0: 0.012, d1: 0.018, g: 0.045, drag: 0.972 });
      }
      n = Math.round(24 * size);
    } else if (kind === "heart") {
      n = Math.round(54 * size);
      for (i = 0; i < n; i++) {
        var t = 6.283 * i / n, s = Math.sin(t);
        var hx = 16 * s * s * s, hy = -(13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t));
        spark(x, y, hx * 0.24 * size, hy * 0.24 * size, i % 4 ? "#ff4d7d" : "#ffc2d4", { d0: 0.011, d1: 0.015, g: 0.03, drag: 0.968 });
      }
      n = 0;
    } else n = Math.round((kind === "willow" ? 60 : 52) * size);

    for (i = 0; i < n; i++) {
      // направления — по шару: у края искр больше, салют выглядит объёмным
      var u = rand(-1, 1), f = rand(0, 6.283), q = Math.sqrt(1 - u * u), sp = (kind === "ring" ? 1.8 : 4.1) * size * rand(0.86, 1.06);
      if (kind === "willow") spark(x, y, q * Math.cos(f) * sp * 0.8, u * sp * 0.8, i % 5 ? "#ffc65a" : "#fff0c0", { d0: 0.006, d1: 0.010, g: 0.05, drag: 0.965, glit: 0.5, w: 0.9 });
      else spark(x, y, q * Math.cos(f) * sp, u * sp, i % 3 ? c1 : c2, { d0: 0.012, d1: 0.022, g: 0.05, drag: 0.974, glit: 0.25 });
    }
    flashes.push({ x: x, y: y, r: 90 * size, life: 1, color: kind === "willow" ? "#ffc65a" : c1 });
    if (sparks.length > 900) sparks.splice(0, sparks.length - 900);
    start();
  }

  // Ракета из-за горизонта. На главной салют гремит в небе над деревней
  function launch() {
    var top = 0.10, low = 0.42, y0 = H + 10;
    if (home) {
      var sc = document.getElementById("scene"), r = sc && sc.getBoundingClientRect();
      if (!r || r.bottom < H * 0.45) return; // небо не видно — ракеты ни к чему
      y0 = Math.min(H + 10, r.bottom - r.height * 0.24);
      top = Math.max(0.05, (r.top + r.height * 0.04) / H);
      low = Math.max(top + 0.05, (r.top + r.height * 0.34) / H);
    }
    var ty = rand(H * top, H * low), vy = -Math.sqrt(2 * 0.12 * Math.max(60, y0 - ty)) * 1.04;
    rockets.push({ x: rand(W * 0.06, W * 0.94), y: y0, vx: rand(-0.6, 0.6), vy: vy, ty: ty, color: pick(colors) });
    start();
  }

  // Падающая звезда
  function shootingStar() {
    stars.push({
      x: rand(W * 0.1, W * 0.9), y: rand(20, H * 0.3),
      vx: rand(7, 10) * (Math.random() < 0.5 ? -1 : 1), vy: rand(2.5, 4), life: 1
    });
    start();
  }

  // Конфетти и сюрпризы-смайлики
  var PAPER = ["#ff2d55", "#ffd60a", "#32d7ff", "#7dff6b", "#ff5ef1", "#ff9f1c", "#ffffff"], emo = {};
  function emoji(s) {
    if (emo[s]) return emo[s];
    var c = document.createElement("canvas");
    c.width = c.height = 80;
    var g = c.getContext("2d");
    g.font = "56px 'Segoe UI Emoji', 'Apple Color Emoji', 'Noto Color Emoji', sans-serif";
    g.textAlign = "center"; g.textBaseline = "middle";
    g.fillText(s, 40, 44);
    return (emo[s] = c);
  }
  function confetti(x, y, n, list) {
    for (var i = 0; i < n; i++) {
      var a = -1.57 + rand(-1.1, 1.1), sp = rand(6, 15);
      paper.push({ x: x, y: y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, g: 0.22, drag: 0.978, r: rand(0, 6.3), vr: rand(-0.25, 0.25),
        f: rand(0, 6.3), vf: rand(0.1, 0.32), w: rand(6, 10), h: rand(9, 14), round: Math.random() < 0.3, color: pick(PAPER), life: 1, decay: rand(0.006, 0.011) });
    }
    (list || []).forEach(function (s) {
      var a = -1.57 + rand(-0.8, 0.8), sp = rand(9, 15);
      paper.push({ x: x, y: y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, g: 0.3, drag: 0.99, r: rand(-0.6, 0.6), vr: rand(-0.09, 0.09), img: emoji(s), size: rand(30, 42), life: 1, decay: 0.009 });
    });
    start();
  }

  function start() {
    if (!running) { running = true; last = 0; requestAnimationFrame(tick); }
  }

  function tick(now) {
    var dt = last ? Math.min(3, (now - last) / 16.67) : 1, i, p, k;
    last = now;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.globalAlpha = 1;
    ctx.clearRect(0, 0, W, H);
    ctx.globalCompositeOperation = "lighter";
    ctx.lineCap = "round";

    // вспышки: небо на миг светлеет
    for (i = flashes.length - 1; i >= 0; i--) {
      p = flashes[i];
      p.life -= 0.055 * dt;
      if (p.life <= 0) { flashes.splice(i, 1); continue; }
      var fg = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.r);
      fg.addColorStop(0, "#ffffff"); fg.addColorStop(0.12, p.color); fg.addColorStop(1, "rgba(0,0,0,0)");
      ctx.globalAlpha = p.life * p.life * 0.55;
      ctx.fillStyle = fg;
      ctx.fillRect(p.x - p.r, p.y - p.r, p.r * 2, p.r * 2);
    }

    // ракеты
    for (i = rockets.length - 1; i >= 0; i--) {
      p = rockets[i];
      p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 0.12 * dt;
      ctx.strokeStyle = "#ffd9a0";
      ctx.globalAlpha = 0.35; ctx.lineWidth = 2.4;
      ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(p.x - p.vx * 5, p.y - p.vy * 5); ctx.stroke();
      ctx.globalAlpha = 1; ctx.lineWidth = 1.8;
      ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(p.x - p.vx, p.y - p.vy); ctx.stroke();
      if (p.y <= p.ty || p.vy >= 0) {
        var kd = Math.random();
        burst(p.x, p.y, rand(0.95, 1.5), kd < 0.52 ? "ball" : kd < 0.72 ? "ring" : kd < 0.92 ? "willow" : "heart");
        rockets.splice(i, 1);
      }
    }

    // искры: яркая головка и длинный тающий след
    for (i = sparks.length - 1; i >= 0; i--) {
      p = sparks[i];
      k = Math.pow(p.drag, dt);
      p.vx *= k; p.vy = p.vy * k + p.g * dt;
      p.x += p.vx * dt; p.y += p.vy * dt;
      p.life -= p.decay * dt;
      if (p.life <= 0) { sparks[i] = sparks[sparks.length - 1]; sparks.pop(); continue; }
      ctx.strokeStyle = p.color;
      ctx.globalAlpha = p.life * 0.32; ctx.lineWidth = p.r;
      ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(p.x - p.vx * 6, p.y - p.vy * 6); ctx.stroke();
      ctx.globalAlpha = Math.min(1, p.life * 1.4); ctx.lineWidth = p.r * 1.25;
      ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(p.x - p.vx * 1.4, p.y - p.vy * 1.4); ctx.stroke();
      // мерцание на излёте
      if (p.life < 0.5 && Math.random() < p.glit) {
        ctx.fillStyle = "#fff";
        ctx.fillRect(p.x - 1, p.y - 1, 2, 2);
      }
    }
    ctx.globalAlpha = 1;

    // падающие звёзды
    for (i = stars.length - 1; i >= 0; i--) {
      p = stars[i];
      p.x += p.vx * dt; p.y += p.vy * dt; p.life -= 0.018 * dt;
      if (p.life <= 0) { stars.splice(i, 1); continue; }
      var g = ctx.createLinearGradient(p.x, p.y, p.x - p.vx * 10, p.y - p.vy * 10);
      g.addColorStop(0, "rgba(255,255,255," + p.life + ")");
      g.addColorStop(1, "rgba(255,255,255,0)");
      ctx.strokeStyle = g; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(p.x - p.vx * 10, p.y - p.vy * 10); ctx.stroke();
    }
    ctx.globalCompositeOperation = "source-over";

    // конфетти: бумажки кувыркаются, сюрпризы просто летят
    for (i = paper.length - 1; i >= 0; i--) {
      p = paper[i];
      k = Math.pow(p.drag, dt);
      p.vx *= k; p.vy = Math.min(p.img ? 14 : 3.4, p.vy * k + p.g * dt);
      p.x += p.vx * dt; p.y += p.vy * dt; p.r += p.vr * dt; p.life -= p.decay * dt;
      if (p.life <= 0 || p.y > H + 60) { paper.splice(i, 1); continue; }
      ctx.globalAlpha = Math.min(1, p.life * 3);
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.r);
      if (p.img) ctx.drawImage(p.img, -p.size / 2, -p.size / 2, p.size, p.size);
      else {
        p.f += p.vf * dt;
        var fl = Math.cos(p.f);
        ctx.scale(1, Math.max(0.12, Math.abs(fl)));
        ctx.fillStyle = p.color;
        if (p.round) { ctx.beginPath(); ctx.arc(0, 0, p.w * 0.5, 0, 6.3); ctx.fill(); }
        else ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
        if (fl < 0) { ctx.fillStyle = "rgba(0,0,0,.18)"; ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h); } // изнанка темнее
      }
      ctx.restore();
    }
    ctx.globalAlpha = 1;

    if (sparks.length || rockets.length || stars.length || paper.length || flashes.length) requestAnimationFrame(tick);
    else { running = false; ctx.clearRect(0, 0, W, H); }
  }

  resize();
  window.addEventListener("resize", resize);

  // Салют по клику/тапу (кроме плеера, просмотра фото, ёлки и снежного шара — у них свои эффекты)
  document.addEventListener("pointerdown", function (e) {
    if (e.target.closest && e.target.closest(".sbar, .lightbox, .tree-stage, .tree-bar, .vol, .globe, .game, input, textarea")) return;
    burst(e.clientX, e.clientY, 0.75);
  });

  // Падающая звезда раз в 7–14 секунд
  (function loopStars() {
    setTimeout(function () {
      if (!document.hidden) shootingStar();
      loopStars();
    }, rand(7000, 14000));
  })();

  // На главной — фоновый салют
  if (home) {
    setTimeout(launch, 1600);
    setInterval(function () {
      if (document.hidden) return;
      launch();
      if (Math.random() < 0.35) setTimeout(launch, rand(200, 700));
    }, 3600);
  }

  // В полночь — салют на всех страницах
  var partyTimer = setInterval(function () {
    if (window.timeLeft && window.timeLeft().done) {
      clearInterval(partyTimer);
      setInterval(function () {
        if (!document.hidden) {
          launch();
          if (Math.random() < 0.5) launch();
        }
      }, 700);
    }
  }, 1000);

  // Для других скриптов (например, салют при запуске песни)
  window.fxBurst = burst;
  window.fxConfetti = confetti;
})();
