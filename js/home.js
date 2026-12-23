// ============================================================
// Главная: большой отсчёт до Нового года и ёлка с шариками-друзьями
// ============================================================
(function () {
  // ---------- Ёлка: звезда-Мирали, шарики-друзья ----------
  var tree = document.getElementById("tree");

  // Ёлка: три пушистых яруса с объёмом, снег на кончиках веток,
  // яркая гирлянда со свечением, золотой и серебряный дождик, искорки
  function treeSvg() {
    var seed = 7;
    function rnd() { seed = (seed * 9301 + 49297) % 233280; return seed / 233280; } // одинаково при каждой загрузке

    var tiers = [
      { top: 0,   y: 370, x0: 235, x1: 765, n: 9 },
      { top: 220, y: 700, x0: 115, x1: 885, n: 13 },
      { top: 520, y: 1000, x0: 0,  x1: 1000, n: 17 }
    ];
    var LAMPS = ["#ff2d55", "#ffd60a", "#32d7ff", "#7dff6b", "#ff5ef1", "#ff9f1c"];

    var out = '<svg class="xtree-bg" viewBox="0 0 1000 1100" preserveAspectRatio="none" aria-hidden="true"><defs>' +
      '<linearGradient id="tg" x1="0" x2="1" y1="0" y2="0">' +
        '<stop offset="0" stop-color="#0b3d24"/><stop offset=".42" stop-color="#1f8a50"/>' +
        '<stop offset=".55" stop-color="#26a05d"/><stop offset="1" stop-color="#0b3d24"/></linearGradient>' +
      '<linearGradient id="tshade" x1="0" x2="0" y1="0" y2="1">' +
        '<stop offset="0" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".28"/></linearGradient>' +
      '<filter id="lglow" x="-100%" y="-100%" width="300%" height="300%"><feGaussianBlur stdDeviation="7"/></filter>' +
      '<filter id="tglow" x="-5%" y="-50%" width="110%" height="200%"><feGaussianBlur stdDeviation="2.5"/></filter>' +
      "</defs>";

    // ствол
    out += '<rect x="452" y="960" width="96" height="130" rx="10" fill="#5b3a22"/>' +
      '<rect x="452" y="960" width="34" height="130" rx="10" fill="#7a5134"/>' +
      '<path d="M470 1000 v70 M520 990 v80" stroke="#3f2716" stroke-width="5" stroke-linecap="round"/>';

    tiers.forEach(function (t, i) {
      var step = (t.x1 - t.x0) / t.n, cx = 500;
      // силуэт яруса: верх-«конус», низ — свисающие лапы веток
      var d = "M" + cx + " " + t.top + " C" + (cx + 40) + " " + (t.top + 60) + " " + (t.x1 - 60) + " " + (t.y - 80) + " " + t.x1 + " " + t.y;
      for (var k = t.n; k > 0; k--) {
        var xa = t.x0 + step * k, xb = t.x0 + step * (k - 1);
        d += " C" + (xa - step * 0.15) + " " + (t.y + 34) + " " + (xb + step * 0.15) + " " + (t.y + 34) + " " + xb + " " + t.y;
      }
      d += " C" + (t.x0 + 60) + " " + (t.y - 80) + " " + (cx - 40) + " " + (t.top + 60) + " " + cx + " " + t.top + "Z";
      out += '<path d="' + d + '" fill="url(#tg)"/>';
      out += '<path d="' + d + '" fill="url(#tshade)"/>';

      // «хвоя»: светлые штрихи-ветки от центра вниз
      for (var r = 0; r < t.n * 2; r++) {
        var bx = t.x0 + (t.x1 - t.x0) * (r + 0.5) / (t.n * 2);
        var by = t.y + 10 - rnd() * 40;
        var sx = cx + (bx - cx) * (0.25 + rnd() * 0.2), syy = t.top + (t.y - t.top) * (0.3 + rnd() * 0.2);
        out += '<path d="M' + sx.toFixed(0) + " " + syy.toFixed(0) + " Q" + ((sx + bx) / 2).toFixed(0) + " " + ((syy + by) / 2 + 20).toFixed(0) + " " + bx.toFixed(0) + " " + by.toFixed(0) +
          '" stroke="' + (r % 3 ? "#3fbf73" : "#0a3a22") + '" stroke-width="' + (3 + rnd() * 3).toFixed(1) + '" stroke-linecap="round" fill="none" opacity="' + (r % 3 ? 0.35 : 0.5) + '"/>';
      }

      // снег на кончиках лап
      for (var k2 = 0; k2 < t.n; k2++) {
        var sxx = t.x0 + step * (k2 + 0.5);
        out += '<path d="M' + (sxx - step * 0.42).toFixed(0) + " " + (t.y + 14) + " Q" + sxx.toFixed(0) + " " + (t.y - 4) + " " + (sxx + step * 0.42).toFixed(0) + " " + (t.y + 14) +
          " Q" + sxx.toFixed(0) + " " + (t.y + 30) + " " + (sxx - step * 0.42).toFixed(0) + " " + (t.y + 14) + 'Z" fill="#f4f8ff"/>';
      }

      // дождик (мишура): провисающая пушистая лента, золото и серебро
      // дождик (мишура): два провисающих фестона — от края к центру и от центра к краю
      var tin = function (yy, sag, col) {
        var k = (yy - t.top) / (t.y - t.top);
        var tx0 = cx - (cx - t.x0) * k * 0.96, tx1 = cx + (t.x1 - cx) * k * 0.96;
        var y2 = yy + 14;
        var p = "M" + tx0.toFixed(0) + " " + yy + " Q" + ((tx0 + cx) / 2).toFixed(0) + " " + (yy + sag) + " " + cx + " " + y2 +
          " Q" + ((cx + tx1) / 2).toFixed(0) + " " + (yy + sag) + " " + tx1.toFixed(0) + " " + yy;
        return '<path d="' + p + '" stroke="' + col + '" stroke-width="12" fill="none" opacity=".3" filter="url(#tglow)"/>' +
          '<path class="tinsel" d="' + p + '" stroke="' + col + '" stroke-width="9" stroke-dasharray="1.5 3.5" stroke-linecap="round" fill="none"/>' +
          '<path d="' + p + '" stroke="#ffffff" stroke-width="1.2" fill="none" opacity=".55"/>';
      };
      out += tin(t.top + (t.y - t.top) * 0.62, 44, i % 2 ? "#e8eef7" : "#ffd166");

      // гирлянда: провод и яркие лампочки со свечением
      var gf = 0.86, gy = t.top + (t.y - t.top) * gf, gs = 40;
      var gx0 = cx - (cx - t.x0) * gf * 0.97, gx1 = cx + (t.x1 - cx) * gf * 0.97;
      out += '<path d="M' + gx0.toFixed(0) + " " + gy.toFixed(0) + " Q" + cx + " " + (gy + gs) + " " + gx1.toFixed(0) + " " + gy.toFixed(0) + '" stroke="#163b26" stroke-width="3" fill="none"/>';
      var m = 9 + i * 4;
      for (var j = 1; j < m; j++) {
        var tt = j / m;
        var lx = (1 - tt) * (1 - tt) * gx0 + 2 * (1 - tt) * tt * cx + tt * tt * gx1;
        var ly = (1 - tt) * (1 - tt) * gy + 2 * (1 - tt) * tt * (gy + gs) + tt * tt * gy + 10;
        var c = LAMPS[(j + i) % LAMPS.length];
        out += '<g class="lamp ' + (j % 2 ? "la" : "lb") + '">' +
          '<circle cx="' + lx.toFixed(0) + '" cy="' + ly.toFixed(0) + '" r="22" fill="' + c + '" filter="url(#lglow)"/>' +
          '<circle cx="' + lx.toFixed(0) + '" cy="' + ly.toFixed(0) + '" r="9" fill="' + c + '"/>' +
          '<circle cx="' + (lx - 2.5).toFixed(0) + '" cy="' + (ly - 3).toFixed(0) + '" r="3" fill="#ffffff" opacity=".85"/></g>';
      }

      // короткие нити дождика, свисающие с лап
      for (var h = 0; h < t.n; h += 2) {
        var hx = t.x0 + step * (h + 0.5), hl = 26 + rnd() * 30;
        out += '<path class="drip" d="M' + hx.toFixed(0) + " " + (t.y + 20) + " l" + (rnd() * 6 - 3).toFixed(1) + " " + hl.toFixed(0) +
          '" stroke="' + (h % 4 ? "#e8eef7" : "#ffd166") + '" stroke-width="2.2" stroke-dasharray="3 2" opacity=".85" style="animation-delay:-' + (rnd() * 3).toFixed(2) + 's"/>';
      }
    });

    // искорки по ёлке
    for (var sp = 0; sp < 22; sp++) {
      var py = 120 + rnd() * 850, half = (py / 1000) * 470;
      var px = 500 + (rnd() * 2 - 1) * half * 0.9;
      out += '<path class="spark" style="animation-delay:-' + (rnd() * 3).toFixed(2) + 's" d="M' + px.toFixed(0) + " " + (py - 9).toFixed(0) +
        " l2.5 6.5 l6.5 2.5 l-6.5 2.5 l-2.5 6.5 l-2.5 -6.5 l-6.5 -2.5 l6.5 -2.5z" + '" fill="#fffbe6"/>';
    }
    return out + "</svg>";
  }

  var STAR = '<svg viewBox="0 0 100 100" aria-hidden="true">' +
    '<defs><radialGradient id="sg" cx="50%" cy="40%" r="60%"><stop offset="0" stop-color="#fffbe6"/>' +
    '<stop offset=".5" stop-color="#ffd166"/><stop offset="1" stop-color="#f59e0b"/></radialGradient></defs>' +
    '<polygon points="50,4 62,36 96,38 69,59 79,93 50,73 21,93 31,59 4,38 38,36" fill="url(#sg)" stroke="#fff3c4" stroke-width="2" stroke-linejoin="round"/>' +
    '<polygon points="50,18 57,38 50,58 43,38" fill="#ffffff" opacity=".55"/></svg>';

  function ball(f, i) {
    var style =
      "--c-bg:" + f.colors[0] + ";--c-accent:" + f.colors[1] +
      ";--c-font:'" + (f.font || "Montserrat") + "'" +
      ";--sway:" + (2.4 + (i % 4) * 0.5).toFixed(1) + "s;--delay:-" + (i * 0.6).toFixed(1) + "s";
    return '<a class="ball" href="' + f.slug + '.html" style="' + style + '">' +
      '<span class="ball-cap" aria-hidden="true"></span>' +
      '<span class="ball-glass"><img src="friends/' + f.slug + '/art.svg" alt="" loading="lazy"></span>' +
      "<b>" + f.name + "</b><small>" + f.vibe + "</small></a>";
  }


  // Подарки под ёлкой: нажми — крышка подпрыгивает, летят конфетти и сюрпризы
  var GIFT_COLORS = [["#e11d48", "#ffd166"], ["#7c3aed", "#a7f3d0"], ["#10b981", "#ff5ef1"], ["#f59e0b", "#e11d48"], ["#0ea5e9", "#fff3c4"]];
  function giftSvg(c, w) {
    return '<svg viewBox="0 0 100 100" aria-hidden="true">' +
      '<rect x="12" y="44" width="76" height="52" rx="5" fill="' + c[0] + '"/>' +
      '<rect x="12" y="44" width="76" height="52" rx="5" fill="#000" opacity=".12"/>' +
      '<rect x="44" y="44" width="12" height="52" fill="' + c[1] + '"/>' +
      '<g class="lid">' +
        '<rect x="6" y="32" width="88" height="16" rx="4" fill="' + c[0] + '"/>' +
        '<rect x="44" y="32" width="12" height="16" fill="' + c[1] + '"/>' +
        '<path d="M50 32 C38 10 18 16 28 28 C34 34 46 32 50 32 C54 32 66 34 72 28 C82 16 62 10 50 32Z" fill="' + c[1] + '" stroke="#00000033" stroke-width="2"/>' +
        '<circle cx="50" cy="31" r="5" fill="' + c[1] + '" stroke="#00000033" stroke-width="2"/>' +
      '</g>' +
      '<rect x="14" y="48" width="10" height="40" rx="3" fill="#fff" opacity=".18"/></svg>';
  }
  function giftsHtml() {
    var sizes = [0.78, 1, 1.25, 0.9, 0.72];
    return '<div class="xtree-foot">' + sizes.map(function (k, i) {
      return '<button class="gift" type="button" aria-label="Открыть подарок" style="--k:' + k + '">' + giftSvg(GIFT_COLORS[i]) + "</button>";
    }).join("") + "</div>";
  }

  var SURPRISES = ["🎁", "🍬", "⭐", "🎄", "❄️", "🍭", "🧸", "🎉", "🍪", "💚"];
  var CONF = ["#ff2d55", "#ffd60a", "#32d7ff", "#7dff6b", "#ff5ef1", "#ff9f1c", "#ffffff"];
  var layer = null, parts = [], running = false;

  function tick() {
    for (var i = parts.length - 1; i >= 0; i--) {
      var q = parts[i];
      q.vy += q.g; q.vx *= 0.99; q.x += q.vx; q.y += q.vy; q.r += q.vr; q.life -= q.decay;
      if (q.life <= 0) { q.el.remove(); parts.splice(i, 1); continue; }
      q.el.style.transform = "translate(" + q.x + "px," + q.y + "px) rotate(" + q.r + "deg)";
      q.el.style.opacity = Math.min(1, q.life * 2);
    }
    if (parts.length) requestAnimationFrame(tick); else running = false;
  }

  function spawn(x, y, emoji) {
    var el = document.createElement("span");
    var q = { el: el, x: x, y: y, r: Math.random() * 360, vr: (Math.random() - 0.5) * 14, life: 1 };
    if (emoji) {
      el.className = "gift-fly";
      el.textContent = SURPRISES[Math.floor(Math.random() * SURPRISES.length)];
      var a = -Math.PI / 2 + (Math.random() - 0.5) * 1.6, sp = 9 + Math.random() * 6;
      q.vx = Math.cos(a) * sp; q.vy = Math.sin(a) * sp; q.g = 0.32; q.decay = 0.011; q.vr *= 0.4;
    } else {
      el.className = "gift-conf";
      el.style.background = CONF[Math.floor(Math.random() * CONF.length)];
      if (Math.random() < 0.4) el.style.borderRadius = "50%";
      var a2 = -Math.PI / 2 + (Math.random() - 0.5) * 2.2, sp2 = 6 + Math.random() * 9;
      q.vx = Math.cos(a2) * sp2; q.vy = Math.sin(a2) * sp2; q.g = 0.22; q.decay = 0.008 + Math.random() * 0.006;
    }
    layer.appendChild(el);
    parts.push(q);
  }

  function openGift(btn) {
    if (!layer) {
      layer = document.createElement("div");
      layer.className = "gift-layer";
      document.body.appendChild(layer);
    }
    var r = btn.getBoundingClientRect();
    var x = r.left + r.width / 2, y = r.top + r.height * 0.3;
    btn.classList.remove("pop"); void btn.offsetWidth; btn.classList.add("pop");
    for (var i = 0; i < 46; i++) spawn(x, y, false);
    for (var j = 0; j < 7; j++) spawn(x, y, true);
    if (window.fxBurst) window.fxBurst(x, y, 1);
    if (!running) { running = true; requestAnimationFrame(tick); }
  }

  var F = window.FRIENDS;
  var rows = [[0, 1, 2], [3, 4, 5, 6], [7, 8, 9, 10, 11]];
  tree.innerHTML =
    treeSvg() +
    '<div class="xstar" title="Создатель сайта">' + STAR + "<b>Мирали</b></div>" +
    rows.map(function (r, k) {
      return '<div class="xrow r' + (k + 1) + '">' + r.map(function (i) { return F[i] ? ball(F[i], i) : ""; }).join("") + "</div>";
    }).join("") +
    '<div class="xtree-snow" aria-hidden="true"></div>' + giftsHtml();

  tree.addEventListener("click", function (e) {
    var g = e.target.closest(".gift");
    if (g) { e.stopPropagation(); openGift(g); }
  });

  // ---------- Большой отсчёт ----------
  var cd = document.getElementById("countdown");
  function cell(n, label) {
    return '<div class="cd-cell"><b>' + n + "</b><span>" + label + "</span></div>";
  }
  function pad(n) {
    return String(n).padStart(2, "0");
  }
  function update() {
    var t = window.timeLeft();
    if (t.done) {
      cd.innerHTML = '<div class="cd-done">🎉 С Новым годом, друзяшки! 🎉</div>';
      return;
    }
    cd.innerHTML =
      cell(t.days, window.plural(t.days, "день", "дня", "дней")) +
      cell(pad(t.hours), window.plural(t.hours, "час", "часа", "часов")) +
      cell(pad(t.minutes), "мин") +
      cell(pad(t.seconds), "сек");
  }
  update();
  setInterval(update, 1000);
})();

// ---------- Новогодняя музыка на главной ----------
// Без панели плеера: только регулятор громкости слева сверху.
(function () {
  var KEY = "homeVolume";
  var vol = 0.4; // средняя громкость по умолчанию
  try { var v = parseFloat(localStorage.getItem(KEY)); if (v >= 0 && v <= 1) vol = v; } catch (e) {}

  var audio = new Audio("assets/music/new-year.mp3");
  audio.loop = true;
  audio.volume = vol;

  var ICON_ON = '<svg viewBox="0 0 24 24"><path d="M4 9v6h4l5 4V5L8 9z"/><path d="M16 8.5a5 5 0 0 1 0 7M18.5 6a8.5 8.5 0 0 1 0 12" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>';
  var ICON_LOW = '<svg viewBox="0 0 24 24"><path d="M4 9v6h4l5 4V5L8 9z"/><path d="M16 8.5a5 5 0 0 1 0 7" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>';
  var ICON_OFF = '<svg viewBox="0 0 24 24"><path d="M4 9v6h4l5 4V5L8 9z"/><path d="M16 9l5 6M21 9l-5 6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>';

  var box = document.createElement("div");
  box.className = "vol";
  box.innerHTML =
    '<button class="vol-btn" type="button" aria-label="Выключить звук"></button>' +
    '<input class="vol-range" type="range" min="0" max="100" step="1" aria-label="Громкость">';
  document.body.appendChild(box);
  var btn = box.querySelector(".vol-btn");
  var range = box.querySelector(".vol-range");
  var lastVol = vol || 0.4;

  function render() {
    var v = audio.muted ? 0 : audio.volume;
    range.value = Math.round(v * 100);
    range.style.setProperty("--p", Math.round(v * 100) + "%");
    btn.innerHTML = v === 0 ? ICON_OFF : v < 0.5 ? ICON_LOW : ICON_ON;
    btn.setAttribute("aria-label", v === 0 ? "Включить звук" : "Выключить звук");
  }
  function save() { try { localStorage.setItem(KEY, String(audio.muted ? 0 : audio.volume)); } catch (e) {} }

  range.addEventListener("input", function () {
    var v = range.value / 100;
    audio.muted = false;
    audio.volume = v;
    if (v > 0) lastVol = v;
    if (v > 0 && audio.paused) play();
    render(); save();
  });
  btn.addEventListener("click", function () {
    if (audio.muted || audio.volume === 0) {
      audio.muted = false;
      audio.volume = lastVol || 0.4;
      if (audio.paused) play();
    } else {
      lastVol = audio.volume;
      audio.volume = 0;
    }
    render(); save();
  });

  // Автозапуск; если браузер не разрешил звук — включаем от первого касания страницы
  function play() {
    var pr = audio.play();
    if (pr && pr.catch) pr.catch(function () {
      var once = function (e) {
        if (e.target.closest && e.target.closest(".vol")) return;
        document.removeEventListener("pointerdown", once, true);
        document.removeEventListener("keydown", once, true);
        if (audio.paused && audio.volume > 0) audio.play().catch(function () {});
      };
      document.addEventListener("pointerdown", once, true);
      document.addEventListener("keydown", once, true);
    });
  }
  render();
  if (vol > 0) play();
})();
