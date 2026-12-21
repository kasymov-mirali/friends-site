// ============================================================
// Новогодние эффекты поверх страницы:
//  - салют по клику / тапу (в цветах страницы)
//  - падающие звёзды
//  - фоновый салют на главной
//  - в полночь 1 января — салют на всех страницах
// ============================================================
(function () {
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

  var canvas = document.createElement("canvas");
  canvas.id = "fx";
  canvas.setAttribute("aria-hidden", "true");
  document.body.appendChild(canvas);
  var ctx = canvas.getContext("2d");
  var W, H, dpr;

  var sparks = [];   // искры салюта
  var rockets = [];  // ракеты, которые летят вверх
  var stars = [];    // падающие звёзды
  var running = false;

  function resize() {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    W = window.innerWidth;
    H = window.innerHeight;
    canvas.width = W * dpr;
    canvas.height = H * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  // Цвета гирлянды текущей темы
  function palette() {
    var cs = getComputedStyle(document.body);
    var list = ["--g1", "--g2", "--g3", "--accent"].map(function (v) {
      return cs.getPropertyValue(v).trim();
    }).filter(Boolean);
    return list.length ? list : ["#ffffff"];
  }
  var colors = palette();

  function rand(a, b) {
    return a + Math.random() * (b - a);
  }

  // Взрыв салюта в точке
  function burst(x, y, size) {
    var n = Math.round(36 * size);
    var color = colors[Math.floor(Math.random() * colors.length)];
    var color2 = colors[Math.floor(Math.random() * colors.length)];
    for (var i = 0; i < n; i++) {
      var a = (Math.PI * 2 * i) / n + rand(-0.1, 0.1);
      var sp = rand(1.5, 4.2) * size;
      sparks.push({
        x: x, y: y, px: x, py: y,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp,
        life: 1,
        decay: rand(0.012, 0.022),
        color: i % 3 === 0 ? color2 : color,
        r: rand(1.2, 2.4)
      });
    }
    start();
  }

  // Ракета из нижней части экрана
  function launch() {
    var x = rand(W * 0.15, W * 0.85);
    rockets.push({
      x: x, y: H + 10,
      vx: rand(-0.6, 0.6),
      vy: rand(-11, -8.5),
      targetY: rand(H * 0.12, H * 0.45),
      color: colors[Math.floor(Math.random() * colors.length)]
    });
    start();
  }

  // Падающая звезда
  function shootingStar() {
    stars.push({
      x: rand(W * 0.1, W * 0.9),
      y: rand(20, H * 0.3),
      vx: rand(7, 10) * (Math.random() < 0.5 ? -1 : 1),
      vy: rand(2.5, 4),
      life: 1
    });
    start();
  }

  function start() {
    if (!running) {
      running = true;
      requestAnimationFrame(tick);
    }
  }

  function tick() {
    ctx.clearRect(0, 0, W, H);
    ctx.globalCompositeOperation = "lighter";

    // ракеты
    for (var i = rockets.length - 1; i >= 0; i--) {
      var r = rockets[i];
      r.x += r.vx;
      r.y += r.vy;
      r.vy += 0.12;
      ctx.fillStyle = r.color;
      ctx.beginPath();
      ctx.arc(r.x, r.y, 2, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 0.35;
      ctx.fillRect(r.x - 1, r.y, 2, 14);
      ctx.globalAlpha = 1;
      if (r.y <= r.targetY || r.vy >= 0) {
        burst(r.x, r.y, rand(1, 1.5));
        rockets.splice(i, 1);
      }
    }

    // искры
    for (var j = sparks.length - 1; j >= 0; j--) {
      var p = sparks[j];
      p.px = p.x;
      p.py = p.y;
      p.vx *= 0.975;
      p.vy = p.vy * 0.975 + 0.05;
      p.x += p.vx;
      p.y += p.vy;
      p.life -= p.decay;
      if (p.life <= 0) {
        sparks.splice(j, 1);
        continue;
      }
      ctx.globalAlpha = Math.max(p.life, 0);
      ctx.strokeStyle = p.color;
      ctx.lineWidth = p.r;
      ctx.beginPath();
      ctx.moveTo(p.px, p.py);
      ctx.lineTo(p.x, p.y);
      ctx.stroke();
      // мерцание на излёте
      if (p.life < 0.4 && Math.random() < 0.3) {
        ctx.fillStyle = "#fff";
        ctx.fillRect(p.x, p.y, 1.5, 1.5);
      }
    }
    ctx.globalAlpha = 1;

    // падающие звёзды
    for (var k = stars.length - 1; k >= 0; k--) {
      var s = stars[k];
      s.x += s.vx;
      s.y += s.vy;
      s.life -= 0.018;
      if (s.life <= 0) {
        stars.splice(k, 1);
        continue;
      }
      var g = ctx.createLinearGradient(s.x, s.y, s.x - s.vx * 10, s.y - s.vy * 10);
      g.addColorStop(0, "rgba(255,255,255," + s.life + ")");
      g.addColorStop(1, "rgba(255,255,255,0)");
      ctx.strokeStyle = g;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(s.x, s.y);
      ctx.lineTo(s.x - s.vx * 10, s.y - s.vy * 10);
      ctx.stroke();
    }

    ctx.globalCompositeOperation = "source-over";

    if (sparks.length || rockets.length || stars.length) {
      requestAnimationFrame(tick);
    } else {
      running = false;
      ctx.clearRect(0, 0, W, H);
    }
  }

  resize();
  window.addEventListener("resize", resize);

  // Салют по клику/тапу (кроме плеера и просмотра фото)
  document.addEventListener("pointerdown", function (e) {
    if (e.target.closest && e.target.closest(".mini, .lightbox, .playlist")) return;
    burst(e.clientX, e.clientY, 0.8);
  });

  // Падающая звезда раз в 7–14 секунд
  (function loopStars() {
    setTimeout(function () {
      if (!document.hidden) shootingStar();
      loopStars();
    }, rand(7000, 14000));
  })();

  // На главной — редкий фоновый салют
  if (document.body.getAttribute("data-theme") === "home") {
    setTimeout(launch, 800);
    setInterval(function () {
      if (!document.hidden) launch();
    }, 3200);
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
})();
