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

  // Прокручиваем меню к активной вкладке (на телефоне)
  var active = nav.querySelector(".tab.active");
  if (active) {
    var tabsEl = nav.querySelector(".tabs");
    tabsEl.scrollLeft = active.offsetLeft - tabsEl.clientWidth / 2 + active.clientWidth / 2;
  }

  // Гирлянда: провод провисает дугами, лампочки висят на проводе
  var garland = document.createElement("div");
  garland.className = "garland";
  garland.setAttribute("aria-hidden", "true");
  nav.insertAdjacentElement("afterend", garland);

  // Яркие разноцветные лампочки (одинаковые на всех страницах)
  var BULBS = ["#ff2d55", "#ffcc00", "#2bff88", "#1ec8ff", "#b45cff", "#ff8a1f", "#ff4fd8"];

  function drawGarland() {
    var w = window.innerWidth;
    var span = w < 600 ? 96 : 140;           // длина одной дуги
    var sag = 14;                            // насколько провисает
    var top = 4;
    var spans = Math.ceil(w / span) + 1;
    var path = "M0 " + top;
    var hooks = "";
    var bulbs = "";
    var k = 0;

    for (var i = 0; i < spans; i++) {
      var x0 = i * span, x1 = x0 + span, cx = x0 + span / 2, cy = top + sag * 2;
      path += " Q" + cx + " " + cy + " " + x1 + " " + top;
      hooks += '<circle class="hook" cx="' + x1 + '" cy="' + top + '" r="2.5"/>';

      // 4 лампочки на дугу: точка на кривой и наклон по касательной
      [0.17, 0.39, 0.61, 0.83].forEach(function (t) {
        var x = (1 - t) * (1 - t) * x0 + 2 * (1 - t) * t * cx + t * t * x1;
        var y = (1 - t) * (1 - t) * top + 2 * (1 - t) * t * cy + t * t * top;
        var dy = 2 * (1 - t) * (cy - top) + 2 * t * (top - cy);
        var ang = Math.atan2(dy, span) * 57.3 * 0.6;
        var color = BULBS[k % BULBS.length];
        var delay = ((k % 7) * 0.35).toFixed(2) + "s"; // огоньки «бегут» волной
        bulbs +=
          '<g transform="translate(' + x.toFixed(1) + " " + y.toFixed(1) + ") rotate(" + ang.toFixed(1) + ')" style="--c:' + color + ";--d:" + delay + '">' +
          '<ellipse class="halo" cx="0" cy="13" rx="12" ry="15"/>' +
          '<rect class="cap" x="-3" y="0" width="6" height="5" rx="1"/>' +
          '<path class="glass" d="M0 4 C5 6 6 12 4.5 17 C3.5 20 -3.5 20 -4.5 17 C-6 12 -5 6 0 4Z"/>' +
          '<ellipse class="core" cx="0" cy="12" rx="2.2" ry="3.6"/>' +
          '<ellipse class="shine" cx="-1.8" cy="10" rx="1.2" ry="2.6"/>' +
          "</g>";
        k++;
      });
    }

    garland.innerHTML =
      '<svg width="' + w + '" height="52" viewBox="0 0 ' + w + ' 52">' +
      '<defs><filter id="bulb-blur" x="-100%" y="-100%" width="300%" height="300%"><feGaussianBlur stdDeviation="4.5"/></filter></defs>' +
      '<path class="wire" d="' + path + '"/>' + hooks + bulbs +
      "</svg>";
  }

  drawGarland();
  var gTimer;
  window.addEventListener("resize", function () {
    clearTimeout(gTimer);
    gTimer = setTimeout(drawGarland, 150);
  });
})();
