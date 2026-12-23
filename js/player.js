// ============================================================
// Плеер-панель внизу экрана (как mp3-плеер):
//  - песни играют сразу при заходе, каждый раз в случайном порядке;
//  - кнопки: перемешать, назад, пауза, вперёд, повтор (всё / одна / выкл);
//  - плейлист: список песен, можно выбрать любую;
//  - «+ Добавить песню» — свой файл с компьютера или телефона. Он хранится
//    только в этом браузере (IndexedDB), на сайт не загружается;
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
    plus: '<svg viewBox="0 0 24 24"><path d="M12 5v14M5 12h14" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/></svg>',
    volHi: '<svg viewBox="0 0 24 24"><path d="M4 9v6h4l5 4V5L8 9z"/><path d="M16 8.5a5 5 0 0 1 0 7M18.5 6a8.5 8.5 0 0 1 0 12" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>',
    volLo: '<svg viewBox="0 0 24 24"><path d="M4 9v6h4l5 4V5L8 9z"/><path d="M16 8.5a5 5 0 0 1 0 7" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>',
    volOff: '<svg viewBox="0 0 24 24"><path d="M4 9v6h4l5 4V5L8 9z"/><path d="M16 9l5 6M21 9l-5 6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>',
    x: '<svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6 6 18" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/></svg>'
  };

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
        '<p class="sbar-note">Добавленные песни хранятся только в твоём браузере.</p>' +
      "</div>" +
      '<input class="sbar-file" type="file" accept="audio/*" multiple hidden>' +
      '<div class="sbar-inner">' +
        '<div class="sbar-left">' +
          '<img class="sbar-cover" src="' + opts.cover + '" alt="">' +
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

    function renderList() {
      var a = alive();
      count.textContent = a.length ? a.length + " " + (window.plural ? window.plural(a.length, "песня", "песни", "песен") : "песен") : "";
      // в списке — в порядке воспроизведения
      items.innerHTML = order.map(function (i, k) {
        var s = songs[i];
        return '<li class="' + (k === pos ? "now" : "") + '" data-i="' + i + '">' +
          '<span class="n">' + (k === pos && !audio.paused ? '<span class="eq"><i></i><i></i><i></i></span>' : k + 1) + "</span>" +
          '<span class="t"><b>' + esc(s.title) + "</b><small>" + esc(s.artist || "") + (s.own ? " · твоя" : "") + "</small></span>" +
          (s.own ? '<button class="del" type="button" aria-label="Убрать" data-own="' + s.own + '">' + I.x + "</button>" : "") +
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
        if (!/^audio\//.test(f.type) && !/\.(mp3|m4a|aac|wav|ogg|flac)$/i.test(f.name)) return;
        var title = f.name.replace(/\.[^.]+$/, "").replace(/[_]+/g, " ");
        var s = { src: URL.createObjectURL(f), title: title, artist: "добавлено тобой", own: -1 };
        songs.push(s);
        var idx = songs.length - 1;
        if (first == null) first = idx;
        DB.add({ page: key, name: title, blob: f }).then(function (id) { s.own = id; renderList(); }).catch(function () {});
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

    // Пробел — пауза/продолжить (если не печатаем текст)
    document.addEventListener("keydown", function (e) {
      if (e.code === "Space" && !/INPUT|TEXTAREA|BUTTON/.test(document.activeElement.tagName)) {
        e.preventDefault();
        if (audio.paused) play(); else audio.pause();
      }
    });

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
