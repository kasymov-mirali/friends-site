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
    '<a class="scroll-hint" href="#photos">↓ листай дальше</a>' +
    "</div>" +
    // снежный шар вокруг картинки рисует js/winter.js
    '<div class="art globe" id="globe" role="button" tabindex="0" aria-label="Снежный шар: нажми, чтобы встряхнуть">' +
    '<img src="' + dir + 'art.svg" alt="Новогодняя иллюстрация: ' + esc(F.name) + '"></div>' +
    "</section>";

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

  app.innerHTML = hero + gallery + storiesHtml + wish + neighbors;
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
