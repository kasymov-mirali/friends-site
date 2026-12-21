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

  var ICON_PLAY = '<svg viewBox="0 0 24 24"><path d="M7 4.5v15l13-7.5z"/></svg>';
  var ICON_PAUSE = '<svg viewBox="0 0 24 24"><path d="M6 4h4v16H6zM14 4h4v16h-4z"/></svg>';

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
    '<a class="scroll-hint" href="#song">↓ листай дальше</a>' +
    "</div>" +
    '<div class="art"><img src="' + dir + 'art.svg" alt="Новогодняя иллюстрация: ' + esc(F.name) + '"></div>' +
    "</section>";

  // ---------- Песня ----------
  var song = F.song || {};
  var songTitle = song.title || "Песня для " + (F.nameTo || F.name);
  var player =
    '<section class="block reveal" id="song">' +
    "<h2>" + esc(F.titles && F.titles.song || "Песенка") + "</h2>" +
    '<div class="card player" id="player">' +
    '<button class="play" type="button" aria-label="Играть">' + ICON_PLAY + "</button>" +
    '<div class="track">' +
    '<div class="track-title">' + esc(songTitle) + "</div>" +
    '<div class="track-artist">' + esc(song.artist || "") + "</div>" +
    '<div class="bar"><div class="fill"></div></div>' +
    '<div class="time">0:00</div>' +
    "</div>" +
    '<div class="eq" aria-hidden="true"><i></i><i></i><i></i><i></i></div>' +
    (song.file ? '<audio preload="metadata" src="' + dir + esc(song.file) + '"></audio>' : "") +
    "</div>" +
    "</section>";

  // ---------- Фото ----------
  var photos = F.photos || [];
  var gallery =
    '<section class="block reveal" id="photos">' +
    "<h2>" + esc(F.titles && F.titles.photos || "Фотографии") + "</h2>" +
    '<div class="gallery" id="gallery">' +
    photos.map(function (p, i) {
      return '<figure class="photo" data-i="' + i + '">' +
        '<img loading="lazy" src="' + dir + esc(p.file) + '" alt="' + esc(p.caption || F.name) + '">' +
        (p.caption ? "<figcaption>" + esc(p.caption) + "</figcaption>" : "") +
        "</figure>";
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
    neighbors =
      '<nav class="neighbors">' +
      '<a href="' + prev.slug + '.html"><small>← назад</small>' + esc(prev.name) + "</a>" +
      '<a href="' + next.slug + '.html"><small>дальше →</small>' + esc(next.name) + "</a>" +
      "</nav>";
  }

  app.innerHTML = hero + player + gallery + storiesHtml + wish + neighbors;
  document.title = F.name + " · С Новым 2027!";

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

  // ---------- Плеер ----------
  var playerEl = document.getElementById("player");
  var audio = playerEl.querySelector("audio");
  var btn = playerEl.querySelector(".play");
  var fill = playerEl.querySelector(".fill");
  var bar = playerEl.querySelector(".bar");
  var timeEl = playerEl.querySelector(".time");

  function fmt(sec) {
    if (!isFinite(sec)) return "0:00";
    var m = Math.floor(sec / 60), s = Math.floor(sec % 60);
    return m + ":" + (s < 10 ? "0" : "") + s;
  }

  // Если файла песни нет — показываем аккуратную заглушку вместо плеера
  var songGone = false;
  function songMissing() {
    if (songGone) return; // заглушку ставим только один раз
    songGone = true;
    playerEl.outerHTML =
      '<div class="placeholder"><span class="big">🎵</span>Песенка скоро появится</div>';
  }

  if (!audio) {
    songMissing();
  } else {
    audio.addEventListener("error", songMissing);
    btn.addEventListener("click", function () {
      if (audio.paused) {
        audio.play().catch(function (err) {
          // NotSupportedError = файла нет или формат не читается
          if (err && err.name === "NotSupportedError") songMissing();
        });
      } else {
        audio.pause();
      }
    });
    audio.addEventListener("play", function () {
      playerEl.classList.add("playing");
      btn.innerHTML = ICON_PAUSE;
      btn.setAttribute("aria-label", "Пауза");
    });
    audio.addEventListener("pause", function () {
      playerEl.classList.remove("playing");
      btn.innerHTML = ICON_PLAY;
      btn.setAttribute("aria-label", "Играть");
    });
    audio.addEventListener("timeupdate", function () {
      var d = audio.duration || 0;
      fill.style.width = d ? (audio.currentTime / d) * 100 + "%" : "0";
      timeEl.textContent = fmt(audio.currentTime) + " / " + fmt(d);
    });
    audio.addEventListener("loadedmetadata", function () {
      timeEl.textContent = "0:00 / " + fmt(audio.duration);
    });
    // Перемотка кликом по полоске
    bar.addEventListener("click", function (e) {
      if (!audio.duration) return;
      var rect = bar.getBoundingClientRect();
      audio.currentTime = ((e.clientX - rect.left) / rect.width) * audio.duration;
    });
  }

  // ---------- Галерея и просмотр фото ----------
  var galleryEl = document.getElementById("gallery");

  function emptyGallery() {
    var html = "";
    for (var i = 0; i < 3; i++) {
      html += '<div class="photo photo-empty"><div><span>📸</span>Фото скоро будет</div></div>';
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
