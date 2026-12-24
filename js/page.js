// ============================================================
// Собирает страницу человека из friends/<slug>/data.js
// (window.FRIEND). Сам контент тут не трогаем — только в data.js
// ============================================================
(function () {
  var F = window.FRIEND;
  var app = document.getElementById("app");
  if (!F || !app) return;

  var dir = "friends/" + F.slug + "/";

  // Экранируем текст, чтобы кавычки и < > в историях ничего не ломали
  function esc(s) {
    return String(s == null ? "" : s)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  // ---------- Шапка ----------
  var chips = (F.vibe || []).map(function (v) {
    return '<span class="chip">' + esc(v) + "</span>";
  }).join("");

  var hero =
    '<section class="hero">' +
    "<div>" +
    '<span class="eyebrow">' + esc(F.eyebrow || "С Новым 2027 годом") + "</span>" +
    "<h1>" + esc(F.name) + "</h1>" +
    '<p class="tagline">' + esc(F.tagline) + "</p>" +
    '<div class="chips">' + chips + "</div>" +
    '<div class="countdown-mini" id="cd-mini"></div>' +
    '<a class="scroll-hint" href="' + (F.game || F.games ? "#game" : "#photos") + '">↓ ' + (F.game || F.games ? "там подарок" : "листай дальше") + "</a>" +
    "</div>" +
    // снежный шар вокруг картинки рисует js/winter.js
    '<div class="art globe" id="globe" role="button" tabindex="0" aria-label="Снежный шар: нажми, чтобы встряхнуть">' +
    '<img src="' + dir + 'art.svg" alt="Новогодняя иллюстрация: ' + esc(F.name) + '"></div>' +
    "</section>";

  // ---------- Подарок: коробка, внутри игра (папка games/) ----------
  function giftBox() {
    var c = "var(--gift)", r = "var(--gift2)";
    var poly = function (pts, fill, more) { return '<polygon points="' + pts + '" fill="' + fill + '" ' + (more || "") + "/>"; };
    var shade = function (pts, o) { return poly(pts, "#000", 'opacity="' + o + '"'); };
    return '<svg viewBox="0 -14 260 250" aria-hidden="true">' +
      '<defs><linearGradient id="gRay" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stop-color="#fff8d6"/><stop offset="1" stop-color="#fff3b0" stop-opacity="0"/></linearGradient>' +
      '<linearGradient id="gHi" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".45"/><stop offset=".6" stop-color="#fff" stop-opacity="0"/></linearGradient></defs>' +
      // стенки
      poly("28,112 130,146 130,232 28,196", c) + poly("28,112 130,146 130,232 28,196", "url(#gHi)") +
      poly("130,146 232,112 232,196 130,232", c) + shade("130,146 232,112 232,196 130,232", 0.3) +
      '<g fill="#fff" opacity=".22"><circle cx="48" cy="140" r="4"/><circle cx="50" cy="180" r="4"/><circle cx="110" cy="164" r="4"/><circle cx="112" cy="206" r="4"/><circle cx="150" cy="164" r="4"/><circle cx="148" cy="206" r="4"/><circle cx="212" cy="140" r="4"/><circle cx="210" cy="180" r="4"/></g>' +
      poly("68.8,125.6 89.2,132.4 89.2,217.6 68.8,210.4", r) + poly("170.8,132.4 191.2,125.6 191.2,210.4 170.8,217.6", r) + shade("170.8,132.4 191.2,125.6 191.2,210.4 170.8,217.6", 0.3) +
      // открытая коробка: свет изнутри
      poly("28,112 130,146 232,112 130,78", "#2a1c08") + poly("44,112 130,141 216,112 130,83", "#ffe9a0", 'opacity=".9"') +
      '<g class="rays">' + poly("60,112 200,112 268,-60 -8,-60", "url(#gRay)", 'opacity=".55"') + poly("90,112 170,112 214,-60 46,-60", "url(#gRay)", 'opacity=".7"') + "</g>" +
      // крышка с бантом
      '<g class="lid">' +
      poly("18,102 130,140 130,166 18,128", c) + poly("18,102 130,140 130,166 18,128", "url(#gHi)") +
      poly("130,140 242,102 242,128 130,166", c) + shade("130,140 242,102 242,128 130,166", 0.24) +
      poly("18,102 130,140 242,102 130,64", c) + poly("18,102 130,140 242,102 130,64", "#fff", 'opacity=".16"') +
      poly("62.8,117.2 85.2,124.8 197.2,86.8 174.8,79.2", r) + poly("174.8,124.8 197.2,117.2 85.2,79.2 62.8,86.8", r) +
      poly("62.8,117.2 85.2,124.8 85.2,150.8 62.8,143.2", r) + poly("174.8,124.8 197.2,117.2 197.2,143.2 174.8,150.8", r) + shade("174.8,124.8 197.2,117.2 197.2,143.2 174.8,150.8", 0.24) +
      '<g stroke="rgba(0,0,0,.22)" stroke-width="1.5" stroke-linejoin="round">' +
      '<path d="M128 100 C110 118 100 122 84 126 L98 134 C112 128 124 116 134 104Z M132 100 C150 118 160 122 176 126 L162 134 C148 128 136 116 126 104Z" fill="' + r + '"/>' +
      '<path d="M130 98 C104 40 44 34 52 72 C57 98 104 106 130 98Z M130 98 C156 40 216 34 208 72 C203 98 156 106 130 98Z" fill="' + r + '"/></g>' +
      '<path d="M126 94 C108 60 70 54 72 74 C76 92 108 96 126 94Z M134 94 C152 60 190 54 188 74 C184 92 152 96 134 94Z" fill="#000" opacity=".28"/>' +
      '<path d="M66 58 C78 48 98 56 110 70 M194 58 C182 48 162 56 150 70" fill="none" stroke="#fff" stroke-width="4" stroke-linecap="round" opacity=".45"/>' +
      '<ellipse cx="130" cy="97" rx="14" ry="12" fill="' + r + '" stroke="rgba(0,0,0,.25)" stroke-width="1.5"/><ellipse cx="126" cy="93" rx="5" ry="3.5" fill="#fff" opacity=".5"/>' +
      "</g></svg>";
  }
  // game — главная игра (games/<slug>.js), games — ещё подарки: { file: "ira-kitchen", title, about }
  var games = (F.game ? [F.game] : []).concat(F.games || []);
  var gift = !games.length ? "" :
    '<section class="block reveal" id="game">' +
    "<h2>" + esc(F.titles && F.titles.game || (games.length > 1 ? "Подарки для " : "Подарок для ") + (F.nameTo || F.name)) + "</h2>" +
    '<div class="gifts' + (games.length > 1 ? " many" : "") + '">' +
    games.map(function (q) {
      return '<div class="game" data-game="' + esc(q.file || F.slug) + '">' +
        '<button class="gift" type="button"><span class="gift-pic">' + giftBox() + "</span>" +
        '<span class="gift-text"><b>' + esc(q.title) + "</b><span>" + esc(q.about) + "</span><em>Открыть подарок</em></span></button></div>";
    }).join("") +
    "</div></section>";

  // ---------- Песни (можно несколько) ----------
  // Новый формат: songs: [{file, title, artist}]; старый song: {...} тоже понимаем
  var songs = (F.songs || (F.song ? [F.song] : [])).filter(function (t) { return t && t.file; });
  songs.forEach(function (t, i) {
    t.src = dir + t.file;
    t.title = t.title || (songs.length > 1 ? "Песня " + (i + 1) : "Песня для " + (F.nameTo || F.name));
    t.artist = t.artist || "";
  });
  // ---------- Фото ----------
  var photos = F.photos || [];
  var gallery =
    '<section class="block reveal" id="photos">' +
    "<h2>" + esc(F.titles && F.titles.photos || "Фотографии") + "</h2>" +
    '<div class="gallery" id="gallery">' +
    photos.map(function (p, i) {
      return '<figure class="photo" data-i="' + i + '"><div class="ph-card"><div class="ph-pic">' +
        '<img loading="lazy" decoding="async" src="' + dir + esc(p.file) + '" alt="' + esc(p.caption || F.name) + '"></div>' +
        "<figcaption>" + esc(p.caption) + "</figcaption>" +
        "</div></figure>";
    }).join("") +
    "</div>" +
    "</section>";

  // ---------- Истории ----------
  var stories = F.stories || [];
  var storiesHtml =
    '<section class="block reveal" id="stories">' +
    "<h2>" + esc(F.titles && F.titles.stories || "Истории") + "</h2>" +
    (stories.length
      ? '<div class="stories">' + stories.map(function (s) {
          return '<article class="card story">' +
            (s.title ? "<h3>" + esc(s.title) + "</h3>" : "") +
            "<p>" + esc(s.text) + "</p>" +
            "</article>";
        }).join("") + "</div>"
      : '<div class="placeholder"><span class="big">✍️</span>Истории уже пишутся — скоро тут будет что почитать</div>') +
    "</section>";

  // ---------- Пожелание ----------
  var wish =
    '<section class="block reveal" id="wish">' +
    "<h2>" + esc(F.titles && F.titles.wish || "Пожелание на 2027") + "</h2>" +
    '<div class="card wish">' +
    '<img class="wish-fir" src="assets/scene/corner.webp" alt="" loading="lazy" decoding="async">' +
    '<img class="wish-fir r" src="assets/scene/corner.webp" alt="" loading="lazy" decoding="async">' +
    '<div class="ny">2027</div>' +
    "<p>" + esc(F.wish) + "</p>" +
    "</div>" +
    "</section>";

  // ---------- Соседи (предыдущий / следующий) ----------
  var list = window.FRIENDS || [];
  var idx = list.map(function (f) { return f.slug; }).indexOf(F.slug);
  var neighbors = "";
  if (idx !== -1 && list.length > 1) {
    var prev = list[(idx - 1 + list.length) % list.length];
    var next = list[(idx + 1) % list.length];
    // соседние шары с ёлки
    var ball = function (f) {
      return '<span class="nb-ball" style="--c0:' + f.colors[0] + ";--c1:" + f.colors[1] + '"><img loading="lazy" decoding="async" src="friends/' + f.slug + '/art.svg" alt=""></span>';
    };
    neighbors =
      '<nav class="neighbors">' +
      '<a href="' + prev.slug + '.html">' + ball(prev) + "<span><small>← назад</small>" + esc(prev.name) + "</span></a>" +
      '<a href="' + next.slug + '.html"><span><small>дальше →</small>' + esc(next.name) + "</span>" + ball(next) + "</a>" +
      "</nav>";
  }

  app.innerHTML = hero + gift + gallery + storiesHtml + wish + neighbors;
  document.title = F.name + " · С Новым 2027!";

  // ---------- Снежный шар, снег на имени, иней в углах (js/winter.js) ----------
  if (window.snowGlobe) {
    window.snowGlobe(document.getElementById("globe"), list[idx] || { slug: F.slug, name: F.name, colors: ["#0b1236", "#5b8cff", "#ffd76a"] });
    window.snowCaps(app.querySelector(".hero h1"));
    setTimeout(window.frost, 500);
  }

  // ---------- Отсчёт до Нового года ----------
  var cd = document.getElementById("cd-mini");
  function updateCountdown() {
    var t = window.timeLeft();
    if (t.done) {
      cd.innerHTML = "🎉 <span>С Новым годом!</span>";
      return;
    }
    cd.innerHTML = "🎄 до Нового года <b>" + t.days + "</b> " + window.plural(t.days, "день", "дня", "дней") +
      " <b>" + String(t.hours).padStart(2, "0") + ":" + String(t.minutes).padStart(2, "0") + ":" + String(t.seconds).padStart(2, "0") + "</b>";
  }
  updateCountdown();
  setInterval(updateCountdown, 1000);

  // ---------- Плеер (js/player.js): вперемешку, повтор, плейлист, свои песни ----------
  window.initPlayer({
    key: F.slug,
    songs: songs,
    cover: dir + "art.svg",
    name: F.name,
    nameTo: F.nameTo,
    volume: 0.4
  });

  // ---------- Игра: файлы грузятся, только когда до коробки почти долистали ----------
  var gameBoxes = [].slice.call(app.querySelectorAll(".game")), gameBox = gameBoxes[0];
  if (gameBox) {
    var me = document.querySelector('script[src*="js/page.js"]'), ver = me && me.src.split("?")[1] ? "?" + me.src.split("?")[1] : "";
    var css = document.createElement("link");
    css.rel = "stylesheet"; css.href = "games/core.css" + ver;
    document.head.appendChild(css);
    var asked = false;
    var askGame = function () {
      if (asked) return;
      asked = true;
      var s = document.createElement("script");
      s.src = "games/core.js" + ver;
      s.onload = function () { gameBoxes.forEach(function (b) { window.Games.prepare(b.dataset.game); }); };
      s.onerror = function () { asked = false; s.remove(); };
      document.head.appendChild(s);
    };
    gameBoxes.forEach(function (b) {
      b.querySelector(".gift").addEventListener("click", function () {
        if (window.Games) window.Games.open(b, b.dataset.game);
        else { b.dataset.want = "1"; askGame(); }
      });
    });
    if ("IntersectionObserver" in window) {
      var gio = new IntersectionObserver(function (e) { if (e[e.length - 1].isIntersecting) { gio.disconnect(); askGame(); } }, { rootMargin: "500px" });
      gio.observe(gameBox);
    }
    // прислали ссылку с подарком внутри (какао, бит) — сразу открываем
    if (/^#\w+=/.test(location.hash)) {
      gameBox.dataset.want = "1";
      askGame();
      setTimeout(function () { gameBox.scrollIntoView({ block: "center" }); }, 400);
    }
  }

  // ---------- Галерея и просмотр фото ----------
  var galleryEl = document.getElementById("gallery");

  function emptyGallery() {
    var html = "";
    for (var i = 0; i < 3; i++) {
      html += '<div class="photo photo-empty"><div class="ph-card"><div class="ph-pic"><div><span>📸</span>Фото скоро будет</div></div><figcaption></figcaption></div></div>';
    }
    galleryEl.innerHTML = html;
  }

  if (!photos.length) {
    emptyGallery();
  } else {
    // Битые/отсутствующие фото просто убираем
    galleryEl.querySelectorAll(".photo img").forEach(function (img) {
      img.addEventListener("error", function () {
        img.closest(".photo").remove();
        if (!galleryEl.querySelector(".photo")) emptyGallery();
      });
    });

    var lb = document.createElement("div");
    lb.className = "lightbox";
    lb.innerHTML =
      '<button class="lb-btn lb-close" aria-label="Закрыть">✕</button>' +
      '<button class="lb-btn lb-prev" aria-label="Предыдущее">‹</button>' +
      '<img alt=""><p></p>' +
      '<button class="lb-btn lb-next" aria-label="Следующее">›</button>';
    document.body.appendChild(lb);

    var lbImg = lb.querySelector("img");
    var lbText = lb.querySelector("p");
    var current = 0;

    function visible() {
      return Array.prototype.slice.call(galleryEl.querySelectorAll(".photo:not(.photo-empty)"));
    }
    function show(n) {
      var items = visible();
      if (!items.length) return;
      current = (n + items.length) % items.length;
      var img = items[current].querySelector("img");
      lbImg.src = img.src;
      lbText.textContent = img.alt === F.name ? "" : img.alt;
      lb.classList.add("open");
    }
    function close() {
      lb.classList.remove("open");
    }

    galleryEl.addEventListener("click", function (e) {
      var fig = e.target.closest(".photo:not(.photo-empty)");
      if (fig) show(visible().indexOf(fig));
    });
    lb.querySelector(".lb-close").addEventListener("click", close);
    lb.querySelector(".lb-prev").addEventListener("click", function () { show(current - 1); });
    lb.querySelector(".lb-next").addEventListener("click", function () { show(current + 1); });
    lb.addEventListener("click", function (e) { if (e.target === lb) close(); });
    document.addEventListener("keydown", function (e) {
      if (!lb.classList.contains("open")) return;
      if (e.key === "Escape") close();
      if (e.key === "ArrowLeft") show(current - 1);
      if (e.key === "ArrowRight") show(current + 1);
    });
  }

  // ---------- Плавное появление блоков ----------
  var blocks = document.querySelectorAll(".reveal");
  if ("IntersectionObserver" in window) {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (en.isIntersecting) {
          en.target.classList.add("shown");
          io.unobserve(en.target);
        }
      });
    }, { threshold: 0.12 });
    blocks.forEach(function (b) { io.observe(b); });
    // Страховка: если анимация почему-то не сработала — через 3 сек показываем всё
    setTimeout(function () {
      blocks.forEach(function (b) { b.classList.add("shown"); });
    }, 3000);
  } else {
    blocks.forEach(function (b) { b.classList.add("shown"); });
  }
})();
