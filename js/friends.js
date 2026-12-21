// ============================================================
// Список друзей и общие вещи: меню-вкладки, гирлянда, отсчёт.
// Чтобы добавить человека: добавь строку сюда, создай страницу
// <slug>.html (скопируй любую) и папку friends/<slug>/ с data.js
// ============================================================

window.FRIENDS = [
  { slug: "vadim",    name: "Вадим",   vibe: "чёрный · белый · красный", colors: ["#0b0b0b", "#e10600", "#ffffff"] },
  { slug: "zukha",    name: "Зуха",    vibe: "изумруд и фиолет",         colors: ["#06231c", "#10b981", "#a855f7"] },
  { slug: "lili",     name: "Лили",    vibe: "золотая осень",            colors: ["#2b1408", "#e07a1f", "#f4c95d"] },
  { slug: "slava",    name: "Слава",   vibe: "неон и фиолет",            colors: ["#0d0221", "#ff2bd6", "#22d3ee"] },
  { slug: "anton",    name: "Антон",   vibe: "чистый вайбкодинг",        colors: ["#0b0f0c", "#39ff88", "#7dd3fc"] },
  { slug: "ira",      name: "Ира",     vibe: "жёсткий вайб",             colors: ["#0e1013", "#c7d0db", "#38bdf8"] },
  { slug: "katya",    name: "Катя",    vibe: "slay queen",               colors: ["#2a0a1f", "#ff5fa2", "#f7c873"] },
  { slug: "katyusha", name: "Катюша",  vibe: "добрая душа",              colors: ["#fff4ec", "#f29bb2", "#8fd3c1"] },
  { slug: "lena",     name: "Лена",    vibe: "подруга-бомба",            colors: ["#1a0b2e", "#ff3e8a", "#ffe14d"] },
  { slug: "lyokha",   name: "Лёха",    vibe: "богатый вайб",             colors: ["#0a0906", "#d4af37", "#f5e6b3"] }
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
    '<a class="logo" href="index.html">Друзяшки <span>2027</span></a>' +
    '<nav class="tabs" aria-label="Друзья">' + tabs + "</nav>" +
    "</div>";

  // Прокручиваем меню к активной вкладке (на телефоне)
  var active = nav.querySelector(".tab.active");
  if (active) {
    var tabsEl = nav.querySelector(".tabs");
    tabsEl.scrollLeft = active.offsetLeft - tabsEl.clientWidth / 2 + active.clientWidth / 2;
  }

  // Гирлянда: провод + лампочки цветов темы (--g1, --g2, --g3)
  var garland = document.createElement("div");
  garland.className = "garland";
  garland.setAttribute("aria-hidden", "true");
  var count = Math.max(12, Math.round(window.innerWidth / 48));
  var bulbs = "";
  for (var i = 0; i < count; i++) {
    bulbs += '<i class="bulb" style="--c:var(--g' + ((i % 3) + 1) + ");--d:" + (i % 3) * 0.6 + 's"></i>';
  }
  garland.innerHTML =
    '<svg preserveAspectRatio="none" viewBox="0 0 100 34"><path d="M0 6 Q 2.5 22 5 6 T 10 6 T 15 6 T 20 6 T 25 6 T 30 6 T 35 6 T 40 6 T 45 6 T 50 6 T 55 6 T 60 6 T 65 6 T 70 6 T 75 6 T 80 6 T 85 6 T 90 6 T 95 6 T 100 6" fill="none" stroke="var(--muted)" stroke-opacity=".5" stroke-width=".6" vector-effect="non-scaling-stroke"/></svg>' +
    '<div class="bulbs">' + bulbs + "</div>";
  nav.insertAdjacentElement("afterend", garland);
})();
