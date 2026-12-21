// ============================================================
// Главная: большой отсчёт до Нового года и карточки друзей
// ============================================================
(function () {
  // Светлый ли цвет (чтобы на светлой карточке был тёмный текст)
  function isLight(hex) {
    var n = parseInt(hex.slice(1), 16);
    var r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
    return (r * 299 + g * 587 + b * 114) / 1000 > 160;
  }

  // ---------- Карточки ----------
  var grid = document.getElementById("grid");
  grid.innerHTML = window.FRIENDS.map(function (f, i) {
    var bg = f.colors[0], accent = f.colors[1], accent2 = f.colors[2];
    var light = isLight(bg);
    var style =
      "--c-bg:" + bg + ";--c-accent:" + accent + ";--c-accent2:" + (light ? accent : accent2) +
      ";--c-text:" + (light ? "#4a2f38" : "#ffffff") +
      ";--c-font:'" + (f.font || "Montserrat") + "'" +
      ";--sway:" + (2.5 + (i % 4) * 0.6).toFixed(1) + "s;--delay:-" + (i * 0.7).toFixed(1) + "s";
    // Игрушка висит на нитке: колпачок, петля, «стеклянная» плитка
    return '<a class="friend-card" href="' + f.slug + '.html" style="' + style + '">' +
      '<span class="string" aria-hidden="true"></span>' +
      '<span class="cap" aria-hidden="true"></span>' +
      '<span class="toy">' +
      '<img src="friends/' + f.slug + '/art.svg" alt="" loading="lazy">' +
      "<h2>" + f.name + "</h2>" +
      "<p>" + f.vibe + "</p>" +
      "</span>" +
      "</a>";
  }).join("");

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
