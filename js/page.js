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

  // ---------- Песни (можно несколько) ----------
  // Новый формат: songs: [{file, title, artist}]; старый song: {...} тоже понимаем
  var songs = (F.songs || (F.song ? [F.song] : [])).filter(function (t) { return t && t.file; });
  songs.forEach(function (t, i) {
    t.src = dir + t.file;
    t.title = t.title || (songs.length > 1 ? "Песня " + (i + 1) : "Песня для " + (F.nameTo || F.name));
    t.artist = t.artist || "";
  });
  var player =
    '<section class="block reveal" id="song">' +
    "<h2>" + esc(F.titles && F.titles.song || (songs.length > 1 ? "Песни" : "Песенка")) + "</h2>" +
    '<div class="playlist" id="playlist">' +
    songs.map(function (t, i) {
      return '<button class="track-row" type="button" data-i="' + i + '">' +
        '<span class="track-num">' + (i + 1) + "</span>" +
        '<span class="track-text"><b>' + esc(t.title) + "</b><small>" + esc(t.artist) + "</small></span>" +
        '<span class="eq" aria-hidden="true"><i></i><i></i><i></i><i></i></span>' +
        "</button>";
    }).join("") +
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

  // ---------- Плеер: автозапуск, переключение, мини-плеер в углу ----------
  var playlistEl = document.getElementById("playlist");
  var ICON_PREV = '<svg viewBox="0 0 24 24"><path d="M6 5h2v14H6zM20 5v14L9 12z"/></svg>';
  var ICON_NEXT = '<svg viewBox="0 0 24 24"><path d="M16 5h2v14h-2zM4 5v14l11-7z"/></svg>';

  function noSongs() {
    playlistEl.outerHTML = '<div class="placeholder"><span class="big">🎵</span>Песенка скоро появится</div>';
    var m = document.getElementById("mini");
    if (m) m.remove();
  }

  if (!songs.length) {
    noSongs();
  } else {
    var audio = new Audio();
    audio.preload = "auto";
    var current = 0;
    var broken = {};      // песни, файл которых не нашёлся
    var unlocked = false; // браузер разрешил звук

    // Мини-плеер
    var mini = document.createElement("div");
    var savedCollapsed = false;
    try { savedCollapsed = localStorage.getItem("miniCollapsed") === "1"; } catch (e) {}
    mini.className = "mini" + (savedCollapsed ? " collapsed" : "");
    mini.id = "mini";
    mini.innerHTML =
      '<button class="mini-disc" type="button" aria-label="Свернуть или развернуть плеер"></button>' +
      '<div class="mini-body"><div class="mini-title"></div><div class="mini-sub"></div>' +
      '<div class="mini-bar"><div class="mini-fill"></div></div></div>' +
      '<div class="mini-ctrl">' +
      '<button class="mini-btn prev" type="button" aria-label="Предыдущая">' + ICON_PREV + "</button>" +
      '<button class="mini-btn main" type="button" aria-label="Играть">' + ICON_PLAY + "</button>" +
      '<button class="mini-btn next" type="button" aria-label="Следующая">' + ICON_NEXT + "</button>" +
      "</div>";
    document.body.appendChild(mini);

    var mTitle = mini.querySelector(".mini-title");
    var mSub = mini.querySelector(".mini-sub");
    var mFill = mini.querySelector(".mini-fill");
    var mBar = mini.querySelector(".mini-bar");
    var mPlay = mini.querySelector(".mini-btn.main");
    var mPrev = mini.querySelector(".mini-btn.prev");
    var mNext = mini.querySelector(".mini-btn.next");
    if (songs.length < 2) {
      mPrev.disabled = true;
      mNext.disabled = true;
    }

    function rows() {
      return playlistEl.querySelectorAll(".track-row");
    }

    function render() {
      var t = songs[current];
      mTitle.textContent = t.title;
      var alive = songs.filter(function (x, j) { return !broken[j]; }).length;
      var pos = songs.slice(0, current + 1).filter(function (x, j) { return !broken[j]; }).length;
      mSub.textContent = (t.artist ? t.artist + " · " : "") + pos + " из " + alive;
      var single = alive < 2;
      mPrev.disabled = single;
      mNext.disabled = single;
      rows().forEach(function (r) {
        var on = +r.getAttribute("data-i") === current;
        r.classList.toggle("current", on);
        r.classList.toggle("playing", on && !audio.paused);
        r.querySelector(".track-num").innerHTML = on && !audio.paused ? ICON_PAUSE : +r.getAttribute("data-i") + 1;
      });
      mini.classList.toggle("playing", !audio.paused);
      mPlay.innerHTML = audio.paused ? ICON_PLAY : ICON_PAUSE;
      mPlay.setAttribute("aria-label", audio.paused ? "Играть" : "Пауза");
    }

    function load(i) {
      current = (i + songs.length) % songs.length;
      audio.src = songs[current].src;
      mFill.style.width = "0";
      render();
    }

    // Попытка запустить; если браузер не разрешил звук — просим нажать
    function play() {
      var pr = audio.play();
      if (pr && pr.catch) {
        pr.then(function () {
          unlocked = true;
          hideHint();
        }).catch(function (err) {
          if (err && err.name === "NotAllowedError") showHint();
        });
      }
    }

    function showHint() {
      if (mini.querySelector(".mini-hint")) return;
      var h = document.createElement("div");
      h.className = "mini-hint";
      h.textContent = "🎵 Нажми, чтобы включить песню";
      mini.appendChild(h);
      // Первое же касание страницы включает музыку
      var once = function (e) {
        // Клик по плееру или списку обработают их кнопки, пробел — свой обработчик
        if (e.type === "pointerdown" && e.target.closest && e.target.closest(".mini, .playlist")) return;
        if (e.type === "keydown" && e.code === "Space") return;
        document.removeEventListener("pointerdown", once, true);
        document.removeEventListener("keydown", once, true);
        if (!unlocked && audio.paused) play();
      };
      document.addEventListener("pointerdown", once, true);
      document.addEventListener("keydown", once, true);
    }

    function hideHint() {
      var h = mini.querySelector(".mini-hint");
      if (h) h.remove();
    }

    function nextWorking(step) {
      for (var n = 1; n <= songs.length; n++) {
        var j = (current + step * n + songs.length) % songs.length;
        if (!broken[j]) return j;
      }
      return -1;
    }

    // Файл не нашёлся — убираем песню и пробуем следующую
    audio.addEventListener("error", function () {
      broken[current] = true;
      var row = playlistEl.querySelector('.track-row[data-i="' + current + '"]');
      if (row) row.remove();
      var j = nextWorking(1);
      if (j === -1) {
        noSongs();
        audio.removeAttribute("src");
        return;
      }
      var wasPlaying = unlocked;
      load(j);
      if (wasPlaying) play();
    });

    audio.addEventListener("play", function () { unlocked = true; hideHint(); render(); });
    audio.addEventListener("pause", render);
    audio.addEventListener("timeupdate", function () {
      var d = audio.duration || 0;
      mFill.style.width = d ? (audio.currentTime / d) * 100 + "%" : "0";
    });
    // Песня закончилась — следующая (если одна — по кругу)
    audio.addEventListener("ended", function () {
      var j = nextWorking(1);
      if (j === -1) return;
      load(j);
      play();
    });

    mPlay.addEventListener("click", function () {
      if (audio.paused) play();
      else audio.pause();
    });
    mPrev.addEventListener("click", function () {
      var j = nextWorking(-1);
      if (j !== -1) { load(j); play(); }
    });
    mNext.addEventListener("click", function () {
      var j = nextWorking(1);
      if (j !== -1) { load(j); play(); }
    });
    mBar.addEventListener("click", function (e) {
      if (!audio.duration) return;
      var r = mBar.getBoundingClientRect();
      audio.currentTime = ((e.clientX - r.left) / r.width) * audio.duration;
    });
    mini.querySelector(".mini-disc").addEventListener("click", function () {
      mini.classList.toggle("collapsed");
      try { localStorage.setItem("miniCollapsed", mini.classList.contains("collapsed") ? "1" : "0"); } catch (e) {}
    });

    // Клик по песне в списке
    playlistEl.addEventListener("click", function (e) {
      var row = e.target.closest(".track-row");
      if (!row) return;
      var i = +row.getAttribute("data-i");
      if (i === current && !audio.paused) {
        audio.pause();
      } else {
        if (i !== current) load(i);
        play();
      }
    });

    // Пробел — пауза/продолжить (если не печатаем текст)
    document.addEventListener("keydown", function (e) {
      if (e.code === "Space" && !/INPUT|TEXTAREA|BUTTON/.test(document.activeElement.tagName)) {
        e.preventDefault();
        if (audio.paused) play();
        else audio.pause();
      }
    });

    // Заранее проверяем, какие файлы есть на сайте, и убираем отсутствующие из списка
    // (если сайт открыт просто файлом с диска, проверка не сработает — тогда пропустим их при игре)
    if (window.fetch && location.protocol.indexOf("http") === 0) {
      songs.forEach(function (t, i) {
        if (i === 0) return; // первую проверит сам плеер
        fetch(t.src, { method: "HEAD" }).then(function (r) {
          if (!r.ok) {
            broken[i] = true;
            var row = playlistEl.querySelector('.track-row[data-i="' + i + '"]');
            if (row) row.remove();
            render();
          }
        }).catch(function () {});
      });
    }

    load(0);
    play(); // автозапуск при заходе на страницу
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
