// ============================================================
// Плеер-панель внизу экрана (как в Spotify): автозапуск, переключение песен,
// сворачивание. Используется и на страницах друзей, и на главной.
// window.initPlayer({ songs: [{src, title, artist}], cover, name, nameTo, volume, hint })
// ============================================================
(function () {
  "use strict";
  var ICON_PLAY = '<svg viewBox="0 0 24 24"><path d="M7 4.5v15l13-7.5z"/></svg>';
  var ICON_PAUSE = '<svg viewBox="0 0 24 24"><path d="M6 4h4v16H6zM14 4h4v16h-4z"/></svg>';

  // Перемешать порядок песен (каждый заход — новый порядок)
  window.shuffleSongs = function (list) {
    for (var i = list.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1));
      var t = list[i]; list[i] = list[j]; list[j] = t;
    }
    return list;
  };

  window.initPlayer = function (opts) {
  var songs = opts.songs || [];
  var F = { name: opts.name || "", nameTo: opts.nameTo || opts.name || "" };
  // ---------- Плеер: панель внизу экрана (как в Spotify) ----------
  // Песни добавляются в friends/<имя>/data.js → songs. Пока песен нет — панель пишет «скоро появится».
  var ICON_PREV = '<svg viewBox="0 0 24 24"><path d="M6 5h2v14H6zM20 5v14L9 12z"/></svg>';
  var ICON_NEXT = '<svg viewBox="0 0 24 24"><path d="M16 5h2v14h-2zM4 5v14l11-7z"/></svg>';
  var ICON_DOWN = '<svg viewBox="0 0 24 24"><path d="M7 9l5 5 5-5z"/></svg>';

  function fmt(sec) {
    if (!isFinite(sec) || sec < 0) sec = 0;
    var m = Math.floor(sec / 60), x = Math.floor(sec % 60);
    return m + ":" + (x < 10 ? "0" : "") + x;
  }

  var bar = document.createElement("div");
  var savedCollapsed = false;
  try { savedCollapsed = localStorage.getItem("barCollapsed") === "1"; } catch (e) {}
  bar.className = "sbar" + (savedCollapsed ? " collapsed" : "");
  bar.id = "sbar";
  bar.innerHTML =
    '<button class="sbar-tab" type="button" aria-label="Показать плеер">' +
      '<span class="eq" aria-hidden="true"><i></i><i></i><i></i><i></i></span><span>Музыка</span></button>' +
    '<div class="sbar-inner">' +
      '<div class="sbar-left">' +
        '<img class="sbar-cover" src="' + opts.cover + '" alt="">' +
        '<div class="sbar-text"><div class="sbar-title"></div><div class="sbar-sub"></div></div>' +
      "</div>" +
      '<div class="sbar-center">' +
        '<div class="sbar-ctrl">' +
          '<button class="sbar-btn prev" type="button" aria-label="Предыдущая">' + ICON_PREV + "</button>" +
          '<button class="sbar-btn main" type="button" aria-label="Играть">' + ICON_PLAY + "</button>" +
          '<button class="sbar-btn next" type="button" aria-label="Следующая">' + ICON_NEXT + "</button>" +
        "</div>" +
        '<div class="sbar-progress"><span class="sbar-time cur">0:00</span>' +
          '<div class="sbar-line"><div class="sbar-fill"></div></div>' +
          '<span class="sbar-time dur">0:00</span></div>' +
      "</div>" +
      '<div class="sbar-right">' +
        '<button class="sbar-btn hide" type="button" aria-label="Скрыть плеер">' + ICON_DOWN + "</button>" +
      "</div>" +
    "</div>";
  document.body.appendChild(bar);
  document.body.classList.add("has-sbar");

  var bTitle = bar.querySelector(".sbar-title");
  var bSub = bar.querySelector(".sbar-sub");
  var bFill = bar.querySelector(".sbar-fill");
  var bLine = bar.querySelector(".sbar-line");
  var bCur = bar.querySelector(".sbar-time.cur");
  var bDur = bar.querySelector(".sbar-time.dur");
  var bPlay = bar.querySelector(".sbar-btn.main");
  var bPrev = bar.querySelector(".sbar-btn.prev");
  var bNext = bar.querySelector(".sbar-btn.next");

  function setCollapsed(on) {
    bar.classList.toggle("collapsed", on);
    try { localStorage.setItem("barCollapsed", on ? "1" : "0"); } catch (e) {}
  }
  bar.querySelector(".sbar-btn.hide").addEventListener("click", function () { setCollapsed(true); });
  bar.querySelector(".sbar-tab").addEventListener("click", function () { setCollapsed(false); });

  // Песен нет (или все файлы не нашлись) — панель в режиме «скоро»
  function noSongs() {
    bar.classList.add("empty");
    bar.classList.remove("playing");
    bTitle.textContent = "Песня скоро появится";
    bSub.textContent = "Для " + (F.nameTo || F.name) + " 🎵";
    bPlay.disabled = bPrev.disabled = bNext.disabled = true;
    bPlay.innerHTML = ICON_PLAY;
  }

  if (!songs.length) {
    noSongs();
  } else {
    var audio = new Audio();
    audio.volume = opts.volume || 0.4; // средняя громкость
    audio.preload = "auto";
    var current = 0;
    var broken = {};      // песни, файл которых не нашёлся
    var unlocked = false; // браузер разрешил звук

    function render() {
      var t = songs[current];
      bTitle.textContent = t.title;
      var alive = songs.filter(function (x, j) { return !broken[j]; }).length;
      var pos = songs.slice(0, current + 1).filter(function (x, j) { return !broken[j]; }).length;
      bSub.textContent = (t.artist ? t.artist : "Песня для " + (F.nameTo || F.name)) + (alive > 1 ? " · " + pos + " из " + alive : "");
      bPrev.disabled = bNext.disabled = alive < 2;
      bar.classList.toggle("playing", !audio.paused);
      bPlay.innerHTML = audio.paused ? ICON_PLAY : ICON_PAUSE;
      bPlay.setAttribute("aria-label", audio.paused ? "Играть" : "Пауза");
    }

    function load(i) {
      current = (i + songs.length) % songs.length;
      audio.src = songs[current].src;
      bFill.style.width = "0";
      bCur.textContent = "0:00";
      bDur.textContent = "0:00";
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
      if (bar.querySelector(".sbar-hint")) return;
      var h = document.createElement("div");
      h.className = "sbar-hint";
      h.textContent = opts.hint || "🎵 Нажми, чтобы включить песню";
      bar.appendChild(h);
      // Первое же касание страницы включает музыку
      var once = function (e) {
        if (e.type === "pointerdown" && e.target.closest && e.target.closest(".sbar")) return;
        if (e.type === "keydown" && e.code === "Space") return;
        document.removeEventListener("pointerdown", once, true);
        document.removeEventListener("keydown", once, true);
        if (!unlocked && audio.paused) play();
      };
      document.addEventListener("pointerdown", once, true);
      document.addEventListener("keydown", once, true);
    }

    function hideHint() {
      var h = bar.querySelector(".sbar-hint");
      if (h) h.remove();
    }

    function nextWorking(step) {
      for (var n = 1; n <= songs.length; n++) {
        var j = (current + step * n + songs.length) % songs.length;
        if (!broken[j]) return j;
      }
      return -1;
    }

    // Файл не нашёлся — пропускаем песню
    audio.addEventListener("error", function () {
      broken[current] = true;
      var j = nextWorking(1);
      if (j === -1) {
        audio.removeAttribute("src");
        hideHint();
        noSongs();
        return;
      }
      var wasPlaying = unlocked;
      load(j);
      if (wasPlaying) play();
    });

    audio.addEventListener("play", function () { unlocked = true; hideHint(); render(); });
    audio.addEventListener("pause", render);
    audio.addEventListener("loadedmetadata", function () { bDur.textContent = fmt(audio.duration); });
    audio.addEventListener("timeupdate", function () {
      var d = audio.duration || 0;
      bFill.style.width = d ? (audio.currentTime / d) * 100 + "%" : "0";
      bCur.textContent = fmt(audio.currentTime);
    });
    // Песня закончилась — следующая (если одна — по кругу)
    audio.addEventListener("ended", function () {
      var j = nextWorking(1);
      if (j === -1) return;
      load(j);
      play();
    });

    bPlay.addEventListener("click", function () {
      if (audio.paused) play();
      else audio.pause();
    });
    bPrev.addEventListener("click", function () {
      var j = nextWorking(-1);
      if (j !== -1) { load(j); play(); }
    });
    bNext.addEventListener("click", function () {
      var j = nextWorking(1);
      if (j !== -1) { load(j); play(); }
    });
    bLine.addEventListener("click", function (e) {
      if (!audio.duration) return;
      var r = bLine.getBoundingClientRect();
      audio.currentTime = ((e.clientX - r.left) / r.width) * audio.duration;
    });

    // Пробел — пауза/продолжить (если не печатаем текст)
    document.addEventListener("keydown", function (e) {
      if (e.code === "Space" && !/INPUT|TEXTAREA|BUTTON/.test(document.activeElement.tagName)) {
        e.preventDefault();
        if (audio.paused) play();
        else audio.pause();
      }
    });

    // Заранее проверяем, какие файлы есть на сайте (с диска проверка не работает — тогда пропустим при игре)
    if (window.fetch && location.protocol.indexOf("http") === 0) {
      songs.forEach(function (t, i) {
        if (i === 0) return; // первую проверит сам плеер
        fetch(t.src, { method: "HEAD" }).then(function (r) {
          if (!r.ok) { broken[i] = true; render(); }
        }).catch(function () {});
      });
    }

    load(0);
    play(); // автозапуск при заходе на страницу
  }

  };
})();
