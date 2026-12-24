// ============================================================
// Главная: ночная сцена с деревней, 3D-ёлка с шарами друзей,
// подарки, отсчёт и новогодняя музыка.
// Саму ёлку рисует js/tree3d.js, здесь — всё, что вокруг неё:
// подписи, нажатия, вращение, звуки. Друзья берутся из js/friends.js.
// ============================================================
(function () {
  "use strict";
  var F = window.FRIENDS;
  var calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var scene = document.getElementById("scene");
  var tree = document.getElementById("tree");
  var $ = function (sel) { return scene.querySelector(sel); };

  // ---------- Шрифты имён: качаем только нужные буквы, это в десятки раз меньше ----------
  (function () {
    var AXIS = {
      "Oswald": "wght@600", "Raleway": "wght@800", "Lora": "wght@700", "Exo 2": "wght@800", "JetBrains Mono": "wght@800",
      "Montserrat Alternates": "wght@800", "Playfair Display": "ital,wght@1,800", "Nunito": "wght@800", "Rubik": "wght@800",
      "IBM Plex Sans": "wght@700", "Unbounded": "wght@800"
    };
    var fams = [], text = "";
    F.forEach(function (f) {
      text += f.name;
      var q = f.font && f.font !== "Montserrat" && "family=" + f.font.replace(/ /g, "+") + (AXIS[f.font] ? ":" + AXIS[f.font] : "");
      if (q && fams.indexOf(q) < 0) fams.push(q);
    });
    text = text.split("").filter(function (c, i, a) { return a.indexOf(c) === i; }).join("");
    var l = document.createElement("link");
    l.rel = "stylesheet";
    l.href = "https://fonts.googleapis.com/css2?" + fams.join("&") + "&text=" + encodeURIComponent(text) + "&display=swap";
    document.head.appendChild(l);
  })();

  // ============================================================
  // Небо: звёзды, сани Деда Мороза, глубина при движении мышки и прокрутке
  // ============================================================
  var sky = $(".sky"), starCv = sky.querySelectorAll(".sky-stars");
  // первый холст — ровные звёзды, два других мерцают (меняется только их прозрачность). По одному за кадр
  function drawStars(n) {
    n = n || 0;
    var w = sky.clientWidth, h = Math.round(sky.clientHeight * 0.6), dpr = Math.min(window.devicePixelRatio || 1, 2);
    var c = starCv[n];
    c.width = w * dpr;
    c.height = h * dpr;
    var g = c.getContext("2d", { willReadFrequently: true }), cnt = Math.round(w * h / (n ? 26000 : 3600)); // рисует процессор, один раз
    g.scale(dpr, dpr);
    for (var i = 0; i < cnt; i++) {
      var x = Math.random() * w, y = Math.pow(Math.random(), 1.35) * h, r = n ? 0.9 + Math.random() * 1.1 : 0.35 + Math.random() * 0.8;
      var col = ["255,255,255", "205,222,255", "255,236,205"][Math.floor(Math.random() * 3)], a = (n ? 0.95 : 0.35 + Math.random() * 0.6) * (1 - y / h * 0.6);
      if (n) { // крупные — с сиянием и лучиками
        var q = g.createRadialGradient(x, y, 0, x, y, r * 6);
        q.addColorStop(0, "rgba(" + col + "," + a * 0.55 + ")"); q.addColorStop(1, "rgba(" + col + ",0)");
        g.fillStyle = q; g.fillRect(x - r * 6, y - r * 6, r * 12, r * 12);
        g.fillStyle = "rgba(" + col + "," + a * 0.5 + ")";
        g.fillRect(x - r * 5, y - 0.35, r * 10, 0.7); g.fillRect(x - 0.35, y - r * 5, 0.7, r * 10);
      }
      g.fillStyle = "rgba(" + col + "," + a + ")";
      g.beginPath(); g.arc(x, y, r, 0, 6.3); g.fill();
    }
    if (n < starCv.length - 1) requestAnimationFrame(function () { drawStars(n + 1); });
  }

  // сани: олени рисуются одной и той же фигурой
  (function () {
    var deer = function (x, y, nose) {
      return '<g transform="translate(' + x + " " + y + ')"><g fill="none" stroke="#7a4a2a" stroke-linecap="round" stroke-linejoin="round">' +
        '<path stroke-width="2.1" d="M12 23 L5 28 L1 26 M15 24 L10 32 L13 36 M26 22 L35 26 L40 24 M25 24 L31 32 L37 32"/>' +
        '<path stroke-width="5.4" d="M27 18 L34 8.5"/><path stroke-width="2.4" stroke="#f4e6d2" d="M9 17 l-3.6 -2.4"/>' +
        '<path stroke="#e8c795" stroke-width="1.3" d="M34 5 Q30.5 1 32.5 -4 M31.8 0 L28 -2.5 M35 5 Q35.5 0 39.5 -3 M36 1 L35.5 -4.5"/></g>' +
        '<ellipse fill="#8a5632" cx="19.5" cy="20" rx="11" ry="5.8" transform="rotate(-8 19 20)"/><ellipse fill="#8a5632" cx="37.6" cy="7.8" rx="5" ry="2.9" transform="rotate(16 37 8)"/>' +
        '<path d="M25 13.5 L31.5 18.5" stroke="#ff3b4e" stroke-width="2.2"/>' +
        (nose ? '<circle cx="42.4" cy="9.4" r="4.6" fill="#ff2a3c" opacity=".35"/><circle cx="42.4" cy="9.4" r="1.9" fill="#ff5a66"/>' : "") + "</g>";
    };
    $(".sky-sleigh").innerHTML = '<svg viewBox="0 -8 250 62" width="250" height="62">' +
      '<path d="M70 25 Q120 34 226 18" fill="none" stroke="#ffd76a" stroke-width="1.1" opacity=".9"/>' + deer(90, 9) + deer(138, 6) + deer(186, 3, true) +
      // мешок, Дед Мороз, сани
      '<path fill="#b98a4e" d="M7 25 Q-2 6 11 0 Q15 -5 19 0 Q32 6 25 26Z"/><path d="M9 1.5 Q15 4 21 1.5" stroke="#ffe29a" stroke-width="1.6" fill="none"/>' +
      '<path fill="#e0203f" d="M28 27 Q26 10 38 9 Q50 10 49 27Z"/><path d="M45 15 L57 20" stroke="#e0203f" stroke-width="5" stroke-linecap="round"/><circle cx="58.4" cy="20.6" r="2.6" fill="#fff"/>' +
      '<circle cx="39" cy="4.5" r="5" fill="#ffd9bd"/><path fill="#fff" d="M34 5.5 Q34 14 41 13.5 Q46 12 44 5 Q39 8 34 5.5Z"/><path fill="#e0203f" d="M33.5 2.6 Q36 -7 45 -5 L50 -1 Q44 -2 44.3 2.4Z"/><path d="M33.4 2.6 L44.6 2.4" stroke="#fff" stroke-width="2.4" stroke-linecap="round"/><circle cx="50.4" cy="-.6" r="1.9" fill="#fff"/>' +
      '<path fill="#c4122f" d="M1 20 Q4 38 18 38 L52 38 Q67 38 68 22 Q61 27 54 27 L24 27 Q12 27 9 15 Q1 13 1 20Z"/><path d="M3 21 Q6 35 18 35 L52 35 Q63 35 65.6 25.5" fill="none" stroke="#ffd76a" stroke-width="1.4"/>' +
      '<path d="M2 45 L58 45 Q70 45 70 34 M16 38 V45 M48 38 V45" fill="none" stroke="#ffd76a" stroke-width="2.2" stroke-linecap="round"/></svg>';
  })();

  // Слои пейзажа чуть смещаются вслед за мышкой и прокруткой: дальние меньше, ближние больше
  var layers = [[".sky-moon", 5, 0.20], [".sky-aurora", 8, 0.16], [".land-far", 9, 0.10], [".land-mid", 17, 0.045], [".land-near", 30, 0]].map(function (l) {
    return { el: $(l[0]), x: l[1], y: l[2], last: "" };
  });
  var look = { x: 0, cx: 0, raf: 0 }, finePointer = window.matchMedia("(hover: hover) and (pointer: fine)").matches && !calm;
  function parallax() {
    look.raf = 0;
    look.cx += (look.x - look.cx) * 0.07;
    var sy = window.pageYOffset;
    if (sy < scene.offsetHeight + 200) {
      layers.forEach(function (l) {
        var t = "translate3d(" + (-look.cx * l.x).toFixed(1) + "px," + (sy * l.y).toFixed(1) + "px,0)";
        if (t !== l.last) l.el.style.transform = l.last = t;
      });
    }
    if (Math.abs(look.x - look.cx) > 0.004) nudge();
  }
  function nudge() { if (!look.raf) look.raf = requestAnimationFrame(parallax); }
  if (finePointer) window.addEventListener("scroll", nudge, { passive: true });

  // ============================================================
  // Ёлка
  // ============================================================
  var secretAt = F.length; // секретный шар с Чихнятой спрятан между шарами друзей
  function ball(f, i) {
    var secret = i === secretAt;
    var style = "--c-bg:" + f.colors[0] + ";--c-accent:" + f.colors[1] + ";--c-font:'" + (f.font || "Montserrat") + "'";
    var img = secret ? "assets/chihnyata-icon.png" : "friends/" + f.slug + "/art.svg";
    return (secret ? '<button type="button" class="ball secret back" aria-label="Секретный шар"' : '<a class="ball" href="' + f.slug + '.html" draggable="false"') +
      ' data-i="' + i + '" style="' + style + '"><span class="ball-hit" data-img="' + img + '"></span>' +
      '<span class="ball-name"><b>' + f.name + "</b><small>" + f.vibe + "</small></span>" + (secret ? "</button>" : "</a>");
  }
  tree.innerHTML =
    '<div class="tree-stage"><canvas class="tree-cv" role="img" aria-label="Новогодняя ёлка с шарами друзей"></canvas>' +
      '<button type="button" class="star-hit" title="Создатель сайта"><b>Мирали</b></button>' +
      F.map(ball).join("") + ball({ name: "Чихнята", vibe: "ты нашёл секрет!", colors: ["#1a1f4d", "#ffd166"] }, secretAt) +
      '<div class="gifts"></div>' +
      '<button type="button" class="tree-turn l" data-turn="-1" aria-label="Повернуть ёлку влево"><svg viewBox="0 0 24 24"><path d="M15 4.5L7.5 12l7.5 7.5"/></svg></button>' +
      '<button type="button" class="tree-turn r" data-turn="1" aria-label="Повернуть ёлку вправо"><svg viewBox="0 0 24 24"><path d="M9 4.5l7.5 7.5L9 19.5"/></svg></button>' +
      '<div class="tree-tip">' + (finePointer ? "Крути ёлку и выбирай шар 🎁 А из снега внизу слепи снеговика ⛄" : "Крути ёлку пальцем и выбирай шар 🎁") + "</div>" +
    "</div>" +
    '<div class="tree-bar"><button type="button" data-do="mode" aria-label="Переключить огоньки"><i>💡</i><span>Огоньки</span></button>' +
      '<button type="button" data-do="shake" aria-label="Потрясти ёлку"><i>🔔</i><span>Потрясти</span></button></div>' +
    '<div class="tree-note" aria-live="polite"></div>';

  var stage = tree.querySelector(".tree-stage"), cv = tree.querySelector(".tree-cv");
  var starEl = tree.querySelector(".star-hit"), giftBox = tree.querySelector(".gifts"), noteEl = tree.querySelector(".tree-note");
  var balls = [].map.call(tree.querySelectorAll(".ball"), function (el) {
    return { el: el, hit: el.querySelector(".ball-hit"), name: el.querySelector(".ball-name"), x: -1e4, y: 0, r: 0, back: null, z: null, crisp: false };
  });
  var gifts = [], star = { x: -1e4, y: 0, r: 0 };

  // Подписи, подарки и звезда следуют за ёлкой. Трогаем только то, что сдвинулось.
  // Когда ёлка стоит, подписи ставим ровно по точкам экрана: буквы чёткие и не дрожат
  var arm = 0;
  function follow(spots, api) {
    var steady = api.steady(), px = window.devicePixelRatio || 1, i, e, s, back;
    for (i = 0; i < balls.length; i++) {
      e = balls[i]; s = spots[i];
      if (!s) continue;
      if (Math.abs(s[0] - e.x) + Math.abs(s[1] - e.y) > (steady && e.crisp ? 1.6 : 0.12) || steady !== e.crisp) {
        e.x = s[0]; e.y = s[1]; e.crisp = steady;
        e.el.style.transform = steady ? "translate3d(" + Math.round(e.x * px) / px + "px," + Math.round(e.y * px) / px + "px,0)"
          : "translate3d(" + e.x.toFixed(1) + "px," + e.y.toFixed(1) + "px,0)";
      }
      if (Math.abs(s[2] - e.r) > 0.6) {
        e.r = s[2];
        // нажимать можно чуть шире самого шара — легче попасть
        e.hit.style.transform = "scale(" + ((api.live ? e.r * 1.14 + 5 : e.r) / 50).toFixed(3) + ")";
        e.name.style.transform = "translate(-50%," + Math.round(e.r * 0.84) + "px)";
      }
      // шар ушёл за ёлку — подпись прячется, нажать нельзя
      var z = Math.round(s[3] * 6);
      back = s[4] < (e.back ? -0.10 : -0.20);
      if (z !== e.z) { e.z = z; e.el.style.zIndex = 20 + z; }
      if (back !== e.back) { e.back = back; e.el.classList.toggle("back", back); }
    }
    s = api.unit();
    if (Math.abs(s - arm) > 0.5) { arm = s; stage.style.setProperty("--unit", s.toFixed(1) + "px"); } // стрелки — рядом с ёлкой
    if (!gifts.length && api.gifts) {
      giftBox.innerHTML = api.gifts.map(function () { return '<button type="button" class="gift" aria-label="Открыть подарок"></button>'; }).join("");
      gifts = [].map.call(giftBox.children, function (el) { return { el: el, x: -1e4, y: 0, back: null }; });
    }
    for (i = 0; i < gifts.length; i++) {
      e = gifts[i]; s = api.giftSpot(i);
      if (Math.abs(s[0] - e.x) + Math.abs(s[1] - e.y) > 0.5) {
        e.x = s[0]; e.y = s[1]; e.r = s[2];
        e.el.style.transform = "translate(" + e.x.toFixed(1) + "px," + e.y.toFixed(1) + "px) scale(" + (e.r / 50).toFixed(3) + ")";
      }
      back = s[3] < 0.1;
      if (back !== e.back) { e.back = back; e.el.classList.toggle("back", back); }
    }
    s = api.starSpot();
    if (Math.abs(s[0] - star.x) + Math.abs(s[1] - star.y) > 0.3) {
      star.x = s[0]; star.y = s[1]; star.r = s[2];
      starEl.style.transform = "translate3d(" + s[0].toFixed(1) + "px," + s[1].toFixed(1) + "px,0)";
      starEl.style.setProperty("--r", s[2].toFixed(0) + "px");
    }
  }

  // Без 3D (старый телефон, отключённая видеокарта) — картинка ёлки, а шары — обычными элементами
  function still() {
    tree.classList.add("still");
    tree.classList.remove("ready");
    if (!stage.querySelector(".tree-img")) {
      stage.insertAdjacentHTML("afterbegin", '<img class="tree-img" src="assets/scene/tree.webp" alt="">');
      balls.forEach(function (b) { b.hit.innerHTML = '<img src="' + b.hit.getAttribute("data-img") + '" alt="">'; });
    }
  }
  function ready() {
    tree.classList.remove("still");
    tree.classList.add("ready");
  }

  requestAnimationFrame(function () { drawStars(); });
  var t3 = window.Tree3D && window.Tree3D({
    canvas: cv,
    friends: F.map(function (f) { return { name: f.name, colors: f.colors, art: "friends/" + f.slug + "/art.svg" }; }),
    secret: "assets/chihnyata-icon.png",
    calm: calm,
    bottom: -0.40,
    force: /[?&]3d\b/.test(location.search), // ?3d — включить даже на слабой видеокарте
    onFrame: follow, onReady: ready, onLost: still
  });
  if (!t3) tree.classList.add("plain");  // скрипт ёлки не загрузился — просто ряды шаров
  if (!t3 || !t3.live) still();

  var skyTimer;
  window.addEventListener("resize", function () {
    clearTimeout(skyTimer);
    skyTimer = setTimeout(function () { if (Math.abs(sky.clientWidth - drawnW) > 40) { drawnW = sky.clientWidth; drawStars(); } }, 250);
  });
  var drawnW = sky.clientWidth;

  // ---------- Короткая подпись под ёлкой ----------
  var noteTimer;
  function note(text, ms) {
    noteEl.textContent = text;
    noteEl.classList.add("on");
    clearTimeout(noteTimer);
    noteTimer = setTimeout(function () { noteEl.classList.remove("on"); }, ms || 1800);
  }
  function touched() { tree.classList.add("touched"); } // подсказка больше не нужна

  // ---------- Шар друга: наводишь — подсвечивается, нажимаешь — камера влетает в него ----------
  var veil = null, prefetched = {};
  balls.forEach(function (b, i) {
    function on() {
      if (t3) t3.hover(i, true);
      var href = b.el.getAttribute("href");
      if (href && !prefetched[href]) { // страница друга начинает грузиться заранее
        prefetched[href] = 1;
        var l = document.createElement("link");
        l.rel = "prefetch"; l.href = href;
        document.head.appendChild(l);
      }
    }
    function off() { if (t3) t3.hover(i, false); }
    b.el.addEventListener("pointerenter", function (e) { if (e.pointerType !== "touch") on(); });
    b.el.addEventListener("pointerleave", off);
    // выбрали клавишей Tab — ёлка сама поворачивает шар к зрителю
    b.el.addEventListener("focus", function () { on(); if (t3 && b.el.matches(":focus-visible")) t3.face(i); });
    b.el.addEventListener("blur", off);
    b.el.addEventListener("click", function (e) {
      if (i === secretAt) return secret(e);
      if (e.ctrlKey || e.metaKey || e.shiftKey || e.button) return; // в новой вкладке — как обычно
      if (!t3 || !t3.live || calm) return;
      e.preventDefault();
      t3.zoom(i);
      chime([1046, 1318, 1568], 0.07);
      tree.classList.add("leaving");
      if (!veil) { veil = document.createElement("div"); veil.className = "veil"; document.body.appendChild(veil); }
      veil.style.background = "radial-gradient(circle at 50% 45%," + F[i].colors[1] + "55," + F[i].colors[0] + " 70%)," + F[i].colors[0];
      void veil.offsetWidth;
      veil.classList.add("on");
      setTimeout(function () { location.href = b.el.href; }, 520);
    });
  });
  // вернулись кнопкой «Назад» — ёлка снова на месте
  window.addEventListener("pageshow", function (e) {
    if (!e.persisted) return;
    if (veil) veil.classList.remove("on");
    tree.classList.remove("leaving");
    if (t3) t3.unzoom();
  });

  function secret(e) {
    var r = balls[secretAt].hit.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2;
    note("🎉 Ты нашёл секретный шар Чихняты!", 4200);
    chime([784, 988, 1175, 1568, 1976], 0.09);
    if (window.fxConfetti) window.fxConfetti(x, y, 90, ["🎉", "⭐", "🎄", "❄️", "🎁", "💛"]);
    if (window.fxBurst) { window.fxBurst(x, y, 1.6, "heart"); setTimeout(function () { window.fxBurst(x - 120, y - 80, 1.2, "ring"); }, 260); setTimeout(function () { window.fxBurst(x + 120, y - 60, 1.2); }, 480); }
    party(3600);
  }
  // огоньки устраивают праздник на несколько секунд, потом возвращается прежний режим
  var mode = 0, partyT;
  function party(ms) {
    if (!t3) return;
    t3.mode(2);
    clearTimeout(partyT);
    partyT = setTimeout(function () { t3.mode(mode); }, ms);
  }

  // ---------- Звезда, подарки, кнопки ----------
  starEl.addEventListener("click", function () {
    var r = stage.getBoundingClientRect(), x = r.left + star.x, y = r.top + star.y;
    if (window.fxBurst) { window.fxBurst(x, y, 1.4, "willow"); setTimeout(function () { window.fxBurst(x, y, 1.2, "ring"); }, 220); }
    chime([1318, 1568, 2093, 2637], 0.08);
    party(2400);
  });

  var SURPRISES = ["🎁", "🍬", "⭐", "🎄", "❄️", "🍭", "🧸", "🎉", "🍪", "💚", "🍊", "🧦"];
  giftBox.addEventListener("click", function (e) {
    var g = e.target.closest(".gift");
    if (!g) return;
    var i = [].indexOf.call(giftBox.children, g), r = g.getBoundingClientRect(), list = [];
    if (t3 && t3.openGift) t3.openGift(i);
    while (list.length < 7) list.push(SURPRISES[Math.floor(Math.random() * SURPRISES.length)]);
    if (window.fxConfetti) window.fxConfetti(r.left + r.width / 2, r.top + r.height * 0.2, 46, list);
    chime([880, 1109, 1318, 1760], 0.06);
    touched();
  });

  var MODES = ["Огоньки мягко мерцают", "Огоньки бегут по ёлке", "Дискотека!", "Огоньки горят ровно"];
  tree.querySelector(".tree-bar").addEventListener("click", function (e) {
    var b = e.target.closest("button");
    if (!b || !t3) return;
    if (b.getAttribute("data-do") === "mode") {
      clearTimeout(partyT);
      mode = (mode + 1) % MODES.length;
      t3.mode(mode);
      note(MODES[mode]);
      chime([1568, 2093], 0.05);
    } else shakeTree();
    touched();
  });
  function shakeTree() {
    t3.shake();
    jingle();
    note("С веток осыпался снег ❄️");
  }
  // телефон потрясли рукой — ёлка тоже трясётся
  if (window.onPhoneShake) window.onPhoneShake(function () { if (t3 && t3.live) shakeTree(); });

  // снег на буквах заголовка (js/winter.js)
  if (window.snowCaps) window.snowCaps(document.querySelector(".home-hero h1"));

  // ---------- Вращение, ветки под курсором, нажатие на ветку ----------
  var press = null, dragged = false, lastX = 0, lastY = 0, lastT = 0, restT;
  function inCanvas(e) { var r = cv.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; }

  // Курсор у ёлки — она замирает. Лежит без движения и не на шаре — ёлка потихоньку крутится дальше
  function attend() {
    if (!t3) return;
    t3.hold(true);
    clearTimeout(restT);
    restT = setTimeout(function () { if (!press && !stage.querySelector(".ball:hover")) t3.hold(false); else attend(); }, 5000);
  }
  stage.addEventListener("pointerleave", function (e) {
    if (e.pointerType === "touch" || !t3) return;
    clearTimeout(restT);
    if (!press) t3.hold(false);
  });

  stage.addEventListener("dragstart", function (e) { e.preventDefault(); });
  stage.addEventListener("pointerdown", function (e) {
    dragged = false;
    if (e.button || !t3 || !t3.live || e.target.closest(".tree-turn")) return;
    press = { x: e.clientX, y: e.clientY, id: e.pointerId };
    lastX = e.clientX; lastT = e.timeStamp;
    attend();
  });
  stage.addEventListener("pointermove", function (e) {
    if (!t3 || !t3.live) return;
    var dt = Math.max(4, e.timeStamp - lastT), dx = e.clientX - lastX, dy = e.clientY - lastY;
    if (e.pointerType === "mouse") attend();
    if (press && press.id === e.pointerId) {
      var mx = e.clientX - press.x, my = e.clientY - press.y;
      if (!dragged && Math.abs(mx) > 9 && Math.abs(mx) > Math.abs(my)) {
        dragged = true;
        try { stage.setPointerCapture(e.pointerId); } catch (err) {}
        t3.dragStart();
        tree.classList.add("dragging");
        touched();
      }
      if (dragged) t3.drag(dx, dt / 1000);
    } else if (e.pointerType === "mouse" && !e.buttons && dt < 120 && !e.target.closest(".ball")) {
      // ведёшь курсором по веткам — они слегка отклоняются; шары друзей при этом стоят
      var p = inCanvas(e), d = Math.hypot(dx, dy);
      if (d > 1) t3.brush(p[0], p[1], dx / dt, dy / dt, Math.min(0.5, d / 110));
    }
    lastX = e.clientX; lastY = e.clientY; lastT = e.timeStamp;
  });
  function lift(e) {
    if (!press || press.id !== e.pointerId) return;
    press = null;
    if (e.pointerType === "touch") { clearTimeout(restT); t3.hold(false, 4); }
    if (dragged) {
      t3.dragEnd();
      tree.classList.remove("dragging");
      setTimeout(function () { dragged = false; }, 40);
    } else if (e.type === "pointerup" && !e.target.closest(".ball, .gift, .star-hit")) {
      var p = inCanvas(e);
      if (t3.tap(p[0], p[1])) { chime([[1175, 1318, 1568, 1760, 2093][Math.floor(Math.random() * 5)]], 0); touched(); }
      else if (window.fxBurst) window.fxBurst(e.clientX, e.clientY, 0.75); // мимо ёлки — салют
    }
  }
  // стрелки: следующая сторона ёлки
  stage.addEventListener("click", function (e) {
    var b = e.target.closest(".tree-turn");
    if (b && t3) { t3.turn(+b.getAttribute("data-turn")); touched(); }
  });
  stage.addEventListener("pointerup", lift);
  stage.addEventListener("pointercancel", lift);
  // после вращения не открываем страницу друга
  stage.addEventListener("click", function (e) { if (dragged) { e.preventDefault(); e.stopPropagation(); } }, true);

  if (finePointer) window.addEventListener("pointermove", function (e) {
    var x = e.clientX / window.innerWidth * 2 - 1, y = e.clientY / window.innerHeight * 2 - 1;
    look.x = x;
    nudge();
    if (t3) t3.pointer(x, -y);
  }, { passive: true });

  // ---------- Для снежков (js/snowballs.js): снег под ёлкой и сама ёлка ----------
  window.snowField = function () {
    var r = scene.getBoundingClientRect();
    if (r.bottom < 60) return null;
    var w = window.innerWidth, u = w < 1000 ? 0.62 : Math.max(0.56, Math.min(1.25, w / 1920, window.innerHeight / 1200)); // как --u в home.css
    return { top: r.bottom - 118 * u, bottom: r.bottom };
  };
  window.treeAt = function (x, y) {
    if (!t3 || !t3.live) return false;
    var r = cv.getBoundingClientRect();
    return x > r.left && x < r.right && y > r.top && y < r.bottom && !!t3.at(x - r.left, y - r.top);
  };
  window.treeHit = function (x, y, vx) {
    var r = cv.getBoundingClientRect(), cx = x - r.left, cy = y - r.top;
    t3.tap(cx, cy, vx || 1);
    balls.forEach(function (b, i) { if (Math.hypot(b.x - cx, b.y - cy) < b.r * 1.9) t3.knock(i, vx); });
    chime([1175, 1568], 0.05);
  };

  // ============================================================
  // Большой отсчёт: меняем только те цифры, которые изменились
  // ============================================================
  (function () {
    var cd = document.getElementById("countdown"), cells = null, done = false;
    var LABELS = [["день", "дня", "дней"], ["час", "часа", "часов"], ["мин", "мин", "мин"], ["сек", "сек", "сек"]];
    function put(el, v) { if (el.textContent !== v) el.textContent = v; }
    function update() {
      var t = window.timeLeft();
      if (t.done) {
        if (!done) { done = true; cd.innerHTML = '<div class="cd-done">🎉 С Новым годом, друзяшки! 🎉</div>'; }
        return;
      }
      if (!cells) {
        cd.innerHTML = LABELS.map(function () { return '<div class="cd-cell"><b></b><span></span></div>'; }).join("");
        cells = cd.children;
      }
      [t.days, t.hours, t.minutes, t.seconds].forEach(function (n, i) {
        put(cells[i].firstChild, i ? String(n).padStart(2, "0") : String(n));
        put(cells[i].lastChild, window.plural(n, LABELS[i][0], LABELS[i][1], LABELS[i][2]));
      });
    }
    update();
    setInterval(update, 1000);
  })();

  // ============================================================
  // Музыка и звон. Панели плеера нет — только громкость слева сверху
  // ============================================================
  var KEY = "homeVolume", vol = 0.4; // средняя громкость по умолчанию
  try { var v0 = parseFloat(localStorage.getItem(KEY)); if (v0 >= 0 && v0 <= 1) vol = v0; } catch (e) {}

  var audio = new Audio();
  audio.preload = "none"; // песня (4 МБ) качается, только когда ей пора играть
  audio.src = "assets/music/home.m4a"; // прежняя песня лежит рядом: new-year.mp3
  audio.loop = true;
  audio.volume = vol;

  // звон — в js/winter.js, громкость общая с песней
  function chime(notes, gap) { if (window.chime) window.chime(notes, gap, audio.volume); }
  function jingle() { if (window.jingle) window.jingle(audio.volume); }

  var ICON_ON = '<svg viewBox="0 0 24 24"><path d="M4 9v6h4l5 4V5L8 9z"/><path d="M16 8.5a5 5 0 0 1 0 7M18.5 6a8.5 8.5 0 0 1 0 12" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>';
  var ICON_LOW = '<svg viewBox="0 0 24 24"><path d="M4 9v6h4l5 4V5L8 9z"/><path d="M16 8.5a5 5 0 0 1 0 7" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>';
  var ICON_OFF = '<svg viewBox="0 0 24 24"><path d="M4 9v6h4l5 4V5L8 9z"/><path d="M16 9l5 6M21 9l-5 6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>';

  var box = document.createElement("div");
  box.className = "vol";
  box.innerHTML =
    '<button class="vol-btn" type="button" aria-label="Выключить звук"></button>' +
    '<input class="vol-range" type="range" min="0" max="100" step="1" aria-label="Громкость">';
  document.body.appendChild(box);
  var btn = box.querySelector(".vol-btn");
  var range = box.querySelector(".vol-range");
  var lastVol = vol || 0.4;

  function render() {
    var v = audio.volume;
    range.value = Math.round(v * 100);
    range.style.setProperty("--p", Math.round(v * 100) + "%");
    btn.innerHTML = v === 0 ? ICON_OFF : v < 0.5 ? ICON_LOW : ICON_ON;
    btn.setAttribute("aria-label", v === 0 ? "Включить звук" : "Выключить звук");
  }
  function save() { try { localStorage.setItem(KEY, String(audio.volume)); } catch (e) {} }

  range.addEventListener("input", function () {
    var v = range.value / 100;
    audio.volume = v;
    if (v > 0) lastVol = v;
    if (v > 0 && audio.paused) play();
    render(); save();
  });
  btn.addEventListener("click", function () {
    if (audio.volume === 0) {
      audio.volume = lastVol || 0.4;
      if (audio.paused) play();
    } else {
      lastVol = audio.volume;
      audio.volume = 0;
    }
    render(); save();
  });

  // Автозапуск; если браузер не разрешил звук — включаем от первого касания страницы
  function play() {
    var pr = audio.play();
    if (pr && pr.catch) pr.catch(function () {
      var once = function (e) {
        if (e.target.closest && e.target.closest(".vol")) return;
        document.removeEventListener("pointerdown", once, true);
        document.removeEventListener("keydown", once, true);
        if (audio.paused && audio.volume > 0) audio.play().catch(function () {});
      };
      document.addEventListener("pointerdown", once, true);
      document.addEventListener("keydown", once, true);
    });
  }
  render();
  // сначала страница, потом музыка
  if (vol > 0) { if (document.readyState === "complete") play(); else window.addEventListener("load", function () { play(); }); }
})();
