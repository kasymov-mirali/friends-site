// ============================================================
// Зимние украшения, всё рисуется кодом:
//   snowCaps(el)          — снежные шапки на буквах заголовка
//   frost()               — иней, который нарастает в углах экрана
//   snowGlobe(el, friend) — стеклянный шар со снегом вокруг картинки друга
//   chime(), jingle()     — звон колокольчиков
//   onPhoneShake(fn)      — телефон потрясли рукой
// ============================================================
(function () {
  var calm = !!(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  var TAU = Math.PI * 2;

  function mix(a, b, t) { return a + (b - a) * t; }
  function clamp(x, a, b) { return x < a ? a : x > b ? b : x; }
  function rng(s) { return function () { s = (s * 16807) % 2147483647; return s / 2147483647; }; }
  function hex(h) { return [1, 3, 5].map(function (i) { return parseInt(h.slice(i, i + 2), 16); }); }
  // смешать два цвета; a — прозрачность
  function blend(c1, c2, t, a) {
    var p = hex(c1), q = hex(c2);
    return "rgba(" + p.map(function (v, i) { return Math.round(mix(v, q[i], t)); }).join() + "," + (a == null ? 1 : a) + ")";
  }
  // read — холст, с которого потом читаем точки: такой браузер держит в памяти, а не в видеокарте.
  // Иначе чтение заставляет страницу ждать видеокарту — иногда больше секунды
  function canvas(cls, w, h, dpr, read) {
    var c = document.createElement("canvas");
    c.className = cls;
    c.setAttribute("aria-hidden", "true");
    c.width = Math.max(1, Math.round(w * dpr));
    c.height = Math.max(1, Math.round(h * dpr));
    var g = c.getContext("2d", read ? { willReadFrequently: true } : undefined);
    g.scale(dpr, dpr);
    return { el: c, g: g };
  }
  function fontsReady(fn) {
    if (!document.fonts || !document.fonts.ready) { fn(); return; }
    document.fonts.ready.then(fn);
    // шрифт мог догрузиться позже
    if (document.fonts.addEventListener) document.fonts.addEventListener("loadingdone", fn);
  }

  // ============================================================
  // Снег на буквах: находим верхний край каждой буквы и кладём на
  // пологие места сугробик. Снег понемногу нарастает.
  // ============================================================
  window.snowCaps = function (el) {
    var cv = null, heaps = [], size = "", timer = 0;

    // где на странице стоит каждая буква
    function letters() {
      var out = [], walk = document.createTreeWalker(el, NodeFilter.SHOW_TEXT), range = document.createRange(), box = el.getBoundingClientRect(), n;
      while ((n = walk.nextNode())) {
        var st = getComputedStyle(n.parentNode), fs = parseFloat(st.fontSize);
        for (var i = 0; i < n.data.length; i++) {
          if (/\s/.test(n.data[i])) continue;
          range.setStart(n, i);
          range.setEnd(n, i + 1);
          var b = range.getClientRects()[0];
          if (!b || !b.width) continue;
          out.push({
            c: st.textTransform === "uppercase" ? n.data[i].toUpperCase() : n.data[i],
            x: b.left - box.left, y: b.top - box.top, w: b.width, h: b.height, s: fs,
            f: st.fontStyle + " " + st.fontWeight + " " + fs + "px " + st.fontFamily
          });
        }
      }
      return out;
    }

    // сугробики на одной строке букв
    function scan(line) {
      var K = 2, s = Math.max.apply(null, line.map(function (l) { return l.s; }));
      var x0 = Math.min.apply(null, line.map(function (l) { return l.x; })) - s * 0.15, y0 = Math.min.apply(null, line.map(function (l) { return l.y; })) - 2;
      var x1 = Math.max.apply(null, line.map(function (l) { return l.x + l.w; })) + s * 0.2, y1 = Math.max.apply(null, line.map(function (l) { return l.y + l.h; }));
      var c = canvas("", x1 - x0, y1 - y0, K, true), W = c.el.width, H = c.el.height;
      c.g.textBaseline = "alphabetic";
      line.forEach(function (l) {
        c.g.font = l.f;
        var asc = c.g.measureText("М").fontBoundingBoxAscent;
        c.g.fillText(l.c, l.x - x0, l.y - y0 + (asc || l.h * 0.78));
      });
      var a = c.g.getImageData(0, 0, W, H).data, top = new Float32Array(W), x, y;
      for (x = 0; x < W; x++) {
        top[x] = -1;
        for (y = 0; y < H; y++) if (a[(y * W + x) * 4 + 3] > 110) { top[x] = y; break; }
      }
      // пологость: круто — снег не держится
      var hold = new Float32Array(W), soft = new Float32Array(W), d = 3;
      for (x = d; x < W - d; x++) if (top[x] >= 0 && top[x - d] >= 0 && top[x + d] >= 0) hold[x] = clamp(1.5 - Math.abs(top[x + d] - top[x - d]) / (2 * d) * 1.05, 0, 1);
      for (x = 0; x < W; x++) if (top[x] >= 0 && !hold[x] && (top[x - d] < 0 || top[x + d] < 0 || x < d)) hold[x] = 0.6;
      var R = Math.round(s * 0.05);
      for (x = R; x < W - R; x++) { var q = 0; for (var i = -R; i <= R; i++) q += hold[x + i]; soft[x] = q / (2 * R + 1); }
      // режем на куски там, где край прыгает
      var out = [], from = -1;
      for (x = 1; x <= W; x++) {
        var ok = x < W && top[x] >= 0 && soft[x] > 0.12, jump = ok && from >= 0 && Math.abs(top[x] - top[x - 1]) > 5;
        if (ok && from < 0) from = x;
        if (from >= 0 && (!ok || jump)) {
          if ((x - from) / K > s * 0.07) {
            var pts = [];
            for (var k = from; k < x; k += 2) {
              var sum = 0, cnt = 0;
              for (var j = -4; j <= 4; j++) if (k + j >= from && k + j < x) { sum += top[k + j]; cnt++; }
              pts.push([k / K + x0, sum / cnt / K + y0, soft[k]]);
            }
            out.push({ p: pts, s: s });
          }
          from = jump ? x : -1;
        }
      }
      return out;
    }

    function wave(x, k) { return 0.5 + 0.28 * Math.sin(x / (9 * k) + 1.3) + 0.22 * Math.sin(x / (3.7 * k) + 4.1); }

    function paint(grow) {
      var g = cv.g, pad = cv.pad;
      g.clearRect(-pad, -pad, cv.w, cv.h);
      heaps.forEach(function (h) {
        var p = h.p, n = p.length, L = p[n - 1][0] - p[0][0], T = Math.min(h.s * 0.105, L * 0.42) * grow, k = h.s / 90, over = Math.min(h.s * 0.028, L * 0.12);
        var up = [], down = [], minY = 1e9, maxY = -1e9;
        for (var i = 0; i < n; i++) {
          var u = i / (n - 1) * 2 - 1, env = Math.sqrt(1 - Math.pow(Math.abs(u), 3.4)), x = p[i][0] + u * over;
          var t = T * env * p[i][2] * (0.62 + 0.5 * wave(x, k)), droop = T * env * (0.10 + 0.42 * wave(x * 1.7 + 40, k)) * p[i][2] + Math.abs(u) * over * 0.4;
          up.push([x, p[i][1] - t]);
          down.push([x, p[i][1] + droop]);
          minY = Math.min(minY, p[i][1] - t); maxY = Math.max(maxY, p[i][1] + droop);
        }
        g.beginPath();
        g.moveTo(down[0][0], down[0][1]);
        up.forEach(function (q) { g.lineTo(q[0], q[1]); });
        for (i = n - 1; i >= 0; i--) g.lineTo(down[i][0], down[i][1]);
        g.closePath();
        g.save();
        g.shadowColor = "rgba(12,22,70,.45)"; g.shadowBlur = 5 * k * cv.dpr; g.shadowOffsetY = 2.4 * k * cv.dpr;
        var gr = g.createLinearGradient(0, minY, 0, maxY);
        gr.addColorStop(0, "#ffffff"); gr.addColorStop(0.55, "#f3f7ff"); gr.addColorStop(1, "#c3d3f6");
        g.fillStyle = gr;
        g.fill();
        g.restore();
        // тонкая тень по нижнему краю — снег выглядит толстым
        g.beginPath();
        down.forEach(function (q, j) { if (j) g.lineTo(q[0], q[1] - 0.6 * k); else g.moveTo(q[0], q[1] - 0.6 * k); });
        g.strokeStyle = "rgba(120,146,214,.55)"; g.lineWidth = 1.1 * k; g.lineJoin = "round";
        g.stroke();
      });
    }

    function build() {
      var key = el.offsetWidth + "x" + el.offsetHeight + getComputedStyle(el).fontSize + (document.fonts ? document.fonts.status + document.fonts.size : "");
      if (key === size || !el.offsetWidth) return;
      size = key;
      // поворот имени (Лена, Вадик) мешает замерам — на миг убираем
      var tr = el.style.transform, an = el.style.animation;
      el.style.transform = "none";
      var list = letters(), lines = [];
      el.style.transform = tr; el.style.animation = an;
      if (!list.length) return;
      list.forEach(function (l) {
        var base = l.y + l.h * 0.78, line = lines.filter(function (q) { return Math.abs(q.base - base) < l.h * 0.35; })[0];
        if (!line) lines.push(line = { base: base, list: [] });
        line.list.push(l);
      });
      heaps = [];
      try { lines.forEach(function (l) { heaps = heaps.concat(scan(l.list)); }); } catch (e) { return; }

      var pad = Math.round(list[0].s * 0.3), dpr = Math.min(window.devicePixelRatio || 1, 2), w = el.offsetWidth + pad * 2, h = el.offsetHeight + pad * 2;
      var fresh = canvas("snowcap", w, h, dpr, true);
      fresh.g.translate(pad, pad);
      fresh.pad = pad; fresh.w = w; fresh.h = h; fresh.dpr = dpr;
      fresh.el.style.cssText = "position:absolute;left:" + -pad + "px;top:" + -pad + "px;width:" + w + "px;height:" + h + "px;pointer-events:none;will-change:transform";
      var first = !cv;
      if (cv) cv.el.remove();
      cv = fresh;
      if (getComputedStyle(el).position === "static") el.style.position = "relative";
      el.appendChild(cv.el);
      clearInterval(timer);
      if (calm || !first) { paint(1); return; }
      // снег нарастает первые десять секунд
      var step = 0;
      paint(0.34);
      timer = setInterval(function () {
        if (document.hidden) return;
        step++;
        paint(0.34 + 0.66 * (1 - Math.pow(1 - step / 40, 2)));
        if (step >= 40) clearInterval(timer);
      }, 250);
    }

    el.offsetWidth;            // чтобы браузер начал грузить шрифт заголовка
    fontsReady(build);
    var rt;
    window.addEventListener("resize", function () { clearTimeout(rt); rt = setTimeout(build, 180); });
  };

  // ============================================================
  // Иней в углах экрана: нарастает от краёв, как на окне
  // ============================================================
  window.frost = function () {
    var S = Math.round(clamp(Math.min(window.innerWidth * 0.34, window.innerHeight * 0.52), 150, 430)), dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    var k = S / 620, wrap = document.createElement("div");
    wrap.className = "frost";
    wrap.setAttribute("aria-hidden", "true");
    document.body.insertBefore(wrap, document.body.firstChild);

    var jobs = [];
    function corner(name, n) {
      var c = canvas(name, S, S, dpr), g = c.g, r = rng(4242 + n * 977), list = [];
      c.el.style.width = c.el.style.height = S + "px";
      wrap.appendChild(c.el);
      g.lineCap = "round";
      var q = g.createRadialGradient(0, 0, 0, 0, 0, S);
      q.addColorStop(0, "rgba(220,238,255,.26)"); q.addColorStop(0.35, "rgba(210,232,255,.09)"); q.addColorStop(0.8, "rgba(205,228,255,0)");
      g.fillStyle = q;
      g.fillRect(0, 0, S, S);
      // перо: изогнутый стержень, от него перья поменьше, на них иголочки. t0 — когда вырастет
      function fern(x, y, a, len, curl, lvl, t0) {
        var st = lvl === 2 ? 15 : lvl === 1 ? 6.5 : 8, m = Math.max(4, Math.round(len / st));
        for (var i = 0; i < m; i++) {
          var t = i / m, nx = x + Math.cos(a) * len / m, ny = y + Math.sin(a) * len / m, f = Math.pow(clamp(1.02 - Math.hypot(nx, ny) / 620, 0, 1), 0.8);
          var al = f * [0.5, 0.75, 0.95][lvl] * mix(1, 0.45, t);
          t0 += len / m;
          if (al > 0.02) list.push([t0, x * k, y * k, nx * k, ny * k, [0.7, 1.15, 2.2][lvl] * mix(1, 0.3, t) * Math.max(k, 0.55), al]);
          x = nx; y = ny; a += curl / m;
          if (!lvl || i <= lvl - 1) continue;
          for (var s = -1; s < 2; s += 2) {
            if (r() < 0.1) continue;
            var L = lvl === 2 ? len * mix(0.36, 0.05, t) * (0.55 + r() * 0.75) : mix(13, 3, t) * (0.6 + r() * 0.7);
            if (L > (lvl === 2 ? 8 : 3)) fern(x, y, a + s * (lvl === 2 ? 0.86 + r() * 0.25 : 0.8), L, lvl === 2 ? s * -(0.3 + r() * 0.5) : 0, lvl - 1, t0);
          }
        }
      }
      [[0, 0, 0.80, 470, 0.5], [0, 30, 1.25, 430, 0.55], [30, 0, 0.30, 440, -0.5], [150, 0, 0.75, 300, 0.7], [0, 170, 0.95, 290, -0.6], [280, 0, 0.55, 240, 0.8], [0, 310, 1.15, 230, 0.6], [400, 0, 0.70, 150, -0.6], [0, 420, 0.85, 140, 0.5]].forEach(function (f) {
        fern(f[0], f[1], f[2] + (r() - 0.5) * 0.24, f[3] * (0.85 + r() * 0.3), f[4] * (0.6 + r() * 0.8), 2, r() * 60);
      });
      list.sort(function (a, b) { return a[0] - b[0]; });
      jobs.push({ g: g, list: list, i: 0 });
    }

    // рисуем понемногу за кадр, чтобы страница не дёргалась
    function draw(count) {
      var left = 0;
      jobs.forEach(function (j) {
        var end = Math.min(j.list.length, j.i + count), g = j.g;
        for (; j.i < end; j.i++) {
          var l = j.list[j.i];
          g.strokeStyle = "rgba(236,246,255," + l[6].toFixed(3) + ")";
          g.lineWidth = l[5];
          g.beginPath();
          g.moveTo(l[1], l[2]);
          g.lineTo(l[3], l[4]);
          g.stroke();
        }
        left += j.list.length - j.i;
      });
      return left;
    }
    var names = ["tl", "tr", "br", "bl"];
    if (calm) { names.forEach(corner); draw(1e9); return; }
    // углы готовим по одному за кадр, рисуем тоже понемногу
    (function grow() {
      var n = jobs.length, next = n < 4;
      if (next) corner(names[n], n);
      if (draw(22) || next) requestAnimationFrame(grow);
    })();
  };

  // ============================================================
  // Звон: удар по маленькому колокольчику — тон и два обертона
  // ============================================================
  var ac;
  window.chime = function (notes, gap, vol) {
    if (vol == null) { try { vol = parseFloat(localStorage.getItem("playerVolume")); } catch (e) {} if (!(vol >= 0)) vol = 0.4; }
    if (!vol) return;
    try {
      ac = ac || new (window.AudioContext || window.webkitAudioContext)();
      if (ac.state === "suspended") ac.resume();
      var t0 = ac.currentTime + 0.01;
      notes.forEach(function (f, i) {
        [[1, 1, 0.9], [2.76, 0.35, 0.45], [5.4, 0.16, 0.22]].forEach(function (h) {
          var o = ac.createOscillator(), g = ac.createGain(), t = t0 + i * gap;
          o.frequency.value = f * h[0];
          g.gain.setValueAtTime(0, t);
          g.gain.linearRampToValueAtTime(0.09 * h[1] * Math.min(1, vol * 1.6), t + 0.004);
          g.gain.exponentialRampToValueAtTime(0.0001, t + h[2]);
          o.connect(g); g.connect(ac.destination);
          o.start(t); o.stop(t + h[2] + 0.05);
        });
      });
    } catch (e) {}
  };
  // бубенцы: горсть случайных высоких нот
  window.jingle = function (vol) {
    var n = [];
    for (var i = 0; i < 9; i++) n.push(2300 + Math.random() * 1700);
    window.chime(n, 0.07, vol);
  };

  // Телефон потрясли: несколько резких рывков подряд.
  // На iPhone без отдельного разрешения датчик молчит — там шар и ёлку трясут касанием.
  // Проверять requestPermission нельзя: в новом Chrome он тоже есть, хотя датчик и так работает.
  window.onPhoneShake = function (fn) {
    if (!window.DeviceMotionEvent) return;
    var last = 0, sign = 0, n = 0, rest = 0;
    window.addEventListener("devicemotion", function (e) {
      var a = e.acceleration;
      if (!a || a.x == null) return;
      var v = Math.abs(a.x) > Math.abs(a.y) ? a.x : a.y;
      if (Math.abs(v) < 13) return;
      var now = Date.now(), s = v > 0 ? 1 : -1;
      if (now < rest) return; // только что тряслось — ждём
      if (now - last > 700) { n = 0; sign = 0; }
      if (s !== sign) { n++; sign = s; }
      last = now;
      if (n >= 4) { n = 0; rest = now + 1100; fn(); }
    });
  };

  // ============================================================
  // Снежный шар: картинка друга внутри стекла, вокруг ёлочки и снег.
  // Нажми (или потряси телефон) — снег взлетит и закружится.
  // ============================================================
  var R0 = 0.455, CX = 0.5, CY = 0.5, HK = 1.2; // радиус, центр и высота в долях ширины

  window.snowGlobe = function (el, f) {
    var c0 = f.colors[0], c1 = f.colors[1], c2 = f.colors[2], art = el.querySelector("img");
    var box = document.createElement("div"), W = 0, H = 0, back, hill, snow, glass;
    box.className = "gl-in";
    el.insertBefore(box, art);
    box.appendChild(art);
    art.classList.add("gl-art");
    var scene = new Image(); // домики, ёлки и снег внутри шара — одна картинка на всех
    scene.onload = function () { if (back) paintBack(back.D); };
    scene.src = "assets/scene/globe.webp";

    // ---------- Внутри: небо, огни, ёлочки, снег на земле ----------
    function paintBack(D) {
      var r = rng(f.slug.length * 131 + 7), g = back.g, q, i;
      g.clearRect(0, 0, D, D);
      q = g.createLinearGradient(0, 0, 0, D);
      q.addColorStop(0, blend(c0, "#050a24", 0.35)); q.addColorStop(0.55, blend(c0, c1, 0.34)); q.addColorStop(0.8, blend(c1, "#c9d6ff", 0.45));
      g.fillStyle = q; g.fillRect(0, 0, D, D);
      q = g.createRadialGradient(D / 2, D * 0.46, 0, D / 2, D * 0.46, D * 0.5);
      q.addColorStop(0, blend(c1, "#ffffff", 0.25, 0.55)); q.addColorStop(0.5, blend(c1, c1, 0, 0.22)); q.addColorStop(1, blend(c1, c1, 0, 0));
      g.fillStyle = q; g.fillRect(0, 0, D, D);
      // размытые огни гирлянд
      for (i = 0; i < 34; i++) {
        var x = r() * D, y = D * (0.08 + r() * 0.62), s = D * (0.012 + r() * 0.038), c = [c1, c2, "#ffd76a", "#ffffff", "#ff8fa3"][i % 5];
        q = g.createRadialGradient(x, y, 0, x, y, s);
        q.addColorStop(0, blend(c, "#ffffff", 0.35, 0.42)); q.addColorStop(0.75, blend(c, c, 0, 0.26)); q.addColorStop(1, blend(c, c, 0, 0));
        g.fillStyle = q; g.beginPath(); g.arc(x, y, s, 0, TAU); g.fill();
      }
      // пейзаж, слегка подкрашенный в цвет друга
      if (scene.naturalWidth) {
        var t = canvas("", D, D, back.dpr), h = D * scene.naturalHeight / scene.naturalWidth;
        t.g.drawImage(scene, 0, D * 0.97 - h, D, h);
        t.g.fillStyle = "#adbbf0"; t.g.fillRect(0, D * 0.969, D, D * 0.04);
        t.g.globalCompositeOperation = "source-atop";
        t.g.fillStyle = blend(c1, c1, 0, 0.12); t.g.fillRect(0, 0, D, D);
        g.drawImage(t.el, 0, 0, D, D);
      } else {
        g.fillStyle = "#dfe8ff"; g.beginPath(); g.ellipse(D / 2, D * 1.12, D * 0.8, D * 0.34, 0, 0, TAU); g.fill();
      }
      // тень под картинкой
      q = g.createRadialGradient(0, 0, 0, 0, 0, D * 0.36); q.addColorStop(0, "rgba(38,48,120,.55)"); q.addColorStop(0.6, "rgba(38,48,120,.26)"); q.addColorStop(1, "rgba(38,48,120,0)");
      g.save(); g.translate(D / 2, D * 0.838); g.scale(1, 0.13); g.fillStyle = q; g.beginPath(); g.arc(0, 0, D * 0.36, 0, TAU); g.fill(); g.restore();
    }
    // передний сугроб — картинка стоит чуть в снегу
    function paintHill(D) {
      var g = hill.g, q = g.createLinearGradient(0, D * 0.84, 0, D), r = rng(99);
      g.beginPath(); g.moveTo(0, D);
      for (var i = 0; i <= 30; i++) { var u = i / 15 - 1; g.lineTo(i / 30 * D, D * (0.878 - 0.075 * Math.pow(Math.abs(u), 1.8) + 0.008 * Math.sin(i * 0.9))); }
      g.lineTo(D, D); g.closePath();
      q.addColorStop(0, "#ffffff"); q.addColorStop(0.5, "#e6eeff"); q.addColorStop(1, blend("#a9bbee", c1, 0.25));
      g.save(); g.shadowColor = "rgba(20,34,90,.35)"; g.shadowBlur = D * 0.02; g.shadowOffsetY = -D * 0.006; g.fillStyle = q; g.fill(); g.restore();
      for (i = 0; i < 60; i++) { g.fillStyle = "rgba(255,255,255," + (0.4 + r() * 0.6).toFixed(2) + ")"; g.beginPath(); g.arc(r() * D, D * (0.89 + r() * 0.1), 0.6 + r() * 1.1, 0, TAU); g.fill(); }
    }

    // ---------- Снаружи: стекло, блики, подставка с именем ----------
    function paintGlass() {
      var g = glass.g, r = R0 * W, x = CX * W, y = CY * W, q;
      // свечение вокруг
      q = g.createRadialGradient(x, y, r * 0.98, x, y, W * 0.5);
      q.addColorStop(0, blend(c1, "#ffffff", 0.2, 0.42)); q.addColorStop(1, blend(c1, c1, 0, 0));
      g.fillStyle = q; g.beginPath(); g.arc(x, y, W * 0.5, 0, TAU); g.arc(x, y, r, 0, TAU, true); g.fill();

      g.save(); g.beginPath(); g.arc(x, y, r + 0.5, 0, TAU); g.clip();
      // толщина стекла по краю
      q = g.createRadialGradient(x, y, r * 0.72, x, y, r);
      q.addColorStop(0, "rgba(255,255,255,0)"); q.addColorStop(0.55, "rgba(235,243,255,.05)"); q.addColorStop(0.86, "rgba(225,236,255,.20)"); q.addColorStop(1, "rgba(255,255,255,.62)");
      g.fillStyle = q; g.fillRect(x - r, y - r, r * 2, r * 2);
      q = g.createRadialGradient(x - r * 0.10, y - r * 0.12, r * 0.80, x, y, r * 1.02);  // тень с тёмной стороны
      q.addColorStop(0, "rgba(6,10,40,0)"); q.addColorStop(1, "rgba(6,10,40,.40)");
      g.fillStyle = q; g.fillRect(x - r, y - r, r * 2, r * 2);
      // цветной отсвет гирлянды снизу справа и слева
      [[0.62, 0.62, c2, 0.5], [-0.72, 0.5, c1, 0.42]].forEach(function (s) {
        q = g.createRadialGradient(x + r * s[0], y + r * s[1], 0, x + r * s[0], y + r * s[1], r * 0.42);
        q.addColorStop(0, blend(s[2], "#ffffff", 0.3, s[3])); q.addColorStop(1, blend(s[2], s[2], 0, 0));
        g.save(); g.beginPath(); g.arc(x, y, r, 0, TAU); g.arc(x - r * s[0] * 0.10, y - r * s[1] * 0.10, r * 0.93, 0, TAU, true); g.clip();
        g.fillStyle = q; g.fillRect(x - r, y - r, r * 2, r * 2); g.restore();
      });
      // большой блик слева сверху — серп с острыми концами
      var a0 = Math.PI * 1.02, a1 = Math.PI * 1.49, am = (a0 + a1) / 2, ro = r * 0.925;
      var x0 = x + Math.cos(a0) * ro, y0 = y + Math.sin(a0) * ro, x1 = x + Math.cos(a1) * ro, y1 = y + Math.sin(a1) * ro, mr = ro - r * 0.17;
      g.beginPath(); g.arc(x, y, ro, a0, a1);
      g.quadraticCurveTo(2 * (x + Math.cos(am) * mr) - (x0 + x1) / 2, 2 * (y + Math.sin(am) * mr) - (y0 + y1) / 2, x0, y0);
      q = g.createLinearGradient(x + Math.cos(am) * ro, y + Math.sin(am) * ro, x + Math.cos(am) * mr, y + Math.sin(am) * mr);
      q.addColorStop(0, "rgba(255,255,255,.62)"); q.addColorStop(1, "rgba(255,255,255,.10)");
      g.fillStyle = q; g.fill();
      // овальный блик и точки
      g.save(); g.translate(x - r * 0.40, y - r * 0.66); g.rotate(-0.56); g.scale(1, 0.40);
      q = g.createRadialGradient(0, 0, 0, 0, 0, r * 0.17); q.addColorStop(0, "rgba(255,255,255,.95)"); q.addColorStop(0.5, "rgba(255,255,255,.6)"); q.addColorStop(1, "rgba(255,255,255,0)");
      g.fillStyle = q; g.beginPath(); g.arc(0, 0, r * 0.17, 0, TAU); g.fill(); g.restore();
      // тонкая дуга справа снизу
      g.strokeStyle = "rgba(255,255,255,.5)"; g.lineWidth = r * 0.014; g.lineCap = "round";
      g.beginPath(); g.arc(x, y, r * 0.945, 0.18, 0.86); g.stroke();
      g.strokeStyle = "rgba(255,255,255,.28)"; g.beginPath(); g.arc(x, y, r * 0.945, 1.02, 1.16); g.stroke();
      g.restore();
      g.strokeStyle = "rgba(255,255,255,.55)"; g.lineWidth = 1.2; g.beginPath(); g.arc(x, y, r, 0, TAU); g.stroke();

      stand(g, x, y, r);
    }
    // подставка: золотые кольца, лакированное дерево в цвете друга, табличка
    function stand(g, x, y, r) {
      var y0 = y + r * 0.865, q, w0 = r * 0.555, w1 = r * 0.80, y1 = y0 + r * 0.075, y2 = y0 + r * 0.40, e = 0.13; // e — наклон взгляда
      q = g.createRadialGradient(x, 0, 0, x, 0, r * 1.05); q.addColorStop(0, "rgba(0,0,0,.6)"); q.addColorStop(0.6, "rgba(0,0,0,.34)"); q.addColorStop(1, "rgba(0,0,0,0)");
      g.save(); g.translate(0, y2 + r * 0.115); g.scale(1, 0.10); g.fillStyle = q; g.beginPath(); g.arc(x, 0, r * 1.05, 0, TAU); g.fill(); g.restore();
      var side = function (w, a, b, c, d) { var l = g.createLinearGradient(x - w, 0, x + w, 0); l.addColorStop(0, a); l.addColorStop(0.24, b); l.addColorStop(0.34, c); l.addColorStop(0.46, b); l.addColorStop(0.84, a); l.addColorStop(0.93, d); l.addColorStop(1, a); return l; };
      var gold = function (w) { return side(w, "#7a4a0c", "#e2a93a", "#fff6cf", "#d49a35"); };
      // пояс: верх и низ — дуги эллипса
      var ring = function (yt, yb, wt, wb, fill, bulge) {
        g.beginPath(); g.moveTo(x - wt, yt);
        g.bezierCurveTo(x - wt * 0.6, yt + wt * e * 1.33, x + wt * 0.6, yt + wt * e * 1.33, x + wt, yt);
        g.quadraticCurveTo(x + wt + (bulge || 0), (yt + yb) / 2, x + wb, yb);
        g.bezierCurveTo(x + wb * 0.6, yb + wb * e * 1.33, x - wb * 0.6, yb + wb * e * 1.33, x - wb, yb);
        g.quadraticCurveTo(x - wt - (bulge || 0), (yt + yb) / 2, x - wt, yt);
        g.closePath(); g.fillStyle = fill; g.fill();
      };
      var dark = blend(c1, "#0a0410", 0.80), mid = blend(c1, "#180818", 0.42), hi = blend(c1, "#ffffff", 0.62);
      ring(y2 + r * 0.01, y2 + r * 0.085, w1 * 1.05, w1 * 1.07, gold(w1 * 1.07), r * 0.02);
      ring(y1, y2 + r * 0.015, w0 * 1.02, w1, side(w1, dark, mid, hi, blend(c1, "#ffffff", 0.2)), -r * 0.06);
      ring(y0, y1 + r * 0.012, w0, w0 * 1.06, gold(w0 * 1.06), r * 0.03);
      // тень шара на кольце
      g.strokeStyle = "rgba(40,18,0,.5)"; g.lineWidth = r * 0.014; g.beginPath(); g.moveTo(x - w0, y0); g.bezierCurveTo(x - w0 * 0.6, y0 + w0 * e * 1.33, x + w0 * 0.6, y0 + w0 * e * 1.33, x + w0, y0); g.stroke();
      // табличка с именем
      var pw = r * 0.80, ph = r * 0.185, py = y1 + r * 0.118;
      g.save(); g.shadowColor = "rgba(0,0,0,.55)"; g.shadowBlur = r * 0.03 * glass.dpr; g.shadowOffsetY = r * 0.012 * glass.dpr;
      q = g.createLinearGradient(x - pw / 2, py, x + pw / 2, py + ph); q.addColorStop(0, "#c58b22"); q.addColorStop(0.28, "#fff1bd"); q.addColorStop(0.55, "#e7b448"); q.addColorStop(0.8, "#ffe9a6"); q.addColorStop(1, "#a86f14");
      g.beginPath(); // табличка повторяет изгиб подставки
      g.moveTo(x - pw / 2, py); g.quadraticCurveTo(x, py + r * 0.062, x + pw / 2, py); g.lineTo(x + pw / 2 + r * 0.012, py + ph); g.quadraticCurveTo(x, py + ph + r * 0.068, x - pw / 2 - r * 0.012, py + ph); g.closePath();
      g.fillStyle = q; g.fill(); g.restore();
      g.strokeStyle = "rgba(110,64,6,.65)"; g.lineWidth = Math.max(1, r * 0.007); g.stroke();
      var h1 = document.querySelector(".hero h1"), st = getComputedStyle(h1 || document.body), fs = ph * 0.80;
      g.textAlign = "center"; g.textBaseline = "alphabetic";
      do { g.font = st.fontWeight + " " + fs + "px " + st.fontFamily; fs *= 0.94; } while (g.measureText(f.name).width > pw * 0.86 && fs > 6);
      var ty = py + ph * 0.5 + r * 0.03 + fs * 0.38;
      g.fillStyle = "rgba(255,250,220,.9)"; g.fillText(f.name, x, ty + 1);
      g.fillStyle = "#5a2f04"; g.fillText(f.name, x, ty);
    }

    // ---------- Снег ----------
    var P = [], spin = 0, lift = 0, px = 0, py = 0, tx = 0, ty = 0, seen = true, last = 0, run = false;
    var N = window.innerWidth < 700 ? 70 : 110, sprite = canvas("", 32, 32, 1);
    (function () {
      var g = sprite.g, q = g.createRadialGradient(16, 16, 0, 16, 16, 16);
      q.addColorStop(0, "rgba(255,255,255,1)"); q.addColorStop(0.42, "rgba(255,255,255,.92)"); q.addColorStop(1, "rgba(235,243,255,0)");
      g.fillStyle = q; g.fillRect(0, 0, 32, 32);
    })();
    for (var i = 0; i < N; i++) {
      var a = Math.random() * TAU, d = Math.sqrt(Math.random()) * 0.93;
      P.push({ x: Math.cos(a) * d, y: Math.sin(a) * d, u: 0, v: 0, z: 0.35 + 0.65 * Math.random(), s: Math.random() * TAU, k: 0.7 + Math.random() * 0.6 });
    }
    function step(dt) {
      spin *= Math.exp(-dt * 0.55); lift *= Math.exp(-dt * 1.6);
      for (var i = 0; i < N; i++) {
        var p = P[i], sw = spin * (0.55 + 0.45 * p.z), wob = Math.sin(last / 900 + p.s);
        // куда несёт: падение + вихрь + подброс
        var u = -p.y * sw + wob * (0.035 + Math.abs(spin) * 0.10), v = p.x * sw + 0.085 * p.k * (0.5 + p.z) - lift * (0.4 + p.k * 0.6) + Math.cos(last / 640 + p.s * 3) * Math.abs(spin) * 0.10;
        var m = 1 - Math.exp(-dt * 3.2);
        p.u += (u - p.u) * m; p.v += (v - p.v) * m;
        p.x += p.u * dt; p.y += p.v * dt;
        var l = Math.hypot(p.x, p.y);
        if (l > 0.95) { // стекло не пускает
          var nx = p.x / l, ny = p.y / l, dot = p.u * nx + p.v * ny;
          p.x = nx * 0.95; p.y = ny * 0.95;
          if (dot > 0) { p.u -= dot * nx * 1.25; p.v -= dot * ny * 1.25; }
        }
        // упала на сугроб: в спокойном шаре новая летит сверху
        if (p.y > 0.72 - 0.10 * p.x * p.x && Math.abs(spin) + lift < 0.45) {
          var q = Math.random() * 1.5 - 0.75;
          p.x = q; p.y = -Math.sqrt(0.9 - q * q); p.u = p.v = 0;
        }
      }
    }
    function drawSnow() {
      var g = snow.g, D = snow.D, r = D / 2;
      g.clearRect(0, 0, D, D);
      for (var i = 0; i < N; i++) {
        var p = P[i], s = r * (0.012 + 0.030 * p.z * p.z) * p.k * 2;
        g.globalAlpha = 0.45 + 0.55 * p.z;
        g.drawImage(sprite.el, r + p.x * r + px * 9 * p.z - s / 2, r + p.y * r - s / 2, s, s);
      }
      g.globalAlpha = 1;
    }
    // слои внутри сдвигаются по-разному — появляется глубина
    function shift() {
      back.el.style.transform = "translate(" + (-px * 13).toFixed(2) + "px," + (-py * 8).toFixed(2) + "px)";
      art.style.transform = "translate(" + (px * 5).toFixed(2) + "px," + (py * 3).toFixed(2) + "px)";
      hill.el.style.transform = "translate(" + (px * 13).toFixed(2) + "px," + (py * 5).toFixed(2) + "px)";
    }
    function tick(now) {
      if (!seen || document.hidden) { run = false; return; }
      var dt = Math.min(0.05, (now - last) / 1000 || 0.016);
      last = now;
      if (Math.abs(tx - px) + Math.abs(ty - py) > 0.002) { px += (tx - px) * Math.min(1, dt * 6); py += (ty - py) * Math.min(1, dt * 6); shift(); }
      step(dt);
      drawSnow();
      requestAnimationFrame(tick);
    }
    function start() { if (!run && !calm) { run = true; last = performance.now(); requestAnimationFrame(tick); } }

    // встряхнули шар
    var tip = document.createElement("span");
    tip.className = "gl-tip";
    tip.textContent = "Встряхни шар ❄️";
    function shake(dir) {
      spin = (dir || (Math.random() < 0.5 ? -1 : 1)) * (3.2 + Math.random() * 1.4);
      lift = 2.6;
      P.forEach(function (p) { p.v -= (0.6 + Math.random() * 1.8) * (p.y > 0 ? 1 : 0.4); p.u += (Math.random() - 0.5) * 2.4; });
      el.classList.remove("shaking");
      el.offsetWidth;
      el.classList.add("shaking", "shaken");
      window.jingle();
      start();
    }
    el.addEventListener("click", function (e) { shake(e.clientX < el.getBoundingClientRect().left + W / 2 ? 1 : -1); });
    el.addEventListener("keydown", function (e) { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); shake(); } });
    window.onPhoneShake(function () { if (seen) shake(); });

    var hero = el.closest(".hero") || el;
    if (!calm) {
      hero.addEventListener("pointermove", function (e) {
        if (e.pointerType === "touch") return;
        var b = el.getBoundingClientRect();
        tx = clamp((e.clientX - b.left - b.width / 2) / (b.width * 0.8), -1, 1);
        ty = clamp((e.clientY - b.top - b.height / 2) / (b.height * 0.8), -1, 1);
      });
      hero.addEventListener("pointerleave", function () { tx = ty = 0; });
    }

    function build() {
      var w = el.clientWidth;
      if (!w) return;
      if (Math.abs(w - W) > 1) {
        W = w; H = W * HK;
        var dpr = Math.min(window.devicePixelRatio || 1, 2), D = Math.round(R0 * 2 * W);
        [back, hill, snow, glass].forEach(function (c) { if (c) c.el.remove(); });
        back = canvas("gl-back", D * 1.06, D * 1.06, dpr); back.D = D * 1.06; back.dpr = dpr;
        hill = canvas("gl-hill", D * 1.06, D * 1.06, dpr);
        snow = canvas("gl-snow", D, D, Math.min(dpr, 1.5)); snow.D = D;
        glass = canvas("gl-glass", W, H, dpr); glass.dpr = dpr;
        box.insertBefore(back.el, art);
        box.appendChild(hill.el);
        box.appendChild(snow.el);
        el.appendChild(glass.el);
        el.appendChild(tip);
        paintBack(D * 1.06);
        paintHill(D * 1.06);
        shift();
        drawSnow();
      }
      glass.g.clearRect(0, 0, W, H);
      paintGlass();
    }
    build();
    el.classList.add("ready");
    fontsReady(build); // имя на табличке — когда загрузится шрифт
    var rt;
    window.addEventListener("resize", function () { clearTimeout(rt); rt = setTimeout(build, 180); });
    if ("IntersectionObserver" in window) new IntersectionObserver(function (en) { seen = en[0].isIntersecting; if (seen) start(); }).observe(el);
    document.addEventListener("visibilitychange", function () { if (!document.hidden) start(); });
    start();
    // небольшая метель при входе на страницу
    if (!calm) { spin = 1.6; lift = 0.9; }
  };
})();
