// ============================================================
// Список друзей и общие вещи: меню-вкладки, гирлянда, отсчёт.
// Чтобы добавить человека: добавь строку сюда, создай страницу
// <slug>.html (скопируй любую) и папку friends/<slug>/ с data.js
// ============================================================

window.FRIENDS = [
  { slug: "vadim",    name: "Вадим",   vibe: "клоун и монтажёр", colors: ["#0c0c0c", "#f2f2f2", "#bdbdbd"], font: "Oswald" },
  { slug: "zukha",    name: "Зуха",    vibe: "изумрудный парень",         colors: ["#06231c", "#10b981", "#a855f7"], font: "Raleway" },
  { slug: "lili",     name: "Лили",    vibe: "легенда",            colors: ["#2b1408", "#e07a1f", "#f4c95d"], font: "Lora" },
  { slug: "slava",    name: "Слава",   vibe: "просто лучший)",            colors: ["#070b18", "#ff3d6e", "#5ee7ff"], font: "Exo 2" },
  { slug: "anton",    name: "Антон",   vibe: "чистый вайбкодинг",        colors: ["#0b0f0c", "#39ff88", "#7dd3fc"], font: "JetBrains Mono" },
  { slug: "ira",      name: "Ира",     vibe: "мамми-вайб 💅",            colors: ["#1c0a10", "#d1193f", "#e8c4b0"], font: "Montserrat Alternates" },
  { slug: "katya",    name: "Катя",    vibe: "салон красоты",               colors: ["#2a0a1f", "#ff5fa2", "#f7c873"], font: "Playfair Display" },
  { slug: "katyusha", name: "Катюша",  vibe: "добрая душа",              colors: ["#2b2224", "#d9a3ae", "#a9cfc2"], font: "Nunito" },
  { slug: "lena",     name: "Лена",    vibe: "мемчик 6 7",            colors: ["#1a0b2e", "#ff3e8a", "#ffe14d"], font: "Rubik" },
  { slug: "lyokha",   name: "Лёха",    vibe: "техподдержка",             colors: ["#0b1220", "#3b82f6", "#34d399"], font: "IBM Plex Sans" },
  { slug: "vadik",    name: "Вадик",   vibe: "студент 📚",     colors: ["#120f1c", "#f5c542", "#ff5a36"], font: "Unbounded" },
  { slug: "lera",     name: "Лера",    vibe: "стримерша 🔴",            colors: ["#120a24", "#c084fc", "#ff4fd8"], font: "Russo One" }
];

// Момент Нового года (местное время). Меняется в одном месте.
window.NEW_YEAR = new Date(2027, 0, 1, 0, 0, 0);

// Склонение: 1 день, 2 дня, 5 дней
window.plural = function (n, one, few, many) {
  var m10 = n % 10, m100 = n % 100;
  if (m10 === 1 && m100 !== 11) return one;
  if (m10 >= 2 && m10 <= 4 && (m100 < 12 || m100 > 14)) return few;
  return many;
};

// Сколько осталось до Нового года: {days, hours, minutes, seconds, done}
window.timeLeft = function () {
  var diff = window.NEW_YEAR - new Date();
  if (diff <= 0) return { done: true, days: 0, hours: 0, minutes: 0, seconds: 0 };
  var s = Math.floor(diff / 1000);
  return {
    done: false,
    days: Math.floor(s / 86400),
    hours: Math.floor((s % 86400) / 3600),
    minutes: Math.floor((s % 3600) / 60),
    seconds: s % 60
  };
};

// Рисуем меню и гирлянду на любой странице, где есть #topnav
(function () {
  var nav = document.getElementById("topnav");
  if (!nav) return;

  var current = document.body.getAttribute("data-theme") || "home";

  var tabs = window.FRIENDS.map(function (f) {
    var cls = "tab" + (f.slug === current ? " active" : "");
    return '<a class="' + cls + '" href="' + f.slug + '.html">' + f.name + "</a>";
  }).join("");

  nav.innerHTML =
    '<div class="topnav-inner">' +
    '<a class="logo" href="index.html"><img src="assets/chihnyata-icon.png" alt=""><b>Чихнята <span>2027</span></b></a>' +
    '<nav class="tabs" aria-label="Друзья">' + tabs + "</nav>" +
    "</div>";

  // Активную вкладку ставим в середину меню (на телефоне).
  // Второй раз — когда загрузится шрифт: ширина имён от него меняется
  var active = nav.querySelector(".tab.active");
  if (active) {
    var tabsEl = nav.querySelector(".tabs");
    var center = function () { tabsEl.scrollLeft = active.offsetLeft - tabsEl.offsetLeft - (tabsEl.clientWidth - active.offsetWidth) / 2; };
    center();
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(center);
  }

  // Гирлянда: еловая ветка провисает дугами, на ней лампочки, ягоды и снег.
  // Рисуем её один раз на холстах: внизу — сама ветка с лампочками, поверх — четыре
  // слоя со светом. Мигает только прозрачность этих слоёв, это почти бесплатно.
  var garland = document.createElement("div");
  garland.className = "garland";
  garland.setAttribute("aria-hidden", "true");
  nav.insertAdjacentElement("afterend", garland);

  // Яркие разноцветные лампочки (одинаковые на всех страницах)
  var BULBS = ["#ff2d55", "#ffcc00", "#2bff88", "#1ec8ff", "#b45cff", "#ff8a1f", "#ff4fd8"];
  var GH = 76, garW = 0; // высота холста, px

  function layer(cls, w, dpr) {
    var c = document.createElement("canvas");
    c.className = cls;
    c.width = Math.round(w * dpr);
    c.height = Math.round(GH * dpr);
    // картинка рисуется один раз — процессором, чтобы видеокарта при открытии страницы не задумывалась
    var g = c.getContext("2d", { willReadFrequently: true });
    g.scale(dpr, dpr);
    garland.appendChild(c);
    return g;
  }

  function drawGarland() {
    var w = document.documentElement.clientWidth;
    if (w === garW) return;
    garW = w;
    garland.textContent = "";
    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    var small = w < 600, span = small ? 98 : 150, sag = small ? 12 : 16, top = 3, k = small ? 0.82 : 1;
    span = w / Math.max(1, Math.round(w / span)); // целое число дуг по ширине экрана
    var base = layer("g-base", w, dpr), lit = [0, 1, 2, 3].map(function (i) { return layer("g-lit g" + i, w, dpr); });
    var seed = 5, r = function () { seed = (seed * 16807) % 2147483647; return seed / 2147483647; }; // одинаково при каждой загрузке
    var at = function (x) { var t = (x / span) % 1; return top + sag * 4 * t * (1 - t); };        // высота ветки в точке x
    var slope = function (x) { var t = (x / span) % 1; return sag * 4 * (1 - 2 * t) / span; };

    // хвоя: тёмная подложка, потом светлее
    base.lineCap = "round";
    [["#0a3322", 1.7, 11], ["#14633c", 1.4, 10], ["#2a9458", 1.1, 8], ["#63c98a", 0.8, 6]].forEach(function (l, li) {
      base.strokeStyle = l[0];
      base.lineWidth = l[1] * k;
      base.beginPath();
      for (var x = -6; x < w + 6; x += li < 2 ? 1.6 : 3.4) {
        var a = Math.atan(slope(Math.max(0, x))) + (r() < 0.5 ? 1 : -1) * (0.35 + r() * 1.05), y = at(Math.max(0, x)) + (r() - 0.5) * 3, n = l[2] * k * (0.65 + r() * 0.6);
        base.moveTo(x, y);
        base.lineTo(x + Math.cos(a) * n, y + Math.sin(a) * n);
      }
      base.stroke();
    });
    // снежок сверху на хвое
    for (var sx = 0; sx < w; sx += 5 + r() * 9) {
      if (Math.sin(sx / 23) + Math.sin(sx / 61 + 2) < -0.35) continue;
      base.fillStyle = "rgba(255,255,255," + (0.65 + r() * 0.3).toFixed(2) + ")";
      base.beginPath();
      base.ellipse(sx, at(sx) - 5 * k - r() * 1.5, (3 + r() * 4) * k, (1.6 + r() * 1.3) * k, slope(sx), 0, 6.3);
      base.fill();
    }

    // лампочки: 4 на дугу; ягоды и бант — на креплениях
    var spans = Math.round(w / span), n = 0;
    for (var i = 0; i < spans; i++) {
      [0.14, 0.38, 0.62, 0.86].forEach(function (t) {
        var bx = (i + t) * span, by = at(bx) + 4 * k, c = BULBS[n % BULBS.length];
        var ang = Math.atan(slope(bx)) * 0.7 + (r() - 0.5) * 0.25;
        bulb(base, bx, by, k, ang, c, false);
        bulb(lit[n % 4], bx, by, k, ang, c, true);
        n++;
      });
      [i * span, i === spans - 1 ? w : -99].forEach(function (hx) { if (hx > -50) berries(base, hx, top + 5 * k, k); });
    }
  }

  // лампочка: on — слой со светом, иначе — сама стекляшка и цоколь
  function bulb(g, x, y, k, a, c, on) {
    g.save();
    g.translate(x, y);
    g.rotate(a);
    g.scale(k, k);
    if (on) {
      var h = g.createRadialGradient(0, 14, 0, 0, 14, 34);
      h.addColorStop(0, c + "e6"); h.addColorStop(0.22, c + "8c"); h.addColorStop(0.55, c + "2e"); h.addColorStop(1, c + "00");
      g.fillStyle = h;
      g.fillRect(-34, -20, 68, 68);
    }
    g.beginPath();
    g.moveTo(0, 5); g.bezierCurveTo(7, 7.5, 8, 15, 5.2, 21); g.bezierCurveTo(3.2, 25.5, -3.2, 25.5, -5.2, 21); g.bezierCurveTo(-8, 15, -7, 7.5, 0, 5);
    var f = g.createRadialGradient(-1, 13, 0, 0, 14, 11);
    if (on) { f.addColorStop(0, "#ffffff"); f.addColorStop(0.32, "#fff7dc"); f.addColorStop(0.62, c); f.addColorStop(1, c); }
    else { f.addColorStop(0, c); f.addColorStop(1, c); }
    g.fillStyle = f;
    g.fill();
    if (!on) {
      g.fillStyle = "rgba(6,10,40,.38)"; g.fill();         // выключенная — темнее
      g.fillStyle = "#c9a44a"; g.fillRect(-3.4, 0, 6.8, 6.4); // цоколь
      g.fillStyle = "rgba(60,30,0,.45)"; g.fillRect(-3.4, 2, 6.8, 1); g.fillRect(-3.4, 4.2, 6.8, 1);
    }
    g.fillStyle = "rgba(255,255,255,.75)";
    g.beginPath(); g.ellipse(-2.6, 11.5, 1.3, 3.2, 0.25, 0, 6.3); g.fill();
    g.restore();
  }

  // красный бантик с ягодами на креплении ветки
  function berries(g, x, y, k) {
    g.save();
    g.translate(x, y);
    g.scale(k, k);
    g.fillStyle = "#b80f2e";
    [-1, 1].forEach(function (d) { // петли и ленты
      g.beginPath(); g.moveTo(0, 0); g.bezierCurveTo(d * 6, -10, d * 19, -9, d * 16, 1); g.bezierCurveTo(d * 14, 8, d * 5, 5, 0, 0); g.fill();
      g.beginPath(); g.moveTo(0, 0); g.lineTo(d * 5, 20); g.lineTo(d * 8.5, 16.5); g.lineTo(d * 12, 18); g.closePath(); g.fill();
    });
    g.fillStyle = "rgba(255,120,140,.75)";
    [-1, 1].forEach(function (d) { g.beginPath(); g.ellipse(d * 10, -3.4, 5, 1.5, d * -0.15, 0, 6.3); g.fill(); });
    [[0, 0, 5], [-4.5, 5, 3.6], [4.5, 5, 3.6]].forEach(function (b) {
      var q = g.createRadialGradient(b[0] - b[2] * 0.35, b[1] - b[2] * 0.4, 0, b[0], b[1], b[2]);
      q.addColorStop(0, "#fff6d8"); q.addColorStop(0.35, "#ffd052"); q.addColorStop(1, "#b9750d");
      g.fillStyle = q;
      g.beginPath(); g.arc(b[0], b[1], b[2], 0, 6.3); g.fill();
    });
    g.restore();
  }

  drawGarland();
  var gTimer;
  window.addEventListener("resize", function () {
    clearTimeout(gTimer);
    gTimer = setTimeout(drawGarland, 150);
  });
})();
