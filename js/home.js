// ============================================================
// Главная: большой отсчёт до Нового года и ёлка с шариками-друзьями
// ============================================================
(function () {
  // ---------- Ёлка: звезда-Мирали, шарики-друзья ----------
  var tree = document.getElementById("tree");

  // Ёлка: три яруса, снег на кончиках веток, гирлянда с мигающими лампочками
  function treeSvg() {
    var tiers = [
      [500, 0, 250, 360, 750, 360],
      [500, 230, 130, 690, 870, 690],
      [500, 540, 0, 1000, 1000, 1000]
    ];
    var greens = ["#1f7a4a", "#18663d", "#135532"];
    var out = '<svg class="xtree-bg" viewBox="0 0 1000 1000" preserveAspectRatio="none" aria-hidden="true">';
    tiers.forEach(function (t, i) {
      // ярус с «зубчиками» снизу
      var x0 = t[2], x1 = t[4], y = t[3], n = 8 + i * 4, step = (x1 - x0) / n;
      var d = "M" + t[0] + " " + t[1] + " L" + x1 + " " + y;
      for (var k = n; k > 0; k--) {
        d += " Q" + (x0 + step * (k - 0.5)) + " " + (y + 26) + " " + (x0 + step * (k - 1)) + " " + y;
      }
      d += "Z";
      out += '<path d="' + d + '" fill="' + greens[i] + '"/>';
      // светлая сторона яруса
      out += '<path d="M' + t[0] + " " + t[1] + " L" + x1 + " " + y + " L" + (t[0] + 40) + " " + y + 'Z" fill="#ffffff" opacity=".05"/>';
      // снег по нижнему краю
      for (var k2 = 0; k2 < n; k2++) {
        out += '<ellipse cx="' + (x0 + step * (k2 + 0.5)) + '" cy="' + (y + 16) + '" rx="' + (step * 0.36) + '" ry="9" fill="#f4f8ff" opacity=".9"/>';
      }
      // гирлянда-дуга с лампочками
      var gy = y - (y - t[1]) * 0.35, gx0 = t[0] - (t[0] - x0) * 0.62, gx1 = t[0] + (x1 - t[0]) * 0.62;
      out += '<path d="M' + gx0 + " " + (gy - 30) + " Q500 " + (gy + 60) + " " + gx1 + " " + (gy - 30) + '" fill="none" stroke="#2b2b2b" stroke-width="3" opacity=".7"/>';
      var colors = ["#ff4d6d", "#ffd166", "#4cc9f0", "#a7f3d0"];
      for (var j = 1; j < 9; j++) {
        var tt = j / 9;
        var lx = (1 - tt) * (1 - tt) * gx0 + 2 * (1 - tt) * tt * 500 + tt * tt * gx1;
        var ly = (1 - tt) * (1 - tt) * (gy - 30) + 2 * (1 - tt) * tt * (gy + 60) + tt * tt * (gy - 30);
        out += '<circle class="lamp" cx="' + lx.toFixed(0) + '" cy="' + (ly + 8).toFixed(0) + '" r="9" fill="' + colors[j % 4] + '"/>';
      }
    });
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

  var F = window.FRIENDS;
  var rows = [[0, 1, 2], [3, 4, 5, 6], [7, 8, 9, 10, 11]];
  tree.innerHTML =
    treeSvg() +
    '<div class="xstar" title="Создатель сайта">' + STAR + "<b>Мирали</b></div>" +
    rows.map(function (r, k) {
      return '<div class="xrow r' + (k + 1) + '">' + r.map(function (i) { return F[i] ? ball(F[i], i) : ""; }).join("") + "</div>";
    }).join("") +
    '<div class="xtree-foot" aria-hidden="true">🎁<span style="font-size:1.4em">🎁</span>🎁</div>';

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
