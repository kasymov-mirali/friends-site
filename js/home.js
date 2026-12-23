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

  // ---------- Дождик (мишура) пучками под верёвкой ----------
  var rope = document.querySelector(".tree-wrap .rope");
  if (rope) {
    var tinsel = document.createElement("div");
    tinsel.className = "tinsel";
    tinsel.setAttribute("aria-hidden", "true");
    rope.insertAdjacentElement("afterend", tinsel);

    // серебро и золото чаще, цветной дождик — пореже
    var TINSEL = ["#e9eef7", "#e9eef7", "#cfd8e6", "#ffd76a", "#ffd76a", "#ff4fd8", "#1ec8ff", "#2bff88", "#ff2d55"];
    var rnd = function (a, b) { return a + Math.random() * (b - a); };

    var drawTinsel = function () {
      var w = rope.offsetWidth;
      var defs = TINSEL.map(function (c, i) {
        return '<linearGradient id="tn' + i + '" x1="0" y1="0" x2="0" y2="1">' +
          '<stop offset="0" stop-color="' + c + '"/><stop offset="1" stop-color="' + c + '" stop-opacity="0.15"/></linearGradient>';
      }).join("");
      var html = "";
      for (var cx = rnd(10, 30); cx < w - 6; cx += rnd(26, 46)) {
        var strands = "";
        var n = Math.round(rnd(5, 9));
        for (var i = 0; i < n; i++) {
          var x = cx + rnd(-7, 7), len = rnd(26, 110), ci = Math.floor(Math.random() * TINSEL.length);
          // нить с мелким изломом, как настоящий дождик
          var d = "M" + x.toFixed(1) + " 0";
          for (var y = 5, s = 1; y < len; y += 5, s = -s) d += " L" + (x + s * rnd(0.8, 1.8)).toFixed(1) + " " + y;
          strands += '<path class="t" stroke="url(#tn' + ci + ')" d="' + d + '"/>';
          if (Math.random() < 0.45) strands += '<path class="glint" style="animation-delay:-' + rnd(0, 2).toFixed(2) + 's" d="' + d + '"/>';
        }
        html += '<g class="tuft" style="transform-origin:' + cx.toFixed(1) + "px 0px;animation-duration:" + rnd(2.4, 4.2).toFixed(2) +
          "s;animation-delay:-" + rnd(0, 4).toFixed(2) + 's">' + strands + "</g>";
      }
      tinsel.innerHTML = '<svg width="' + w + '" height="120" viewBox="0 0 ' + w + ' 120"><defs>' + defs + "</defs>" + html + "</svg>";
    };
    drawTinsel();
    var tTimer;
    window.addEventListener("resize", function () {
      clearTimeout(tTimer);
      tTimer = setTimeout(drawTinsel, 200);
    });
  }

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
