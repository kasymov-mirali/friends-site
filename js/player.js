// ============================================================
// Плеер-панель внизу экрана (как mp3-плеер):
//  - песни играют сразу при заходе, каждый раз в случайном порядке;
//  - кнопки: перемешать, назад, пауза, вперёд, повтор (всё / одна / выкл);
//  - плейлист: список песен, можно выбрать любую;
//  - «+ Добавить песню» — свой файл с компьютера или телефона. Если задан
//    SONGS_API, песня уходит посреднику (worker/songs-worker.js), он сохраняет
//    её на GitHub, и через ~минуту её слышат все. Без SONGS_API песня
//    хранится только в этом браузере (IndexedDB);
//  - панель можно свернуть во вкладку «Музыка».
// window.initPlayer({ key, songs: [{src, title, artist}], cover, name, nameTo, volume, hint })
// ============================================================
(function () {
  "use strict";

  var I = {
    play: '<svg viewBox="0 0 24 24"><path d="M7 4.5v15l13-7.5z"/></svg>',
    pause: '<svg viewBox="0 0 24 24"><path d="M6 4h4v16H6zM14 4h4v16h-4z"/></svg>',
    prev: '<svg viewBox="0 0 24 24"><path d="M6 5h2v14H6zM20 5v14L9 12z"/></svg>',
    next: '<svg viewBox="0 0 24 24"><path d="M16 5h2v14h-2zM4 5v14l11-7z"/></svg>',
    down: '<svg viewBox="0 0 24 24"><path d="M7 9l5 5 5-5z"/></svg>',
    shuffle: '<svg viewBox="0 0 24 24"><path d="M3 7h3.5c2 0 3.2 1 4.3 2.6l2.4 4.8c1.1 1.6 2.3 2.6 4.3 2.6H20M3 17h3.5c1.4 0 2.4-.5 3.2-1.4M13.3 8.4c.8-.9 1.8-1.4 3.2-1.4H20M17.5 4.5 20 7l-2.5 2.5M17.5 14.5 20 17l-2.5 2.5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    repeat: '<svg viewBox="0 0 24 24"><path d="M4 11V9a3 3 0 0 1 3-3h12M16.5 3.5 19 6l-2.5 2.5M20 13v2a3 3 0 0 1-3 3H5M7.5 20.5 5 18l2.5-2.5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    list: '<svg viewBox="0 0 24 24"><path d="M4 6h11M4 11h11M4 16h7M17 14v6M14 17h6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>',
    cloud: '<svg viewBox="0 0 24 24"><path d="M7 18h10a4 4 0 0 0 .6-7.95A6 6 0 0 0 6.1 9.6 4.2 4.2 0 0 0 7 18zM12 15V10M9.5 12.5 12 10l2.5 2.5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    plus: '<svg viewBox="0 0 24 24"><path d="M12 5v14M5 12h14" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/></svg>',
    volHi: '<svg viewBox="0 0 24 24"><path d="M4 9v6h4l5 4V5L8 9z"/><path d="M16 8.5a5 5 0 0 1 0 7M18.5 6a8.5 8.5 0 0 1 0 12" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>',
    volLo: '<svg viewBox="0 0 24 24"><path d="M4 9v6h4l5 4V5L8 9z"/><path d="M16 8.5a5 5 0 0 1 0 7" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>',
    volOff: '<svg viewBox="0 0 24 24"><path d="M4 9v6h4l5 4V5L8 9z"/><path d="M16 9l5 6M21 9l-5 6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>',
    x: '<svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6 6 18" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/></svg>'
  };

  // Адрес посредника (Cloudflare Worker), который сохраняет песни на GitHub.
  // Пусто — добавленные песни остаются только в браузере, как раньше.
  var SONGS_API = "";
  var MAX_MB = 15;

  function rnd(n) { return Math.floor(Math.random() * n); }
  function fmt(sec) {
    if (!isFinite(sec) || sec < 0) sec = 0;
    var m = Math.floor(sec / 60), x = Math.floor(sec % 60);
    return m + ":" + (x < 10 ? "0" : "") + x;
  }
  function esc(s) {
    return String(s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; });
  }
  function ls(k, v) {
    try {
      if (v === undefined) return localStorage.getItem(k);
      localStorage.setItem(k, v);
    } catch (e) { return null; }
  }

  // Старое имя оставлено для совместимости
  window.shuffleSongs = function (list) { return list; };

  // ---------- Свои песни: хранятся в браузере (IndexedDB) ----------
  var DB = {
    open: function () {
      return new Promise(function (ok, fail) {
        if (!window.indexedDB) return fail(new Error("no idb"));
        var r = indexedDB.open("chihnyata-music", 1);
        r.onupgradeneeded = function () {
          var st = r.result.createObjectStore("songs", { keyPath: "id", autoIncrement: true });
          st.createIndex("page", "page");
        };
        r.onsuccess = function () { ok(r.result); };
        r.onerror = function () { fail(r.error); };
      });
    },
    list: function (page) {
      return DB.open().then(function (db) {
        return new Promise(function (ok) {
          var out = [];
          var req = db.transaction("songs").objectStore("songs").index("page").openCursor(IDBKeyRange.only(page));
          req.onsuccess = function () {
            var c = req.result;
            if (c) { out.push(c.value); c.continue(); } else ok(out);
          };
          req.onerror = function () { ok(out); };
        });
      });
    },
    add: function (rec) {
      return DB.open().then(function (db) {
        return new Promise(function (ok, fail) {
          var req = db.transaction("songs", "readwrite").objectStore("songs").add(rec);
          req.onsuccess = function () { ok(req.result); };
          req.onerror = function () { fail(req.error); };
        });
      });
    },
    get: function (id) {
      return DB.open().then(function (db) {
        return new Promise(function (ok) {
          var req = db.transaction("songs").objectStore("songs").get(id);
          req.onsuccess = function () { ok(req.result); };
          req.onerror = function () { ok(null); };
        });
      });
    },
    remove: function (id) {
      return DB.open().then(function (db) {
        db.transaction("songs", "readwrite").objectStore("songs").delete(id);
      });
    }
  };

  window.initPlayer = function (opts) {
    var key = opts.key || location.pathname;
    var who = opts.nameTo || opts.name || "";
    var songs = (opts.songs || []).slice();   // {src, title, artist, own?: id}
    var order = [];                            // порядок воспроизведения (индексы songs)
    var pos = 0;                               // где мы в order
    var broken = {};                           // файлы, которые не открылись
    var shuffle = ls("plShuffle") !== "0";     // по умолчанию — вперемешку
    var repeat = ls("plRepeat") || "all";      // all | one | off
    var unlocked = false;
    var cloud = !!SONGS_API && /^[a-z0-9-]+$/.test(key); // песни загружаются для всех
    var dir = "friends/" + key + "/";
    var upKeys = {}; // ключи удаления песен, которые добавил этот браузер
    try { upKeys = JSON.parse(ls("songKeys") || "{}") || {}; } catch (e) { upKeys = {}; }
    function myKey(s) { return s.up ? upKeys[key + "/" + s.up] : null; }

    // ---------- Разметка ----------
    var bar = document.createElement("div");
    bar.className = "sbar" + (ls("barCollapsed") === "1" ? " collapsed" : "");
    bar.id = "sbar";
    bar.innerHTML =
      '<button class="sbar-tab" type="button" aria-label="Показать плеер">' +
        '<span class="eq" aria-hidden="true"><i></i><i></i><i></i><i></i></span><span>Музыка</span></button>' +
      '<div class="sbar-list" hidden>' +
        '<div class="sbar-list-head"><b>Плейлист</b><span class="sbar-count"></span>' +
          '<span class="sbar-list-tg">' +
            '<button class="sbar-btn tg shuf" type="button" data-proxy=".sbar-ctrl .shuf" aria-label="Вперемешку">' + I.shuffle + "</button>" +
            '<button class="sbar-btn tg rep" type="button" data-proxy=".sbar-ctrl .rep" aria-label="Повтор">' + I.repeat + "<em>1</em></button>" +
          "</span>" +
          '<button class="sbar-add" type="button">' + I.plus + "<span>Добавить песню</span></button></div>" +
        '<ol class="sbar-items"></ol>' +
        '<p class="sbar-note"></p>' +
      "</div>" +
      '<input class="sbar-file" type="file" accept="audio/*" multiple hidden>' +
      '<div class="sbar-inner">' +
        '<div class="sbar-left">' +
          '<canvas class="sbar-cover" width="156" height="156" aria-hidden="true"></canvas>' +
          '<div class="sbar-text"><div class="sbar-title"></div><div class="sbar-sub"></div></div>' +
        "</div>" +
        '<div class="sbar-center">' +
          '<div class="sbar-ctrl">' +
            '<button class="sbar-btn tg shuf" type="button" aria-label="Вперемешку">' + I.shuffle + "</button>" +
            '<button class="sbar-btn prev" type="button" aria-label="Предыдущая">' + I.prev + "</button>" +
            '<button class="sbar-btn main" type="button" aria-label="Играть">' + I.play + "</button>" +
            '<button class="sbar-btn next" type="button" aria-label="Следующая">' + I.next + "</button>" +
            '<button class="sbar-btn tg rep" type="button" aria-label="Повтор">' + I.repeat + "<em>1</em></button>" +
          "</div>" +
          '<div class="sbar-progress"><span class="sbar-time cur">0:00</span>' +
            '<div class="sbar-line"><div class="sbar-fill"></div></div>' +
            '<span class="sbar-time dur">0:00</span></div>' +
        "</div>" +
        '<div class="sbar-right">' +
          '<div class="sbar-vol"><button class="sbar-btn volb" type="button" aria-label="Громкость"></button>' +
            '<input class="sbar-vol-range" type="range" min="0" max="100" step="1" aria-label="Громкость"></div>' +
          '<button class="sbar-btn pl" type="button" aria-label="Плейлист">' + I.list + "</button>" +
          '<button class="sbar-btn hide" type="button" aria-label="Скрыть плеер">' + I.down + "</button>" +
        "</div>" +
      "</div>";
    document.body.appendChild(bar);
    document.body.classList.add("has-sbar");

    function $(s) { return bar.querySelector(s); }
    var bTitle = $(".sbar-title"), bSub = $(".sbar-sub"), bFill = $(".sbar-fill"), bLine = $(".sbar-line");
    var bCur = $(".sbar-time.cur"), bDur = $(".sbar-time.dur");
    var bPlay = $(".sbar-btn.main"), bPrev = $(".sbar-btn.prev"), bNext = $(".sbar-btn.next");
    var bShuf = $(".sbar-ctrl .shuf"), bRep = $(".sbar-ctrl .rep"), bPl = $(".sbar-btn.pl");
    var list = $(".sbar-list"), items = $(".sbar-items"), count = $(".sbar-count"), file = $(".sbar-file");

    // Обложка — неподвижный снимок картинки друга: живая SVG в шаре уже двигается,
    // вторая такая же в плеере только зря грузила бы телефон.
    // Анимации картинки ставим на паузу в середине, чтобы всё уже было нарисовано.
    function drawCover(src, done) {
      var pic = new Image(), c = bar.querySelector(".sbar-cover");
      pic.onload = function () { c.getContext("2d").drawImage(pic, 0, 0, c.width, c.height); if (done) done(); };
      pic.src = src;
    }
    if (/\.svg$/.test(opts.cover) && window.fetch) {
      fetch(opts.cover).then(function (r) { return r.text(); }).then(function (t) {
        t = t.replace(/<\/svg>\s*$/, "<style>*{animation-delay:-7.3s!important;animation-play-state:paused!important}</style></svg>");
        var u = URL.createObjectURL(new Blob([t], { type: "image/svg+xml" }));
        drawCover(u, function () { URL.revokeObjectURL(u); });
      }).catch(function () { drawCover(opts.cover); });
    } else drawCover(opts.cover);

    var audio = new Audio();
    // громкость: по умолчанию средняя, выбранная запоминается для всех страниц
    var savedVol = parseFloat(ls("playerVolume"));
    audio.volume = savedVol >= 0 && savedVol <= 1 ? savedVol : (opts.volume || 0.4);
    audio.preload = "auto";

    // ---------- Порядок ----------
    function alive() { return songs.map(function (s, i) { return i; }).filter(function (i) { return !broken[i]; }); }
    function cur() { return order.length ? order[pos] : -1; }

    // Перестроить порядок; keep — песня, которая должна остаться текущей
    function rebuild(keep) {
      var a = alive();
      if (shuffle) {
        for (var i = a.length - 1; i > 0; i--) { var j = rnd(i + 1), t = a[i]; a[i] = a[j]; a[j] = t; }
        if (keep != null && a.indexOf(keep) > -1) { a.splice(a.indexOf(keep), 1); a.unshift(keep); }
      }
      order = a;
      pos = keep != null && a.indexOf(keep) > -1 ? a.indexOf(keep) : 0;
    }

    // ---------- Отрисовка ----------
    function render() {
      var i = cur(), has = i > -1;
      bar.classList.toggle("empty", !has);
      bPlay.disabled = !has;
      bPrev.disabled = bNext.disabled = order.length < 2 && repeat !== "one";
      if (!has) {
        bTitle.textContent = "Песня скоро появится";
        bSub.textContent = "Для " + who + " 🎵 · можно добавить свою";
      } else {
        var s = songs[i];
        bTitle.textContent = s.title;
        bSub.textContent = (s.artist || "Песня для " + who) + (order.length > 1 ? " · " + (pos + 1) + " из " + order.length : "");
      }
      bar.classList.toggle("playing", !audio.paused);
      bPlay.innerHTML = audio.paused ? I.play : I.pause;
      bPlay.setAttribute("aria-label", audio.paused ? "Играть" : "Пауза");
      bar.querySelectorAll(".shuf").forEach(function (b) {
        b.classList.toggle("on", shuffle);
        b.title = shuffle ? "Вперемешку: вкл" : "Вперемешку: выкл";
      });
      bar.querySelectorAll(".rep").forEach(function (b) {
        b.classList.toggle("on", repeat !== "off");
        b.classList.toggle("one", repeat === "one");
        b.title = repeat === "all" ? "Повтор: весь плейлист" : repeat === "one" ? "Повтор: одна песня" : "Повтор: выкл";
      });
      renderList();
    }

    function mark(s) {
      if (s.pending) return (s.artist ? " · " : "") + "загружается…";
      if (s.own) return (s.artist ? " · " : "") + (cloud ? "только у тебя" : "твоя");
      if (myKey(s)) return (s.artist ? " · " : "") + "добавлена тобой";
      return "";
    }

    function renderList() {
      var a = alive();
      count.textContent = a.length ? a.length + " " + (window.plural ? window.plural(a.length, "песня", "песни", "песен") : "песен") : "";
      // в списке — в порядке воспроизведения
      items.innerHTML = order.map(function (i, k) {
        var s = songs[i];
        return '<li class="' + (k === pos ? "now" : "") + '" data-i="' + i + '">' +
          '<span class="n">' + (k === pos && !audio.paused ? '<span class="eq"><i></i><i></i><i></i></span>' : k + 1) + "</span>" +
          '<span class="t"><b>' + esc(s.title) + "</b><small>" + esc(s.artist || "") + mark(s) + "</small></span>" +
          (s.own && cloud ? '<button class="share" type="button" title="Отправить всем" aria-label="Отправить всем" data-own="' + s.own + '">' + I.cloud + "</button>" : "") +
          (s.own ? '<button class="del" type="button" aria-label="Убрать" data-own="' + s.own + '">' + I.x + "</button>" : "") +
          (myKey(s) ? '<button class="del" type="button" title="Удалить у всех" aria-label="Удалить у всех" data-up="' + esc(s.up) + '">' + I.x + "</button>" : "") +
          "</li>";
      }).join("") || '<li class="none">Пока пусто — добавь песню ✨</li>';
    }

    // ---------- Воспроизведение ----------
    function load(k) {
      if (!order.length) { audio.removeAttribute("src"); render(); return; }
      pos = (k + order.length) % order.length;
      audio.src = songs[cur()].src;
      bFill.style.width = "0";
      bCur.textContent = bDur.textContent = "0:00";
      ls("plLast:" + key, songs[cur()].src);
      render();
    }

    function play() {
      if (cur() < 0) return;
      var pr = audio.play();
      if (pr && pr.catch) {
        pr.then(function () { unlocked = true; hideHint(); })
          .catch(function (err) { if (err && err.name === "NotAllowedError") showHint(); });
      }
    }

    function step(d) {
      if (!order.length) return;
      var k = pos + d;
      if (k >= order.length) {
        if (shuffle) {
          var was = cur();
          rebuild(null); k = 0;
          if (order.length > 1 && order[0] === was) order.push(order.shift()); // не повторять подряд
        }
        else k = 0;
      }
      load(k);
      play();
    }

    function showHint() {
      if ($(".sbar-hint")) return;
      var h = document.createElement("div");
      h.className = "sbar-hint";
      h.textContent = opts.hint || "🎵 Нажми, чтобы включить песню";
      bar.appendChild(h);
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
    function hideHint() { var h = $(".sbar-hint"); if (h) h.remove(); }

    audio.addEventListener("error", function () {
      if (!audio.getAttribute("src")) return;
      var i = cur();
      broken[i] = true;
      var was = unlocked;
      rebuild(null);
      if (!order.length) { hideHint(); load(0); return; }
      load(0);
      if (was) play();
    });
    audio.addEventListener("play", function () { unlocked = true; hideHint(); render(); });
    audio.addEventListener("pause", render);
    audio.addEventListener("loadedmetadata", function () { bDur.textContent = fmt(audio.duration); });
    audio.addEventListener("timeupdate", function () {
      var d = audio.duration || 0;
      bFill.style.width = d ? (audio.currentTime / d) * 100 + "%" : "0";
      bCur.textContent = fmt(audio.currentTime);
    });
    audio.addEventListener("ended", function () {
      if (repeat === "one") { audio.currentTime = 0; play(); return; }
      if (pos + 1 >= order.length && repeat === "off") { render(); return; }
      step(1);
    });

    // ---------- Кнопки ----------
    bPlay.addEventListener("click", function () { if (audio.paused) play(); else audio.pause(); });
    bPrev.addEventListener("click", function () {
      // как в плеерах: если песня идёт дольше 3 секунд — сначала в начало
      if (audio.currentTime > 3) { audio.currentTime = 0; return; }
      if (pos > 0) { load(pos - 1); play(); } else if (order.length > 1) { load(order.length - 1); play(); }
    });
    bNext.addEventListener("click", function () { step(1); });
    bShuf.addEventListener("click", function () {
      shuffle = !shuffle;
      ls("plShuffle", shuffle ? "1" : "0");
      rebuild(cur() > -1 ? cur() : null);
      render();
    });
    bRep.addEventListener("click", function () {
      repeat = repeat === "all" ? "one" : repeat === "one" ? "off" : "all";
      ls("plRepeat", repeat);
      render();
    });
    bLine.addEventListener("click", function (e) {
      if (!audio.duration) return;
      var r = bLine.getBoundingClientRect();
      audio.currentTime = ((e.clientX - r.left) / r.width) * audio.duration;
    });

    function setCollapsed(on) {
      bar.classList.toggle("collapsed", on);
      if (on) list.hidden = true;
      ls("barCollapsed", on ? "1" : "0");
    }
    $(".sbar-btn.hide").addEventListener("click", function () { setCollapsed(true); });
    $(".sbar-tab").addEventListener("click", function () { setCollapsed(false); });
    bPl.addEventListener("click", function () {
      list.hidden = !list.hidden;
      bPl.classList.toggle("on", !list.hidden);
      if (!list.hidden) { var now = items.querySelector(".now"); if (now) now.scrollIntoView({ block: "nearest" }); }
    });
    // клик мимо плейлиста — закрыть
    document.addEventListener("pointerdown", function (e) {
      if (!list.hidden && !bar.contains(e.target)) { list.hidden = true; bPl.classList.remove("on"); }
    });

    items.addEventListener("click", function (e) {
      var share = e.target.closest(".share");
      if (share) {
        var sid = +share.getAttribute("data-own"), ls2 = null;
        songs.forEach(function (x) { if (x.own === sid) ls2 = x; });
        if (ls2 && !ls2.pending) shareLocal(ls2);
        return;
      }
      var delUp = e.target.closest(".del[data-up]");
      if (delUp) {
        var f = delUp.getAttribute("data-up"), s2 = null;
        songs.forEach(function (x) { if (x.up === f) s2 = x; });
        if (s2) removeCloud(s2);
        return;
      }
      var del = e.target.closest(".del");
      if (del) {
        var id = +del.getAttribute("data-own");
        var idx = -1;
        songs.forEach(function (s, i) { if (s.own === id) idx = i; });
        if (idx > -1) {
          var wasCur = idx === cur();
          broken[idx] = true; // убираем из списка
          if (songs[idx].src.indexOf("blob:") === 0) URL.revokeObjectURL(songs[idx].src);
          rebuild(wasCur ? null : cur());
          if (wasCur) { audio.pause(); load(0); }
          render();
        }
        DB.remove(id).catch(function () {});
        return;
      }
      var li = e.target.closest("li[data-i]");
      if (!li) return;
      var k = order.indexOf(+li.getAttribute("data-i"));
      if (k > -1) { load(k); play(); }
    });

    // ---------- Громкость ----------
    var volBox = $(".sbar-vol"), volBtn = $(".volb"), volRange = $(".sbar-vol-range");
    var lastVol = audio.volume || 0.4;
    function renderVol() {
      var v = audio.volume;
      volRange.value = Math.round(v * 100);
      volRange.style.setProperty("--p", Math.round(v * 100) + "%");
      volBtn.innerHTML = v === 0 ? I.volOff : v < 0.5 ? I.volLo : I.volHi;
      volBtn.title = "Громкость: " + Math.round(v * 100) + "%";
    }
    function setVol(v) {
      audio.volume = Math.max(0, Math.min(1, v));
      if (audio.volume > 0) lastVol = audio.volume;
      ls("playerVolume", String(audio.volume));
      renderVol();
    }
    volRange.addEventListener("input", function () { setVol(volRange.value / 100); });
    volBtn.addEventListener("click", function () {
      // на телефоне кнопка открывает ползунок, на компьютере — выключает/включает звук
      if (window.matchMedia("(max-width: 640px)").matches) { volBox.classList.toggle("open"); return; }
      setVol(audio.volume > 0 ? 0 : lastVol);
    });
    document.addEventListener("pointerdown", function (e) {
      if (volBox.classList.contains("open") && !volBox.contains(e.target)) volBox.classList.remove("open");
    });
    renderVol();

    // кнопки перемешать/повтор в шапке плейлиста (на телефоне их нет в панели)
    bar.querySelectorAll("[data-proxy]").forEach(function (b) {
      b.addEventListener("click", function () { $(b.getAttribute("data-proxy")).click(); });
    });

    // ---------- Добавить свою песню ----------
    $(".sbar-add").addEventListener("click", function () { file.click(); });
    file.addEventListener("change", function () {
      var files = Array.prototype.slice.call(file.files || []);
      file.value = "";
      var first = null;
      files.forEach(function (f) {
        if (!/^audio\//.test(f.type) && !/\.(mp3|m4a|aac|wav|ogg|flac)$/i.test(f.name)) {
          note("«" + f.name + "» — это не песня (подходят mp3, m4a, ogg, flac, wav)", "err");
          return;
        }
        if (cloud && f.size > MAX_MB * 1024 * 1024) {
          note("«" + f.name + "» больше " + MAX_MB + " МБ — выбери песню поменьше", "err");
          return;
        }
        var nm = parseName(f.name);
        var s;
        if (cloud) {
          // сразу играет у тебя, а в фоне уходит всем
          s = { src: URL.createObjectURL(f), title: nm.title, artist: nm.artist, pending: true };
          songs.push(s);
          sendSong(f, s);
        } else {
          s = { src: URL.createObjectURL(f), title: nm.title, artist: nm.artist || "добавлено тобой", own: -1 };
          songs.push(s);
          DB.add({ page: key, name: nm.title, blob: f }).then(function (id) { s.own = id; renderList(); }).catch(function () {});
        }
        var idx = songs.length - 1;
        if (first == null) first = idx;
      });
      if (first == null) return;
      // новые песни — сразу после текущей, первая из них играет
      var a = alive(), now = cur();
      order = order.filter(function (i) { return a.indexOf(i) > -1; });
      var added = a.filter(function (i) { return order.indexOf(i) === -1; });
      order.splice(now > -1 ? pos + 1 : 0, 0, ...added);
      load(order.indexOf(first));
      play();
    });

    // ---------- Песни для всех (через посредника) ----------
    var noteEl = $(".sbar-note"), noteTimer = 0;
    var NOTE = cloud
      ? "Добавленные песни услышат все — у друзей они появятся примерно через минуту."
      : "Добавленные песни хранятся только в твоём браузере.";
    function note(text, kind) {
      noteEl.textContent = text || NOTE;
      noteEl.className = "sbar-note" + (kind ? " " + kind : "");
      clearTimeout(noteTimer);
      if (text && kind !== "busy") noteTimer = setTimeout(function () { note(); }, 7000);
    }
    note();

    // «Исполнитель - Название.mp3» → { artist, title }
    function parseName(fname) {
      var base = fname.replace(/\.[^.]+$/, "").replace(/_+/g, " ").replace(/\s+/g, " ").trim();
      var m = base.split(/\s+[-–—]\s+/);
      if (m.length >= 2) return { artist: m[0].trim(), title: m.slice(1).join(" - ").trim() };
      return { title: base, artist: "" };
    }

    function api(path, body) {
      return fetch(SONGS_API.replace(/\/$/, "") + path, { method: "POST", body: body })
        .then(function (r) {
          return r.json().catch(function () { return {}; }).then(function (j) {
            if (!r.ok || !j.ok) throw new Error(j.error || "Не получилось, попробуй ещё раз");
            return j;
          });
        }, function () { throw new Error("Нет связи, попробуй ещё раз"); });
    }

    // отправить песню всем; s — строчка в плейлисте
    function sendSong(blob, s, fname) {
      var fd = new FormData();
      fd.append("slug", key);
      fd.append("title", s.title);
      fd.append("artist", s.artist || "");
      fd.append("file", blob, fname || blob.name || "song");
      note("Загружаю «" + s.title + "»…", "busy");
      renderList();
      return api("/upload", fd).then(function (j) {
        s.pending = false;
        s.up = j.file;
        upKeys[key + "/" + j.file] = j.deleteKey;
        ls("songKeys", JSON.stringify(upKeys));
        note("«" + s.title + "» добавлена — у друзей появится примерно через минуту ✨", "ok");
        renderList();
        return true;
      }, function (err) {
        s.pending = false;
        if (!s.own) {
          // не ушла — убираем из списка
          var i = songs.indexOf(s), wasCur = i === cur();
          broken[i] = true;
          rebuild(wasCur ? null : cur());
          if (wasCur) { audio.pause(); load(0); }
        }
        note("«" + s.title + "»: " + err.message, "err");
        render();
        return false;
      });
    }

    // песня, которая раньше хранилась только в браузере, — отправить всем
    function shareLocal(s) {
      var id = s.own;
      s.pending = true;
      DB.get(id).then(function (rec) {
        if (!rec) throw new Error("Файл не найден в браузере");
        return sendSong(rec.blob, s, rec.name).then(function (ok) {
          if (ok) { DB.remove(id).catch(function () {}); s.own = null; renderList(); }
        });
      }).catch(function (err) { s.pending = false; note(err.message, "err"); renderList(); });
    }

    // удалить у всех (только свою)
    function removeCloud(s) {
      if (!window.confirm("Удалить «" + s.title + "» у всех?")) return;
      note("Удаляю «" + s.title + "»…", "busy");
      api("/delete", JSON.stringify({ slug: key, file: s.up, key: myKey(s) })).then(function () {
        delete upKeys[key + "/" + s.up];
        ls("songKeys", JSON.stringify(upKeys));
        var i = songs.indexOf(s), wasCur = i === cur();
        broken[i] = true;
        rebuild(wasCur ? null : cur());
        if (wasCur) { audio.pause(); load(0); }
        note("«" + s.title + "» удалена — у друзей пропадёт примерно через минуту", "ok");
        render();
      }, function (err) { note(err.message, "err"); });
    }

    // Пробел — пауза/продолжить (если не печатаем текст)
    document.addEventListener("keydown", function (e) {
      if (e.code === "Space" && !/INPUT|TEXTAREA|BUTTON/.test(document.activeElement.tagName)) {
        e.preventDefault();
        if (audio.paused) play(); else audio.pause();
      }
    });

    // Для игр-подарков (games/): пианино и бит-машина просят песню помолчать
    window.siteMusic = {
      pause: function () { audio.pause(); },
      play: function () { if (audio.paused) play(); },
      get playing() { return !audio.paused; }
    };

    // ссылка с #playlist сразу открывает плейлист
    if (location.hash === "#playlist") { list.hidden = false; bPl.classList.add("on"); bar.classList.remove("collapsed"); }

    // ---------- Старт ----------
    rebuild(null);
    // не начинать с той же песни, что в прошлый раз
    var last = ls("plLast:" + key);
    if (shuffle && order.length > 1 && songs[order[0]].src === last) order.push(order.shift());
    if (!shuffle && order.length > 1) pos = rnd(order.length); // и по порядку — с разного места
    load(pos);
    play();

    // песни, которые друзья добавили через сайт, — в конец плейлиста
    if (cloud) {
      fetch(dir + "music/uploads.json?t=" + Date.now(), { cache: "no-store" })
        .then(function (r) { return r.ok ? r.json() : []; })
        .then(function (list) {
          if (!Array.isArray(list) || !list.length) return;
          var wasEmpty = cur() < 0, have = {};
          songs.forEach(function (x) { have[x.src] = 1; });
          list.forEach(function (e) {
            if (!e || !e.file || have[dir + e.file]) return;
            songs.push({ src: dir + e.file, title: e.title || "Без названия", artist: e.artist || "", up: e.file });
          });
          var now = cur();
          rebuild(now > -1 ? now : null);
          if (wasEmpty) { load(0); play(); } else render();
        })
        .catch(function () {});
    }

    // свои песни из браузера — в конец плейлиста
    DB.list(key).then(function (recs) {
      if (!recs.length) return;
      var wasEmpty = cur() < 0;
      recs.forEach(function (r) {
        songs.push({ src: URL.createObjectURL(r.blob), title: r.name, artist: "добавлено тобой", own: r.id });
      });
      var now = cur();
      rebuild(now > -1 ? now : null);
      if (wasEmpty) { load(0); play(); } else render();
    }).catch(function () {});
  };
})();
