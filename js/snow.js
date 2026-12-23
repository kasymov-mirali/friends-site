// ============================================================
// Падающие частицы на фоне. У каждого человека своё:
// снег, листья, неон, код, осколки, блёстки, конфетти, монеты...
// ============================================================
(function () {
  var canvas = document.getElementById("snow");
  if (!canvas) return;
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

  var ctx = canvas.getContext("2d");
  var theme = document.body.getAttribute("data-theme") || "home";
  var W, H, dpr;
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
    vadik:    { kinds: ["snow", "snow", "coin", "sparkle"], colors: ["#ffffff", "#f5c542", "#ff5a36"] }
  };
  var style = STYLES[theme] || STYLES.home;
  var CODE = ["0", "1", "{", "}", ";", "=>", "</>", "()", "*", "2027"];

  function pick(arr) {
    return arr[Math.floor(Math.random() * arr.length)];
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
    return {
      kind: kind,
      color: color,
      x: Math.random() * W,
      y: initial ? Math.random() * H : -20,
      r: kind === "snow" ? 1 + Math.random() * 2.6 : 4 + Math.random() * 6,
      vy: 0.35 + Math.random() * (kind === "leaf" || kind === "confetti" ? 1.2 : 0.9),
      vx: (Math.random() - 0.5) * 0.4,
      rot: Math.random() * Math.PI * 2,
      vr: (Math.random() - 0.5) * 0.05,
      sway: Math.random() * Math.PI * 2,
      alpha: 0.5 + Math.random() * 0.5,
      text: pick(CODE)
    };
  }

  function draw(p) {
    ctx.save();
    ctx.globalAlpha = p.alpha;
    ctx.translate(p.x, p.y);
    ctx.rotate(p.rot);
    ctx.fillStyle = p.color;
    ctx.strokeStyle = p.color;

    switch (p.kind) {
      case "snow":
      case "dot":
        ctx.beginPath();
        ctx.arc(0, 0, p.kind === "dot" ? p.r * 0.5 : p.r, 0, Math.PI * 2);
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

  function count() {
    // Меньше частиц на телефонах
    return Math.round(Math.min(140, (W * H) / 14000));
  }

  function tick() {
    ctx.clearRect(0, 0, W, H);
    var need = count();
    while (particles.length < need) particles.push(make(true));
    if (particles.length > need) particles.length = need;

    for (var i = 0; i < particles.length; i++) {
      var p = particles[i];
      p.sway += 0.015;
      p.x += p.vx + Math.sin(p.sway) * 0.4;
      p.y += p.vy;
      p.rot += p.vr;
      if (p.y > H + 20 || p.x < -30 || p.x > W + 30) particles[i] = make(false);
      draw(p);
    }
    requestAnimationFrame(tick);
  }

  resize();
  window.addEventListener("resize", resize);
  requestAnimationFrame(tick);
})();
