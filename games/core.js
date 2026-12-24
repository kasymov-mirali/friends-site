// ============================================================
// Игры-подарки: общая основа.
//
// Страница (js/page.js) кладёт коробку с подарком и подгружает этот файл,
// когда до неё долистали. Нажали — коробка открылась, началась игра.
// Сами игры лежат рядом: games/<имя>.js + games/<имя>.css и начинаются так:
//
//   Games.add("vadim", function (g) { ... });
//
// g — помощник игры:
//   g.stage              куда рисовать; g.W, g.H, g.phone — размеры сцены
//   g.el(tag, cls, html, куда)   создать элемент
//   g.canvas()           холст на всю сцену, сам следит за размером и чёткостью
//   g.loop(fn(dt, t))    кадры; сами замирают, когда игру не видно
//   g.after(сек, fn)     таймер, который замирает вместе с игрой
//   g.on(el, "click", fn), g.keys(fn), g.pointer(el, {down, move, up})
//   g.snd                звуки; g.music(false) — поставить песню страницы на паузу
//   g.load / g.save      запомнить в браузере; g.record("очки", 120) — рекорд
//   g.toast, g.screen, g.party, g.picture — сообщение, окно, конфетти, картинка в файл
// ============================================================
(function () {
  "use strict";

  const CALM = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const TOUCH = window.matchMedia("(pointer: coarse)").matches;
  const me = document.currentScript, VER = me && me.src.split("?")[1] ? "?" + me.src.split("?")[1] : "";
  const defs = {}, waiting = {};

  // Старые айфоны (iOS 15) не знают roundRect на холсте — рисуем скругления сами
  [window.CanvasRenderingContext2D, window.Path2D].forEach((K) => {
    if (!K || K.prototype.roundRect) return;
    K.prototype.roundRect = function (x, y, w, h, r) {
      const a = [].concat(r === undefined ? 0 : r), m = Math.min(w, h) / 2;
      const q = [0, 1, 2, 3].map((i) => Math.max(0, Math.min(m, +a[i % a.length] || 0)));
      this.moveTo(x + q[0], y);
      this.arcTo(x + w, y, x + w, y + h, q[1]); this.arcTo(x + w, y + h, x, y + h, q[2]);
      this.arcTo(x, y + h, x, y, q[3]); this.arcTo(x, y, x + w, y, q[0]);
      this.closePath();
    };
  });

  // ---------- Мелочи ----------
  const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);
  const lerp = (a, b, t) => a + (b - a) * t;
  const rand = (a = 1, b) => (b === undefined ? Math.random() * a : a + Math.random() * (b - a)); // rand() → 0…1, rand(5) → 0…5, rand(2, 3) → 2…3
  const irand = (a, b) => (b === undefined ? Math.floor(rand(a)) : Math.floor(rand(a, b + 1))); // irand(6) → 0…5, irand(1, 6) → 1…6
  const pick = (a) => a[Math.floor(Math.random() * a.length)];
  const shuffle = (a) => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const ease = (t) => t * t * (3 - 2 * t);
  const esc = (s) => String(s == null ? "" : s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  const num = (n) => Math.round(n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, " ");
  const store = {
    get(k, d) { try { const v = localStorage.getItem("game:" + k); return v === null ? d : JSON.parse(v); } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem("game:" + k, JSON.stringify(v)); } catch (e) { /* браузер не даёт хранить — играем без рекордов */ } }
  };

  // ---------- Звук: всё синтезируется, файлов нет ----------
  let ac = null, master = null, noiseBuf = null, muted = store.get("mute", false);
  function audio() {
    if (!ac) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      // на айфоне звук игры не должен зависеть от переключателя «без звука»
      try { if (navigator.audioSession) navigator.audioSession.type = "playback"; } catch (e) { /* старый Safari */ }
      ac = new AC();
      const comp = ac.createDynamicsCompressor();
      comp.threshold.value = -14; comp.ratio.value = 5; comp.release.value = 0.18;
      master = ac.createGain();
      master.gain.value = muted ? 0 : 0.85;
      master.connect(comp); comp.connect(ac.destination);
      noiseBuf = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate);
      const d = noiseBuf.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
    if (ac.state === "suspended") ac.resume();
    return ac;
  }
  // Тон: f — частота, f2 — куда съезжает, t — длина, v — громкость, at — через сколько секунд
  function tone(o) {
    const a = audio(); if (!a) return;
    const t0 = a.currentTime + (o.at || 0) + 0.004, t = o.t || 0.15, osc = a.createOscillator(), g = a.createGain();
    osc.type = o.type || "sine";
    osc.frequency.setValueAtTime(o.f, t0);
    if (o.f2) osc.frequency.exponentialRampToValueAtTime(Math.max(20, o.f2), t0 + (o.ft || t));
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, o.v === undefined ? 0.25 : o.v), t0 + (o.a || 0.006));
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + t);
    let node = osc;
    if (o.lp) { const f = a.createBiquadFilter(); f.type = "lowpass"; f.frequency.value = o.lp; node.connect(f); node = f; }
    node.connect(g); g.connect(o.out || master);
    osc.start(t0); osc.stop(t0 + t + 0.03);
  }
  // Шум через фильтр: удары, шорох, снег, взрывы
  function noise(o) {
    const a = audio(); if (!a) return;
    const t0 = a.currentTime + (o.at || 0) + 0.004, t = o.t || 0.15, s = a.createBufferSource(), f = a.createBiquadFilter(), g = a.createGain();
    s.buffer = noiseBuf; s.loop = true;
    f.type = o.type || "bandpass"; f.Q.value = o.q || 0.8;
    f.frequency.setValueAtTime(o.f || 1200, t0);
    if (o.f2) f.frequency.exponentialRampToValueAtTime(o.f2, t0 + t);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(Math.max(0.0002, o.v === undefined ? 0.25 : o.v), t0 + (o.a || 0.004));
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + t);
    s.connect(f); f.connect(g); g.connect(o.out || master);
    s.start(t0, Math.random() * 1.5); s.stop(t0 + t + 0.03);
  }
  const chord = (fs, o) => fs.forEach((f, i) => tone(Object.assign({}, o, { f, at: (o.at || 0) + i * (o.step || 0) })));
  const snd = {
    audio, tone, noise, chord,
    get out() { audio(); return master; },
    get muted() { return muted; },
    click() { tone({ f: 620, f2: 420, t: 0.05, v: 0.12, type: "triangle" }); },
    tick(p) { tone({ f: 900 * (p || 1), t: 0.03, v: 0.06, type: "square", lp: 2600 }); },
    pop(p) { tone({ f: 340 * (p || 1), f2: 820 * (p || 1), t: 0.09, v: 0.2 }); },
    coin() { tone({ f: 988, t: 0.09, v: 0.14, type: "square", lp: 5000 }); tone({ f: 1319, t: 0.32, v: 0.14, type: "square", lp: 5000, at: 0.07 }); },
    ok() { chord([523, 659, 784], { t: 0.28, v: 0.13, type: "triangle", step: 0.06 }); },
    bad() { tone({ f: 220, f2: 110, t: 0.28, v: 0.2, type: "sawtooth", lp: 900 }); },
    whoosh() { noise({ f: 500, f2: 2600, t: 0.22, v: 0.14, q: 1.2, a: 0.05 }); },
    splat() { noise({ f: 900, f2: 240, t: 0.13, v: 0.4, type: "lowpass" }); tone({ f: 170, f2: 60, t: 0.1, v: 0.25 }); },
    win() { chord([523, 659, 784, 1047, 1319], { t: 0.42, v: 0.14, type: "triangle", step: 0.09 }); chord([523, 784, 1047], { t: 0.9, v: 0.09, type: "triangle", at: 0.48 }); },
    lose() { chord([392, 370, 349, 294], { t: 0.3, v: 0.15, type: "triangle", step: 0.16 }); }
  };

  const ICONS = {
    on: '<svg viewBox="0 0 24 24"><path d="M4 9v6h4l5 4V5L8 9H4z"/><path d="M16.5 8.5a5 5 0 0 1 0 7M19 6a8.5 8.5 0 0 1 0 12"/></svg>',
    off: '<svg viewBox="0 0 24 24"><path d="M4 9v6h4l5 4V5L8 9H4z"/><path d="M17 9.5l5 5M22 9.5l-5 5"/></svg>',
    full: '<svg viewBox="0 0 24 24"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/></svg>',
    less: '<svg viewBox="0 0 24 24"><path d="M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5"/></svg>',
    close: '<svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18"/></svg>'
  };

  // ---------- Чихнёнок: пушистый герой многих игр ----------
  // chih({ mood: "smile|laugh|sad|angry|wow|sleep|cool|cry|love", hat: "santa|clown|phones|cook|crown|cap|none",
  //        fur: "#fff", nose: "#2b1d20", seed: 3, feet: true, back: "...", extra: "..." }) → строка <svg>
  let chihN = 0;
  function chih(o) {
    o = Object.assign({ mood: "smile", hat: "none", fur: "#ffffff", line: "#17151c", nose: "#33201f", seed: 1, feet: true, ears: true, back: "", extra: "" }, o);
    const id = "ch" + (++chihN);
    let s = o.seed * 7919 + 13;
    const r = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
    const f1 = (n) => n.toFixed(1);
    // лохматый контур: остриё — впадина — остриё
    const fluff = (cx, cy, rx, ry, n, amp) => {
      let d = "";
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2 - 1.57, b = ((i + 0.5) / n) * Math.PI * 2 - 1.57, k = 1 + amp * (0.55 + r() * 0.75), tip = a + (r() - 0.3) * 0.09;
        d += (i ? "L" : "M") + f1(cx + Math.cos(tip) * rx * k) + " " + f1(cy + Math.sin(tip) * ry * k) + "L" + f1(cx + Math.cos(b) * rx * (0.97 + r() * 0.03)) + " " + f1(cy + Math.sin(b) * ry * (0.97 + r() * 0.03));
      }
      return d + "Z";
    };
    const zig = (x, y, n, w, h) => { let d = "M" + f1(x) + " " + f1(y); for (let i = 0; i < n; i++) d += "l" + f1(w) + " " + f1(i % 2 ? -h : h); return d; };
    const ln = 'stroke="' + o.line + '" stroke-linejoin="round" stroke-linecap="round"';
    const eye = (x) => {
      const m = o.mood;
      if (m === "sleep") return '<path d="M' + (x - 9) + ' 100q9 8 18 0" fill="none" ' + ln + ' stroke-width="3.4"/>';
      if (m === "laugh") return '<path d="M' + (x - 9) + ' 103q9 -13 18 0" fill="none" ' + ln + ' stroke-width="3.8"/>';
      if (m === "love") return '<path transform="translate(' + x + ' 99) scale(.62)" d="M0 14C-22 -2-14 -18 0 -8C14 -18 22 -2 0 14Z" fill="#ff3b6b" ' + ln + ' stroke-width="2.4"/>';
      const big = m === "wow" ? 1.18 : 1;
      return '<g class="chih-blink"><ellipse cx="' + x + '" cy="99" rx="' + f1(8.6 * big) + '" ry="' + f1(10.4 * big) + '" fill="' + o.line + '"/><circle cx="' + (x + 3) + '" cy="95" r="' + f1(3.2 * big) + '" fill="#fff"/><circle cx="' + (x - 3) + '" cy="103" r="1.6" fill="#fff" opacity=".7"/></g>';
    };
    const mouth = {
      smile: '<path d="M88 124q6 8 12 1q6 7 12 -1" fill="none" ' + ln + ' stroke-width="3"/>',
      love: '<path d="M86 124q14 15 28 0" fill="none" ' + ln + ' stroke-width="3.2"/>',
      cool: '<path d="M88 126q12 9 24 -2" fill="none" ' + ln + ' stroke-width="3.2"/>',
      laugh: '<path d="M82 122q18 4 36 0q-2 24 -18 24q-16 0 -18 -24Z" fill="#7a1b2c" ' + ln + ' stroke-width="3"/><path d="M89 138q11 -9 22 0q-4 8 -11 8q-7 0 -11 -8Z" fill="#ff7f93"/>',
      sad: '<path d="M89 133q11 -10 22 0" fill="none" ' + ln + ' stroke-width="3"/>',
      cry: '<path d="M88 134q12 -12 24 0" fill="none" ' + ln + ' stroke-width="3"/>',
      angry: '<path d="M88 132l6 -5l6 5l6 -5l6 5" fill="none" ' + ln + ' stroke-width="3"/>',
      wow: '<ellipse cx="100" cy="131" rx="7" ry="9" fill="#7a1b2c" ' + ln + ' stroke-width="3"/>',
      sleep: '<path d="M93 126q7 5 14 0" fill="none" ' + ln + ' stroke-width="3"/>'
    }[o.mood] || "";
    const brows = o.mood === "angry" ? '<path d="M66 82l20 8M134 82l-20 8" fill="none" ' + ln + ' stroke-width="4.4"/>'
      : /sad|cry/.test(o.mood) ? '<path d="M66 87l16 -7M134 87l-16 -7" fill="none" ' + ln + ' stroke-width="3.4"/>' : "";
    const tears = o.mood === "cry" ? '<g fill="#6cc4ff" ' + ln + ' stroke-width="1.2"><path class="chih-tear" d="M70 112q-6 10 0 13q6 -3 0 -13Z"/><path class="chih-tear b" d="M130 112q-6 10 0 13q6 -3 0 -13Z"/></g>' : "";
    const glasses = o.mood === "cool" ? '<g ' + ln + ' stroke-width="2"><path d="M62 90h33l-3 17q-3 7 -13 7q-11 0 -13 -8Z M105 90h33l-4 16q-2 8 -13 8q-10 0 -13 -7Z" fill="#14121c"/><path d="M95 93q5 -4 10 0" fill="none" stroke-width="4"/><path d="M68 94l8 0l-7 12Z M111 94l8 0l-7 12Z" fill="#fff" opacity=".28" stroke="none"/></g>' : "";
    const hats = {
      santa: '<g ' + ln + ' stroke-width="2.6"><path d="M48 62C56 22 112 2 146 30C160 42 164 62 170 84C158 78 150 70 146 60C120 46 78 48 48 62Z" fill="#d92b3a"/><path d="M118 20C140 26 152 48 160 78" fill="none" opacity=".25"/><path d="' + fluff(99, 57, 56, 10.5, 24, 0.16) + '" fill="#fff" transform="rotate(-3 99 57)"/><path d="' + fluff(171, 88, 11, 11, 13, 0.2) + '" fill="#fff"/></g>',
      clown: '<g ' + ln + ' stroke-width="2.6"><path d="M66 56L104 -14L136 54Q100 42 66 56Z" fill="#f5f5f5"/><path d="M74 41L127 35L131 44L69 51Z M86 19L116 15L121 24L80 30Z M96 0L110 -2L112 5L93 8Z" fill="#d11a1a" stroke="none"/><path d="M66 56L104 -14L136 54" fill="none"/><path d="' + fluff(104, -15, 9, 9, 12, 0.22) + '" fill="#d11a1a"/><path d="' + fluff(101, 54, 38, 6.5, 20, 0.2) + '" fill="#fff"/></g>',
      cook: '<g ' + ln + ' stroke-width="2.6"><path d="M62 58C40 40 48 10 76 14C84 -8 118 -8 126 14C152 10 160 40 138 58Z" fill="#fff"/><path d="M64 46h72v16q-36 8 -72 0Z" fill="#f1edf6"/><path d="M84 30v14M100 26v18M116 30v14" fill="none" opacity=".35"/></g>',
      crown: '<g ' + ln + ' stroke-width="2.6"><path d="M62 58L54 18L78 36L100 8L122 36L146 18L138 58Q100 46 62 58Z" fill="#ffcf3f"/><circle cx="54" cy="16" r="5" fill="#ff4f7b"/><circle cx="100" cy="6" r="5.5" fill="#4fd8ff"/><circle cx="146" cy="16" r="5" fill="#7dff8f"/></g>',
      cap: '<g ' + ln + ' stroke-width="2.6"><path d="M54 62C50 22 148 18 146 58Q100 44 54 62Z" fill="' + (o.hatColor || "#ff5a36") + '"/><path d="M54 62Q30 62 22 76Q56 70 84 58Z" fill="' + (o.hatColor || "#ff5a36") + '"/><circle cx="100" cy="31" r="4" fill="#fff"/></g>',
      phones: '<g ' + ln + ' stroke-width="2.6"><path d="M34 104C24 24 176 24 166 104" fill="none" stroke-width="13"/><path d="M34 104C24 24 176 24 166 104" fill="none" stroke="' + (o.hatColor || "#c084fc") + '" stroke-width="7.5"/><rect x="22" y="86" width="22" height="40" rx="10" fill="' + (o.hatColor || "#c084fc") + '"/><rect x="156" y="86" width="22" height="40" rx="10" fill="' + (o.hatColor || "#c084fc") + '"/></g>'
    };
    const body = fluff(100, 108, 65, 63, 46, 0.15);
    return '<svg class="chih" viewBox="0 -26 200 226" xmlns="http://www.w3.org/2000/svg"><defs><clipPath id="' + id + '"><path d="' + body + '"/></clipPath></defs>' + o.back +
      (o.feet ? '<g fill="' + o.fur + '" ' + ln + ' stroke-width="2.6"><path d="' + fluff(76, 176, 16, 9, 13, 0.2) + '"/><path d="' + fluff(126, 176, 16, 9, 13, 0.2) + '"/></g>' : "") +
      (o.ears ? '<g fill="' + o.fur + '" ' + ln + ' stroke-width="2.6"><path d="M46 78L38 30L50 36L58 26L84 56Z"/><path d="M154 78L162 30L150 36L142 26L116 56Z"/><path d="M52 62L49 42L68 56Z M148 62L151 42L132 56Z" fill="#e9b9c4" stroke="none" opacity=".75"/></g>' : "") +
      '<path d="' + body + '" fill="' + o.fur + '" ' + ln + ' stroke-width="2.8"/>' +
      '<g clip-path="url(#' + id + ')"><ellipse cx="134" cy="146" rx="56" ry="48" fill="#5b5a86" opacity=".17"/><ellipse cx="72" cy="66" rx="34" ry="18" fill="#fff" opacity="' + (/^#f/i.test(o.fur) ? 0.5 : 0.1) + '"/></g>' +
      '<g fill="none" ' + ln + ' stroke-width="1.8"><path d="' + zig(48, 128, 4, 5, 7) + '"/><path d="' + zig(126, 146, 5, 5, 7) + '"/><path d="' + zig(84, 152, 4, 5, 6.5) + '"/><path d="' + zig(140, 84, 3, 4.4, 6) + '"/><path d="' + zig(66, 148, 3, 4.6, 6) + '" opacity=".5"/><path d="' + zig(112, 160, 3, 4.6, 6) + '" opacity=".5"/><path d="' + zig(88, 72, 3, 4.6, 5) + '" opacity=".4"/></g>' +
      '<g fill="#ff7f9d" opacity=".32"><ellipse cx="62" cy="117" rx="10" ry="6"/><ellipse cx="138" cy="117" rx="10" ry="6"/></g>' +
      eye(78) + eye(122) + brows + mouth +
      '<g class="chih-nose"><ellipse cx="100" cy="114" rx="' + (o.noseR || 7.6) + '" ry="' + (o.noseR ? o.noseR : 6) + '" fill="' + o.nose + '" ' + ln + ' stroke-width="1.8"/><ellipse cx="97.4" cy="' + (o.noseR ? 109 : 112) + '" rx="' + (o.noseR ? 4.4 : 2.6) + '" ry="' + (o.noseR ? 3 : 1.7) + '" fill="#fff" opacity=".7"/></g>' +
      tears + (hats[o.hat] || "") + glasses + o.extra + "</svg>";
  }

  let current = null; // открытая игра (на странице она одна)

  // ---------- Помощник игры ----------
  function make(box, slug) {
    const stage = document.createElement("div");
    stage.className = "g-stage g-" + slug;
    box.appendChild(stage);

    const off = [], loops = [], timers = [], fits = [], keyFns = [];
    let raf = 0, last = 0, alive = true, seen = true;
    const friend = (window.FRIENDS || []).find((f) => f.slug === slug.split("-")[0]) || { slug, name: "", colors: ["#111", "#888", "#fff"] };

    const g = {
      slug, stage, box, friend, snd, calm: CALM, touch: TOUCH, t: 0, W: 0, H: 0, phone: false,
      chih, clamp, lerp, rand, irand, pick, shuffle, ease, esc, num,
      get alive() { return alive; },
      get visible() { return seen && !document.hidden; },
      get full() { return box.classList.contains("full"); },
      font: getComputedStyle(document.body).getPropertyValue("--font-head").trim() || "sans-serif",
      cssVar: (n) => getComputedStyle(box).getPropertyValue(n).trim(),

      el(tag, cls, html, parent) {
        const e = document.createElement(tag);
        if (cls) e.className = cls;
        if (html !== undefined && html !== null) e.innerHTML = html;
        if (tag === "button") e.type = "button";
        (parent || stage).appendChild(e);
        return e;
      },
      btn(html, fn, cls, parent) {
        const b = g.el("button", "g-btn " + (cls || ""), html, parent);
        g.on(b, "click", (e) => { snd.click(); fn(e); });
        return b;
      },
      on(el, type, fn, opt) { el.addEventListener(type, fn, opt); off.push(() => el.removeEventListener(type, fn, opt)); },
      keys(fn) { keyFns.push(fn); }, // fn(event, нажата?) → true, если клавиша наша

      canvas(o) {
        o = o || {};
        const el = document.createElement("canvas");
        el.className = "fill " + (o.cls || "");
        (o.parent || stage).appendChild(el);
        const c = { el, ctx: o.gl ? null : el.getContext("2d", o.opt), w: 0, h: 0, dpr: 1 };
        c.fit = () => {
          const w = el.clientWidth, h = el.clientHeight, d = Math.min(window.devicePixelRatio || 1, o.dpr || 2);
          if (!w || !h) return;
          const pw = Math.round(w * d), ph = Math.round(h * d);
          c.w = w; c.h = h; c.dpr = d;
          if (el.width !== pw || el.height !== ph) { el.width = pw; el.height = ph; }
          if (c.ctx) c.ctx.setTransform(d, 0, 0, d, 0, 0);
        };
        c.fit();
        fits.push(c.fit);
        return c;
      },
      onResize(fn) { fits.push(fn); },

      loop(fn) { loops.push(fn); wake(); return () => { const i = loops.indexOf(fn); if (i > -1) loops.splice(i, 1); }; },
      after(sec, fn) { const t = { left: sec, fn }; timers.push(t); wake(); return t; },
      stopTimer(t) { const i = timers.indexOf(t); if (i > -1) timers.splice(i, 1); },

      // палец или мышь: координаты сразу внутри элемента; down вернул false — не следим
      pointer(el, h) {
        const live = {};
        const pos = (e) => { const r = el.getBoundingClientRect(); return { x: (e.clientX - r.left) * (el.clientWidth / (r.width || 1)), y: (e.clientY - r.top) * (el.clientHeight / (r.height || 1)), id: e.pointerId, e, touch: e.pointerType !== "mouse" }; };
        g.on(el, "pointerdown", (e) => {
          if (e.button > 0 && !h.any) return;
          const p = pos(e);
          if (h.down && h.down(p) === false) return;
          live[e.pointerId] = p;
          try { el.setPointerCapture(e.pointerId); } catch (err) { /* указатель уже отпущен */ }
          if (e.cancelable && e.pointerType !== "mouse") e.preventDefault();
        });
        g.on(el, "pointermove", (e) => {
          const was = live[e.pointerId], p = pos(e);
          if (was) { p.dx = p.x - was.x; p.dy = p.y - was.y; live[e.pointerId] = p; if (h.move) h.move(p); }
          else if (h.hover && e.pointerType === "mouse") h.hover(p);
        });
        const end = (e) => { if (!live[e.pointerId]) return; const p = pos(e); delete live[e.pointerId]; if (h.up) h.up(p); };
        g.on(el, "pointerup", end);
        g.on(el, "pointercancel", end);
        if (h.leave) g.on(el, "pointerleave", (e) => { if (!live[e.pointerId]) h.leave(e); });
      },

      load: (k, d) => store.get(slug + ":" + k, d),
      save: (k, v) => store.set(slug + ":" + k, v),
      record(k, v, less) { // less = true: рекорд тем лучше, чем меньше
        const was = store.get(slug + ":best:" + k, null), isNew = v > 0 && (was === null || (less ? v < was : v > was));
        if (isNew) store.set(slug + ":best:" + k, v);
        return { best: isNew || was === null ? v : was, isNew };
      },
      best: (k) => store.get(slug + ":best:" + k, null),

      // песня страницы: false — на паузу; если она играла, после закрытия игры продолжится сама
      music(on) { const m = window.siteMusic; if (!m) return; if (on) { m.play(); return; } if (m.playing) g.held = true; m.pause(); },

      toast(html, sec) {
        stage.querySelectorAll(".g-toast").forEach((t) => t.remove());
        const t = g.el("div", "g-toast", html);
        g.after(sec || 2.2, () => { t.classList.add("out"); g.after(0.4, () => t.remove()); });
        return t;
      },
      // окно: {title, text, stats: [[число, подпись]], fresh: новый рекорд, buttons: [[надпись, fn, "main"]], html}
      screen(o) {
        g.closeScreen();
        const s = g.el("div", "g-screen");
        const c = g.el("div", "g-card", (o.top || "") + "<h3>" + o.title + "</h3>" + (o.text ? "<p>" + o.text + "</p>" : "") + (o.html || "") +
          (o.stats ? '<div class="g-stats">' + o.stats.map((x) => "<div><b>" + x[0] + "</b><small>" + x[1] + "</small></div>").join("") + "</div>" : "") +
          (o.fresh ? '<span class="g-new">Новый рекорд!</span>' : ""), s);
        const row = g.el("div", "g-row", "", c);
        (o.buttons || []).forEach((b) => g.btn(b[0], () => { if (b[3] !== "keep") g.closeScreen(); b[1](); }, b[2], row));
        const first = row.querySelector(".main");
        if (first && !TOUCH) first.focus({ preventScroll: true });
        return s;
      },
      closeScreen() { stage.querySelectorAll(".g-screen").forEach((s) => s.remove()); },

      // конфетти из точки сцены; list — смайлики, которые вылетят вместе с ним
      party(x, y, n, list) {
        if (!window.fxConfetti) return;
        const r = stage.getBoundingClientRect();
        window.fxConfetti(r.left + (x === undefined ? r.width / 2 : x), r.top + (y === undefined ? r.height * 0.55 : y), n || 70, list);
      },

      image: (src) => new Promise((ok) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => ok(null); i.src = src; }),

      // сохранить холст картинкой: на телефоне — через «Поделиться», на компьютере — файлом
      picture(canvas, name) {
        canvas.toBlob((blob) => {
          if (!blob) return;
          const file = name + ".png";
          try {
            const f = new File([blob], file, { type: "image/png" });
            if (TOUCH && navigator.canShare && navigator.canShare({ files: [f] })) {
              navigator.share({ files: [f] }).catch(() => {});
              return;
            }
          } catch (e) { /* поделиться нельзя — скачаем */ }
          g.download(blob, file);
        }, "image/png");
      },
      download(blob, file) {
        const a = document.createElement("a");
        a.href = URL.createObjectURL(blob);
        a.download = file;
        document.body.appendChild(a); a.click(); a.remove();
        setTimeout(() => URL.revokeObjectURL(a.href), 4000);
      },
      // ссылка на эту же страницу с чем-то внутри: друг откроет и увидит то же самое
      async link(key, value, text) {
        const url = location.href.split("#")[0].split("?")[0] + "#" + key + "=" + value;
        if (TOUCH && navigator.share) { try { await navigator.share({ title: document.title, text, url }); return "shared"; } catch (e) { if (e && e.name === "AbortError") return "no"; } }
        try { await navigator.clipboard.writeText(url); return "copied"; } catch (e) { window.prompt("Скопируй ссылку:", url); return "shown"; }
      },
      fromLink(key) { const m = location.hash.match(new RegExp("^#" + key + "=(.+)$")); return m ? decodeURIComponent(m[1]) : null; },
      need: (file) => script("games/" + file + ".js"),
      close: () => close()
    };

    function size() {
      g.W = stage.clientWidth; g.H = stage.clientHeight; g.phone = g.W < 620;
      stage.classList.toggle("phone", g.phone);
      stage.classList.toggle("tall", g.H > g.W);
    }
    size();
    const ro = new ResizeObserver(() => { if (!alive || !stage.clientWidth) return; size(); fits.forEach((f) => f()); wake(); });
    ro.observe(stage);

    function frame(now) {
      raf = 0;
      if (!alive || !g.visible) return;
      const dt = clamp((now - last) / 1000, 0.001, 0.05);
      last = now; g.t += dt;
      for (let i = timers.length - 1; i >= 0; i--) {
        const t = timers[i];
        if (!t || (t.left -= dt) > 0) continue;
        timers.splice(i, 1); t.fn();
      }
      for (const f of loops.slice()) f(dt, g.t);
      if (!raf && (loops.length || timers.length)) raf = requestAnimationFrame(frame); // !raf: таймер мог уже попросить кадр
    }
    function wake() { if (!raf && alive && g.visible) { last = performance.now(); raf = requestAnimationFrame(frame); } }

    const io = new IntersectionObserver((e) => { seen = e[e.length - 1].isIntersecting; if (seen) wake(); else if (g.onHide) g.onHide(); }, { threshold: 0.05 });
    io.observe(box);
    g.on(document, "visibilitychange", () => { if (document.hidden) { if (g.onHide) g.onHide(); } else wake(); });

    // клавиши: только когда игру хорошо видно и человек не печатает текст
    function key(e, down) {
      if (!alive || !seen || !keyFns.length || e.ctrlKey || e.metaKey || e.altKey) return;
      if (/^(INPUT|TEXTAREA|SELECT)$/.test((document.activeElement || {}).tagName || "") && document.activeElement.type !== "range") return;
      if (!g.full) { const r = box.getBoundingClientRect(), vis = Math.min(r.bottom, innerHeight) - Math.max(r.top, 0); if (vis < r.height * 0.45) return; }
      for (const f of keyFns) if (f(e, down)) { e.preventDefault(); e.stopPropagation(); return; }
    }
    g.on(window, "keydown", (e) => key(e, true), true);
    g.on(window, "keyup", (e) => key(e, false), true);

    g.destroy = () => {
      if (g.stop) try { g.stop(); } catch (e) { console.warn(e); }
      alive = false; cancelAnimationFrame(raf); ro.disconnect(); io.disconnect();
      off.forEach((f) => f()); stage.remove();
    };
    return g;
  }

  // ---------- Файлы игр ----------
  const files = {};
  function script(url) {
    return files[url] || (files[url] = new Promise((ok, no) => {
      const s = document.createElement("script");
      s.src = url + VER; s.onload = ok; s.onerror = () => { delete files[url]; s.remove(); no(new Error("не загрузился " + url)); };
      document.head.appendChild(s);
    }));
  }
  function style(url) {
    return files[url] || (files[url] = new Promise((ok) => {
      const l = document.createElement("link");
      l.rel = "stylesheet"; l.href = url + VER; l.onload = ok; l.onerror = ok;
      document.head.appendChild(l);
    }));
  }
  const ready = (slug) => Promise.all([script("games/" + slug + ".js"), style("games/" + slug + ".css")]);

  // ---------- Полный экран ----------
  // Свой, а не системный: одинаково работает на айфоне, андроиде и компьютере
  let pushed = false;
  function full(box, on, back) {
    if (on === box.classList.contains("full")) return;
    box.classList.toggle("full", on);
    document.documentElement.classList.toggle("game-lock", on);
    const b = box.querySelector(".g-full");
    if (b) { b.innerHTML = on ? ICONS.less : ICONS.full; b.setAttribute("aria-label", on ? "Обычный размер" : "Во весь экран"); }
    // кнопка «Назад» на телефоне закрывает игру, а не страницу
    if (on && !pushed) { pushed = true; history.pushState({ game: 1 }, ""); }
    else if (!on && pushed && !back) { pushed = false; history.back(); }
  }
  window.addEventListener("popstate", () => { if (pushed && current) { pushed = false; if (TOUCH) close(true); else full(current.box, false, true); } });
  window.addEventListener("keydown", (e) => { if (e.key === "Escape" && current && current.full && !document.pointerLockElement) full(current.box, false); });

  // ---------- Открыть и закрыть ----------
  function open(box, slug) {
    if (box.dataset.busy || document.querySelector(".game[data-busy]")) return;
    if (current) { if (current.box === box) return; close(); } // на странице два подарка: открыта всегда одна игра
    box.dataset.busy = "1";
    audio();
    const gift = box.querySelector(".gift"), r = gift.getBoundingClientRect(), pic = gift.querySelector(".gift-pic").getBoundingClientRect();
    gift.classList.add("opening");
    snd.pop(); noise({ f: 300, f2: 3000, t: 0.5, v: 0.12, at: 0.28, a: 0.2 });
    snd.chord([523, 659, 784, 1047, 1568], { t: 0.7, v: 0.1, type: "triangle", step: 0.07, at: 0.34 });
    setTimeout(() => { if (window.fxConfetti) window.fxConfetti(pic.left + pic.width / 2, pic.top + pic.height * 0.35, 60, ["🎁", "✨"]); }, 330);
    const show = new Promise((ok) => setTimeout(ok, CALM ? 100 : 900));
    Promise.all([ready(slug), show]).then(() => {
      if (!defs[slug]) throw new Error("нет игры " + slug);
      box.style.setProperty("--was", r.height + "px");
      box.classList.add("open");
      gift.classList.remove("opening");
      if (window.innerWidth < 700 || window.innerHeight < 480) full(box, true);
      const g = current = make(box, slug);
      const corner = document.createElement("div");
      corner.className = "g-corner";
      box.appendChild(corner);
      const ico = (cls, svg, label, fn) => { const b = document.createElement("button"); b.type = "button"; b.className = "g-ico " + cls; b.innerHTML = svg; b.setAttribute("aria-label", label); b.title = label; b.onclick = fn; corner.appendChild(b); return b; };
      const mute = ico("g-mute", muted ? ICONS.off : ICONS.on, "Звук игры", () => {
        muted = !muted; store.set("mute", muted);
        audio(); if (master) master.gain.value = muted ? 0 : 0.85;
        mute.innerHTML = muted ? ICONS.off : ICONS.on;
      });
      ico("g-full", g.full ? ICONS.less : ICONS.full, "Во весь экран", () => full(box, !g.full));
      ico("g-close", ICONS.close, "Закрыть игру", () => close());
      g.corner = corner;
      defs[slug](g);
      if (!g.full) { const y = box.getBoundingClientRect(); if (y.top < 60 || y.top > 96 || y.bottom > innerHeight - 90) window.scrollBy({ top: y.top - 74, behavior: CALM ? "auto" : "smooth" }); }
    }).catch((e) => {
      console.error(e);
      gift.classList.remove("opening");
      const em = gift.querySelector("em"); if (em) em.textContent = "Не открылось, нажми ещё раз";
    }).then(() => { delete box.dataset.busy; });
  }
  function close(back) {
    if (!current) return;
    const g = current, box = g.box;
    current = null;
    g.destroy();
    box.querySelectorAll(".g-corner").forEach((c) => c.remove());
    full(box, false, back);
    box.classList.remove("open");
    if (document.pointerLockElement) document.exitPointerLock();
    if (g.held && window.siteMusic) window.siteMusic.play();
  }

  window.Games = {
    add(slug, fn) { defs[slug] = fn; if (waiting[slug]) waiting[slug](); },
    open, close, chih,
    prepare: (slug) => ready(slug).catch(() => {}),
    get current() { return current; }
  };

  // Коробку успели нажать раньше, чем загрузился этот файл
  document.querySelectorAll(".game[data-want]").forEach((b) => { delete b.dataset.want; open(b, b.dataset.game); });
})();
