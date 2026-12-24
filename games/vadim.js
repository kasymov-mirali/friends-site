// ============================================================
// Вадим: пианино на клавиатуре компьютера.
// Свободная игра, шесть мелодий с падающими нотами, клоунские
// звуки и запись своей мелодии (её можно отправить другу ссылкой).
//
// Мелодии: "До#5/2" пишется как C#5/2 — нота, октава, длина в долях.
// Ноты «Ёлочки» и «Выхода гладиаторов» сверены с печатными изданиями.
// ============================================================
Games.add("vadim", function (g) {
  "use strict";
  const { clamp, rand, snd } = g;

  // ---------- Мелодии ----------
  const GL = "C6/2 B5/2 A#5 B5 A#5 A5 G#5/2 G5/2 F#5/2 G5/2 A5/2 G#5/2 G5 G#5 G5 F#5 F5/2 E5/2 D#5/2 E5/2 ";
  const SONGS = [
    { name: "Ёлочка", full: "В лесу родилась ёлочка", speed: 3.1, pat: "march", step: 1,
      notes: "C4 A4 A4 G4 A4 F4 C4 C4 C4 A4 A4 G4 D5 C5/3 C5 D4 D4 A#4 A#4 A4 G4 F4 C4 A4 A4 G4 A4 F4/3 C5 D4 D4 A#4 A#4 A4 G4 F4 C4 A4 A4 G4 A4 F4/3",
      chords: "r/1 F/4 F/4 F/2 Gm/2 F/4 Bb/4 F/4 F/2 C7/2 F/4 Bb/4 F/4 F/2 C7/2 F/3" },
    { name: "Jingle Bells", full: "Jingle Bells", speed: 6.2, pat: "march", step: 2,
      notes: "E4/2 E4/2 E4/4 E4/2 E4/2 E4/4 E4/2 G4/2 C4/3 D4 E4/8 F4/2 F4/2 F4/3 F4 F4/2 E4/2 E4/2 E4 E4 E4/2 D4/2 D4/2 E4/2 D4/4 G4/4 " +
        "E4/2 E4/2 E4/4 E4/2 E4/2 E4/4 E4/2 G4/2 C4/3 D4 E4/8 F4/2 F4/2 F4/3 F4 F4/2 E4/2 E4/2 E4 E4 G4/2 G4/2 F4/2 D4/2 C4/8",
      chords: "C/8 C/8 C/8 C/8 F/8 C/8 D7/8 G7/8 C/8 C/8 C/8 C/8 F/8 C/8 G7/8 C/8" },
    { name: "Merry Christmas", full: "We Wish You a Merry Christmas", speed: 5.4, pat: "waltz", step: 2,
      notes: "D4/2 G4/2 G4 A4 G4 F#4 E4/2 E4/2 E4/2 A4/2 A4 B4 A4 G4 F#4/2 D4/2 D4/2 B4/2 B4 C5 B4 A4 G4/2 E4/2 D4 D4 E4/2 A4/2 F#4/2 G4/4 " +
        "D4/2 G4/2 G4/2 G4/2 F#4/4 F#4/2 G4/2 F#4/2 E4/2 D4/4 A4/2 B4/2 A4/2 G4/2 D5/2 D4/2 D4 D4 E4/2 A4/2 F#4/2 G4/4",
      chords: "r/2 G/6 C/6 A7/6 D/6 B7/6 Em/6 C/2 D7/4 G/6 G/6 D/6 A7/6 D/6 G/6 G/6 C/2 D7/4 G/4" },
    { name: "Тихая ночь", full: "Тихая ночь", speed: 4.6, pat: "arp", step: 2,
      notes: "G4/3 A4 G4/2 E4/6 G4/3 A4 G4/2 E4/6 D5/4 D5/2 B4/6 C5/4 C5/2 G4/6 A4/4 A4/2 C5/3 B4 A4/2 G4/3 A4 G4/2 E4/6 A4/4 A4/2 C5/3 B4 A4/2 G4/3 A4 G4/2 E4/6 " +
        "D5/4 D5/2 F5/3 D5 B4/2 C5/6 E5/6 C5/2 G4/2 E4/2 G4/3 F4 D4/2 C4/6",
      chords: "C/6 C/6 C/6 C/6 G7/6 G7/6 C/6 C/6 F/6 F/6 C/6 C/6 F/6 F/6 C/6 C/6 G7/6 G7/6 C/6 C/6 C/6 G7/6 C/6" },
    { name: "К Элизе", full: "Бетховен «К Элизе»", speed: 6, pat: "arp", step: 1,
      notes: "E5 D#5 E5 D#5 E5 B4 D5 C5 A4/2 r C4 E4 A4 B4/2 r E4 G#4 B4 C5/2 r E4 E5 D#5 E5 D#5 E5 B4 D5 C5 A4/2 r C4 E4 A4 B4/2 r E4 C5 B4 A4/4",
      chords: "r/8 Am/6 E/6 Am/6 r/6 Am/6 E/6 Am/4" },
    { name: "Цирк 🎪", full: "Фучик «Выход гладиаторов»", speed: 7.6, pat: "march", step: 2,
      notes: GL + "G5 r F5 F5 C#5/2 D5/2 G5 r F5 F5 C#5/2 D5/2 B4 C5 C#5 D5 D#5 E5 F5 F#5 G5 G#5 A5 B5 A5/2 G5/2 " + GL +
        "D5/2 D5 D5 A5/2 D5/2 D#5/2 D#5 D#5 A#5/4 B5 D6 C#6 C6 B5/2 A5/2 G5/6",
      chords: "C/8 C/8 C/8 C/8 G7/8 G7/8 G7/8 G7/8 C/8 C/8 C/8 C/8 D7/8 Eb/8 G/4 D7/4 G/6" }
  ];
  const STEP = { C: 0, "C#": 1, D: 2, "D#": 3, E: 4, F: 5, "F#": 6, G: 7, "G#": 8, A: 9, "A#": 10, B: 11, Bb: 10, Eb: 3 };
  const midi = (s) => { const m = s.match(/^([A-G]#?)(\d)$/); return 12 * (+m[2] + 1) + STEP[m[1]]; };
  // разобрать строку мелодии: [{t, d, m}]
  function parse(str) {
    let t = 0; const out = [];
    str.split(" ").forEach((w) => { if (!w) return; const [n, d] = w.split("/"), len = +(d || 1); if (n !== "r") out.push({ t, d: len, m: midi(n), hit: false }); t += len; });
    return { notes: out, len: t };
  }
  // аккомпанемент из названий аккордов
  function backing(song) {
    let t = 0; const out = [], s = song.step;
    song.chords.split(" ").forEach((w) => {
      const [n, d] = w.split("/"), len = +d, m = n.match(/^([A-G][b#]?)(m?)(7?)$/);
      if (n !== "r" && m) {
        const root = STEP[m[1]], third = root + (m[2] ? 3 : 4), bass = 36 + root, mid = (x) => 53 + ((x + 7) % 12); // аккорд — в середине клавиатуры, от фа до ми
        const ch = [root, third, root + 7].concat(m[3] ? [root + 10] : []).map((x) => mid(x));
        if (song.pat === "arp") [bass, bass + 7, bass + 12, third + 48].forEach((x, i) => { if (i * s < len) out.push({ t: t + i * s, ms: [x], v: 0.34, d: 3 }); });
        else {
          const beat = song.pat === "waltz" ? 3 : 2;
          for (let k = 0; k * s < len; k++) {
            if (k % beat === 0) out.push({ t: t + k * s, ms: [(k / beat) % 2 ? bass + (root > 4 ? -5 : 7) : bass], v: 0.42, d: 1 });
            else out.push({ t: t + k * s, ms: ch, v: 0.2, d: 0.6 });
          }
        }
      }
      t += len;
    });
    return out;
  }

  // ---------- Звук: струны считаем сами ----------
  const bufs = {}; let bus = null;
  function chain() {
    const a = snd.audio();
    if (!a || bus) return a;
    bus = a.createGain(); bus.gain.value = 0.9;
    // отзвук зала
    const n = Math.floor(a.sampleRate * 1.7), ir = a.createBuffer(2, n, a.sampleRate);
    for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); let lp = 0; for (let i = 0; i < n; i++) { const k = i / n; lp += (Math.random() * 2 - 1 - lp) * (0.55 - 0.42 * k); d[i] = lp * Math.pow(1 - k, 3.2); } }
    const rv = a.createConvolver(), wet = a.createGain();
    rv.buffer = ir; wet.gain.value = 0.2;
    bus.connect(snd.out); bus.connect(rv); rv.connect(wet); wet.connect(snd.out);
    return a;
  }
  // Одна нота: сумма обертонов, каждый гаснет со своей скоростью. Считается в отдельном потоке,
  // чтобы страница не дёргалась; если ноту нажали раньше, чем она готова, — берём упрощённую
  function synth(m, sr, maxN, maxT) {
    const f0 = 440 * Math.pow(2, (m - 69) / 12), T = Math.max(1.5, Math.min(5.2, 5.2 - (m - 40) * 0.07)), n = Math.floor(sr * Math.min(T, maxT));
    const B = 0.0003 * Math.pow(2, (m - 60) / 15), N = Math.min(maxN, Math.floor(9500 / f0)), out = [];
    let peak = 0;
    for (let c = 0; c < 2; c++) {
      const d = new Float32Array(n);
      for (let k = 1; k <= N; k++) {
        const f = k * f0 * Math.sqrt(1 + B * k * k); // струна жёсткая: обертоны чуть выше ровных
        const amp = (Math.abs(Math.sin(Math.PI * k * 0.122)) + 0.06) / Math.pow(k, 0.72 + (m - 48) * 0.012) * Math.exp(-k * 0.055);
        for (let s = 0; s < 2; s++) { // две струны на ноту: одна гаснет быстро, вторая долго поёт
          const w = 2 * Math.PI * f * (1 + (s ? 0.00035 : -0.0003) * (c ? 1.25 : 1)) / sr, tau = (T * (s ? 0.62 : 0.2)) / (1 + 0.3 * (k - 1)), r = Math.exp(-1 / (tau * sr));
          const A = amp * (s ? 0.42 : 0.75), ph = (k * 1.7 + c * 0.9 + s * 2.1) % 6.283, c1 = 2 * r * Math.cos(w), c2 = r * r;
          let y1 = A * Math.sin(ph), y2 = (A / r) * Math.sin(ph - w);
          const end = Math.min(n, Math.floor(tau * sr * 7));
          for (let i = 0; i < end; i++) { d[i] += y1; const y = c1 * y1 - c2 * y2; y2 = y1; y1 = y; }
        }
      }
      // молоточек и плавная атака
      let lp = 0;
      for (let i = 0, e = Math.floor(sr * 0.05); i < e; i++) { lp += (Math.random() * 2 - 1 - lp) * 0.22; d[i] = d[i] * (1 - Math.exp(-i / (sr * 0.0011))) + lp * 0.9 * Math.exp(-i / (sr * 0.008)); }
      for (let i = n - 2000; i < n; i++) d[i] *= (n - i) / 2000;
      for (let i = 0; i < sr * 0.2; i++) peak = Math.max(peak, Math.abs(d[i]));
      out.push(d);
    }
    for (const d of out) for (let i = 0; i < n; i++) d[i] *= 0.55 / peak;
    return out;
  }
  function toBuffer(pcm) { const a = chain(), b = a.createBuffer(2, pcm[0].length, a.sampleRate); b.copyToChannel(pcm[0], 0); b.copyToChannel(pcm[1], 1); return b; }
  let worker = null;
  const asked = {};
  try {
    worker = new Worker(URL.createObjectURL(new Blob([synth.toString() + ";onmessage=function(e){var r=synth(e.data[0],e.data[1],20,3.6);postMessage([e.data[0],r[0],r[1]],[r[0].buffer,r[1].buffer])}"], { type: "text/javascript" })));
    worker.onmessage = (e) => { bufs[e.data[0]] = toBuffer([e.data[1], e.data[2]]); };
    worker.onerror = () => { worker = null; };
  } catch (err) { worker = null; }
  g.stop = () => { if (worker) worker.terminate(); };
  // струны готовим заранее, начиная с нужных для мелодии
  function warm(list) {
    const a = chain(); if (!a) return;
    list.forEach((m) => { if (!bufs[m] && !asked[m] && worker) { asked[m] = 1; worker.postMessage([m, a.sampleRate]); } });
  }
  const quick = {};
  const string = (m) => bufs[m] || quick[m] || (quick[m] = toBuffer(synth(m, chain().sampleRate, 7, 1.3)));
  function strike(m, v, hold) {
    const a = chain(), b = a && string(m); if (!b) return null;
    const s = a.createBufferSource(), e = a.createGain(), t = a.currentTime;
    s.buffer = b; e.gain.value = v === undefined ? 0.8 : v;
    s.connect(e); e.connect(bus); s.start(t);
    const off = (at) => { e.gain.setTargetAtTime(0, at, 0.13); s.stop(at + 1); };
    if (hold) off(t + hold);
    return { off: () => off(a.currentTime) };
  }
  // ---------- Разметка ----------
  const KEYS = { KeyZ: 60, KeyS: 61, KeyX: 62, KeyD: 63, KeyC: 64, KeyV: 65, KeyG: 66, KeyB: 67, KeyH: 68, KeyN: 69, KeyJ: 70, KeyM: 71, Comma: 72, KeyL: 73, Period: 74, Semicolon: 75, Slash: 76,
    KeyQ: 72, Digit2: 73, KeyW: 74, Digit3: 75, KeyE: 76, KeyR: 77, Digit5: 78, KeyT: 79, Digit6: 80, KeyY: 81, Digit7: 82, KeyU: 83, KeyI: 84, Digit9: 85, KeyO: 86, Digit0: 87, KeyP: 88 };
  const LAT = "Z S X D C V G B H N J M Q 2 W 3 E R 5 T 6 Y 7 U I 9 O 0 P".split(" "), RUS = "Я Ы Ч В С М П И Р Т О Ь Й 2 Ц 3 У К 5 Е 6 Н 7 Г Ш 9 Щ 0 З".split(" ");
  const NAMES = ["до", "", "ре", "", "ми", "фа", "", "соль", "", "ля", "", "си"], isBlack = (m) => [1, 3, 6, 8, 10].indexOf(m % 12) > -1;

  const cv = g.canvas({ cls: "pn-cv" }), ctx = cv.ctx;
  const top = g.el("div", "pn-top");
  const side = g.el("div", "pn-side");
  const clown = g.el("button", "pn-clown", "");
  clown.setAttribute("aria-label", "Нажми клоуну на нос");
  const board = g.el("div", "pn-board"), keysEl = g.el("div", "pn-keys", "", board);
  g.el("div", "pn-brand", "Вадим &amp; Чихнята", board);

  let mood = "", moodT = 0;
  function face(m, sec) {
    moodT = sec || 0;
    if (mood === m) return;
    mood = m;
    clown.innerHTML = g.chih({ mood: m, hat: "clown", nose: "#d11a1a", noseR: 13, seed: 4, feet: false, extra: '<g stroke="#17151c" stroke-width="2.2"><path d="M100 170l-34 -13q-7 13 0 26z M100 170l34 -13q7 13 0 26z" fill="#d11a1a"/><circle cx="100" cy="170" r="7" fill="#f2f2f2"/></g>' });
  }
  face("smile");

  // песни сверху
  let song = null, mode = "free", pos = 0, next = 0, right = 0, wrong = 0, startT = 0, notes = [], acc = [], accI = 0, len = 0, ended = false;
  const chips = [g.btn("Свободно", () => choose(null), "pn-chip", top)];
  SONGS.forEach((s) => chips.push(g.btn(s.name, () => choose(s), "pn-chip", top)));
  const listen = g.btn("▶ Послушать", () => { if (mode === "auto") choose(song); else { start("auto"); } }, "pn-listen", side);

  const pads = [
    ["🤡", "Клаксон (пробел)", honk],
    ["🥁", "Ба-дум-тсс", () => { snd.tone({ f: 190, f2: 80, t: 0.18, v: 0.5 }); snd.tone({ f: 150, f2: 62, t: 0.22, v: 0.5, at: 0.19 }); snd.noise({ f: 7500, t: 1.1, v: 0.22, type: "highpass", at: 0.42 }); snd.noise({ f: 240, t: 0.05, v: 0.4, type: "lowpass", at: 0.42 }); g.after(0.42, () => { face("laugh", 1.4); shake = 1; }); }],
    ["👏", "Аплодисменты", claps],
    ["🎬", "Склейка", () => { snd.noise({ f: 3200, t: 0.04, v: 0.5, q: 2 }); snd.noise({ f: 1500, t: 0.06, v: 0.5, at: 0.07 }); g.stage.classList.remove("pn-cut"); void g.stage.offsetWidth; g.stage.classList.add("pn-cut"); face(g.pick(["wow", "cool", "love", "laugh"]), 1.3); }],
    ["⏺", "Записать", record]
  ];
  const padEls = pads.map((p) => { const b = g.el("button", "pn-pad", p[0], side); b.title = p[1]; b.setAttribute("aria-label", p[1]); g.on(b, "click", p[2]); return b; });
  function honk() {
    [0, 0.19].forEach((at) => { snd.tone({ f: 330, f2: 300, t: 0.16, v: 0.3, type: "sawtooth", lp: 1500, at, a: 0.012 }); snd.tone({ f: 334, f2: 296, t: 0.16, v: 0.2, type: "square", lp: 1100, at, a: 0.012 }); });
    face("wow", 0.5); clown.classList.remove("beep"); void clown.offsetWidth; clown.classList.add("beep");
  }
  g.on(clown, "click", honk);
  function claps() { for (let i = 0; i < 90; i++) { const at = Math.pow(Math.random(), 0.8) * 2.6; snd.noise({ f: rand(900, 2300), t: rand(0.02, 0.05), v: rand(0.05, 0.16) * (1 - at / 3.4), q: 1.4, at }); } face("love", 2.4); }

  // ---------- Клавиши ----------
  let lo = 60, hi = 88, whites = [], rects = {}, keyEls = {}, wW = 60, kH = 180, kx0 = 0, lane = 300; // lane — высота дорожки над клавишами
  function layout() {
    // на телефоне показываем только нужный кусок клавиатуры, чтобы клавиши были под палец
    const max = Math.floor(g.W / 36);
    lo = 60; hi = 88;
    if (max < 17) {
      let a = 60, b = 76;
      if (song) { a = Math.min(...notes.map((n) => n.m)); b = Math.max(...notes.map((n) => n.m)); }
      while (isBlack(a)) a--; while (isBlack(b)) b++;
      const cnt = () => { let c = 0; for (let m = a; m <= b; m++) if (!isBlack(m)) c++; return c; };
      while (cnt() < Math.min(max, 9)) { b++; while (isBlack(b)) b++; }
      lo = a; hi = b;
    }
    whites = []; for (let m = lo; m <= hi; m++) if (!isBlack(m)) whites.push(m);
    kH = clamp(g.H * (g.phone ? 0.3 : 0.34), 120, 210);
    board.style.height = kH + 26 + "px";
    const W = keysEl.clientWidth || g.W - 24; wW = W / whites.length;
    keysEl.innerHTML = ""; keyEls = {}; rects = {};
    whites.forEach((m, i) => { rects[m] = { x: i * wW, w: wW }; });
    for (let m = lo; m <= hi; m++) {
      const b = isBlack(m), e = document.createElement("div");
      if (b) rects[m] = { x: rects[m - 1].x + wW * 0.68, w: wW * 0.62 };
      e.className = b ? "pk b" : "pk";
      e.style.left = rects[m].x + "px"; e.style.width = rects[m].w + "px";
      const i = m - 60;
      e.innerHTML = g.touch ? (b ? "" : "<b>" + NAMES[m % 12] + "</b>") : LAT[i] ? "<b>" + LAT[i] + "</b>" + (LAT[i] !== RUS[i] ? "<small>" + RUS[i] + "</small>" : "") : "";
      keysEl.appendChild(e); keyEls[m] = e;
    }
    kx0 = keysEl.offsetLeft + board.offsetLeft; lane = board.offsetTop; // запоминаем: спрашивать у браузера каждый кадр дорого
    paintBack();
  }
  const kx = (m) => kx0 + rects[m].x;

  // ---------- Нажатия ----------
  const held = {}, sparks = [], trails = [];
  let shake = 0;
  function press(m, by) {
    if (held[m]) { held[m].n++; return; }
    held[m] = { n: 1, v: strike(m, by === "auto" ? 0.72 : 0.85) };
    if (keyEls[m]) { keyEls[m].classList.add("on"); }
    if (rec && by !== "auto") rec.push([m, g.t - recT, 0]);
    if (by !== "auto") {
      if (mode === "learn" && !ended) judge(m);
      else if (mode === "free") trails.push({ m, y: 0, len: 0, live: true });
    }
    if (rects[m]) for (let i = 0; i < 7; i++) sparks.push({ x: kx(m) + rects[m].w / 2, y: lane, vx: rand(-60, 60), vy: rand(-190, -60), life: 1, c: isBlack(m) ? "#ff4040" : "#ffffff" });
    bounce = 1;
  }
  function release(m) {
    const h = held[m]; if (!h || --h.n > 0) return;
    if (h.v) h.v.off(); delete held[m];
    if (keyEls[m]) keyEls[m].classList.remove("on");
    trails.forEach((t) => { if (t.m === m) t.live = false; });
    if (rec) for (let i = rec.length - 1; i >= 0; i--) if (rec[i][0] === m && !rec[i][2]) { rec[i][2] = g.t - recT - rec[i][1]; break; }
  }
  const downKeys = {};
  g.keys((e, down) => {
    if (e.code === "Space") { if (down && !e.repeat) honk(); return true; }
    const m = KEYS[e.code];
    if (!m) return false;
    if (down) { if (!e.repeat && !downKeys[e.code]) { downKeys[e.code] = m; press(m); } }
    else if (downKeys[e.code]) { release(downKeys[e.code]); delete downKeys[e.code]; }
    return true;
  });
  g.onHide = () => { Object.keys(downKeys).forEach((k) => { release(downKeys[k]); delete downKeys[k]; }); };
  const at = {};
  function under(p) {
    if (p.x < 0 || p.x >= keysEl.clientWidth || p.y < -10) return 0;
    if (p.y < keysEl.clientHeight * 0.62) for (let m = lo; m <= hi; m++) if (isBlack(m) && p.x >= rects[m].x && p.x < rects[m].x + rects[m].w) return m;
    return whites[Math.floor(p.x / wW)] || 0;
  }
  g.pointer(keysEl, {
    down: (p) => { const m = under(p); at[p.id] = m; if (m) press(m); },
    move: (p) => { const m = under(p); if (m !== at[p.id]) { if (at[p.id]) release(at[p.id]); at[p.id] = m; if (m) press(m); } },
    up: (p) => { if (at[p.id]) release(at[p.id]); delete at[p.id]; }
  });

  // ---------- Мелодии с подсказками ----------
  function choose(s) {
    song = s;
    chips.forEach((c, i) => c.classList.toggle("on", s ? SONGS[i - 1] === s : i === 0));
    start(s ? "learn" : "free");
    if (s) g.toast(g.touch ? "Нажимай клавиши, на которые падают ноты" : "Жми буквы на падающих нотах. Мелодия подождёт", 3);
  }
  function start(m) {
    g.closeScreen();
    mode = m; ended = false; pos = -3; next = 0; right = 0; wrong = 0; accI = 0; startT = 0; trails.length = 0;
    if (song) { const p = parse(song.notes); notes = p.notes; len = p.len; acc = backing(song); warm(notes.map((n) => n.m)); warm(acc.reduce((a, b) => a.concat(b.ms), [])); }
    else { notes = []; acc = []; len = 0; }
    listen.hidden = !song;
    listen.innerHTML = mode === "auto" ? "■ Играть самому" : "▶ Послушать";
    layout();
    warm(whites); for (let k = lo; k <= hi; k++) warm([k]);
  }
  function judge(m) {
    const n = notes[next];
    if (!n) return;
    if (!startT) startT = g.t;
    if (n.m === m && n.t - pos < 3.2) {
      n.hit = true; n.at = g.t; right++; next++; pos = Math.max(pos, n.t);
      if (right % 12 === 0) face(g.pick(["laugh", "love", "cool"]), 1.2);
      if (next >= notes.length) finish();
    } else { wrong++; face("wow", 0.4); if (keyEls[m]) { keyEls[m].classList.add("bad"); g.after(0.18, () => keyEls[m] && keyEls[m].classList.remove("bad")); } }
  }
  function finish() {
    ended = true;
    const pc = Math.round((right / Math.max(1, right + wrong)) * 100), sec = Math.round(g.t - startT), r = g.record("song:" + song.name, pc);
    g.after(0.9, () => { claps(); g.party(undefined, undefined, 90, ["🌹", "🌹", "👏", "🎹", "🤡"]); });
    g.after(1.6, () => g.screen({
      top: '<div style="width:120px;margin:0 auto 6px">' + g.chih({ mood: pc > 80 ? "love" : "laugh", hat: "clown", nose: "#d11a1a", noseR: 13, seed: 4 }) + "</div>",
      title: pc >= 95 ? "Браво, маэстро!" : pc >= 75 ? "Зал аплодирует!" : "Цирк в восторге!",
      text: "«" + song.full + "» сыграна до конца.",
      stats: [[pc + "%", "точность"], [notes.length, "нот"], [Math.floor(sec / 60) + ":" + String(sec % 60).padStart(2, "0"), "время"]], fresh: r.isNew && pc < 100,
      buttons: [["Ещё раз", () => start("learn"), "main"], ["Послушать", () => start("auto")], ["Свободная игра", () => choose(null)]]
    }));
  }

  // ---------- Запись ----------
  let rec = null, recT = 0, take = null, playT = null, playI = 0;
  function record() {
    const b = padEls[4];
    if (rec) {
      const r = rec.map((x) => [x[0], x[1], x[2] || 0.3]); rec = null; b.classList.remove("rec"); b.textContent = "⏺";
      if (!r.length) { g.toast("Ни одной ноты. Нажми ⏺ и сыграй что-нибудь"); return; }
      const t0 = r[0][1]; take = r.map((x) => [x[0], x[1] - t0, x[2]]);
      showTake("Записано, маэстро!", "Нот: " + take.length + ". Послушай, что вышло, или отправь другу: по ссылке мелодия сыграет сама.");
    } else { choose(null); rec = []; recT = g.t; b.classList.add("rec"); b.textContent = "⏹"; g.toast("Запись пошла. Играй, потом нажми ⏹"); }
  }
  function showTake(title, text) {
    g.screen({ title, text, buttons: [
      ["▶ Слушать", () => { playT = 0; playI = 0; }, "main"],
      ["Отправить другу", async () => { const r = await g.link("melody", take.slice(0, 260).map((x) => x[0].toString(36).padStart(2, "0") + Math.round(x[1] * 50).toString(36).padStart(3, "0") + Math.min(1295, Math.round(x[2] * 50)).toString(36).padStart(2, "0")).join(""), "Я сыграл тебе мелодию на пианино"); if (r === "copied") g.toast("Ссылка скопирована, отправь её другу"); }, "", "keep"],
      ["Записать заново", record], ["Закрыть", () => {}]
    ] });
  }

  // ---------- Сцена ----------
  let back = null, bounce = 0;
  function paintBack() {
    const W = cv.w, H = cv.h; if (!W) return;
    back = document.createElement("canvas"); back.width = cv.el.width; back.height = cv.el.height;
    const c = back.getContext("2d"); c.scale(cv.dpr, cv.dpr);
    const bg = c.createRadialGradient(W / 2, H * 0.1, 20, W / 2, H * 0.35, W * 0.7);
    bg.addColorStop(0, "#3b2222"); bg.addColorStop(0.5, "#170c0d"); bg.addColorStop(1, "#050304");
    c.fillStyle = bg; c.fillRect(0, 0, W, H);
    // лучи прожекторов
    c.globalCompositeOperation = "lighter";
    [[0.2, 0.42], [0.8, 0.58], [0.5, 0.5]].forEach((q) => { const l = c.createLinearGradient(W * q[0], -10, W * q[1], H); l.addColorStop(0, "rgba(255,236,200,.22)"); l.addColorStop(1, "rgba(255,236,200,0)"); c.fillStyle = l; c.beginPath(); c.moveTo(W * q[0] - 8, -10); c.lineTo(W * q[0] + 8, -10); c.lineTo(W * q[1] + W * 0.17, H); c.lineTo(W * q[1] - W * 0.17, H); c.fill(); });
    c.globalCompositeOperation = "source-over";
    // бархатный занавес
    const cw = Math.min(150, W * 0.13);
    for (let s = 0; s < 2; s++) {
      c.save(); if (s) { c.translate(W, 0); c.scale(-1, 1); }
      for (let i = 0; i < 5; i++) {
        const x0 = (cw / 5) * i, w = cw / 5 + 1, k = c.createLinearGradient(x0, 0, x0 + w, 0);
        k.addColorStop(0, "#3d0509"); k.addColorStop(0.35, "#c01522"); k.addColorStop(0.6, "#8d0d18"); k.addColorStop(1, "#2c0306");
        c.fillStyle = k; c.beginPath(); c.moveTo(x0, 0); c.lineTo(x0 + w, 0);
        c.quadraticCurveTo(x0 + w * 1.1, H * 0.35, x0 * 0.62 + w * 0.6, H * 0.8); c.lineTo(x0 * 0.62, H * 0.8); c.quadraticCurveTo(x0 * 1.05, H * 0.35, x0, 0); c.fill();
      }
      c.restore();
    }
    const n = Math.max(5, Math.round(W / 130)), sw = W / n;
    for (let i = 0; i < n; i++) {
      const x = i * sw, k = c.createLinearGradient(0, 0, 0, 46);
      k.addColorStop(0, "#7a0b15"); k.addColorStop(0.8, "#c91a28"); k.addColorStop(1, "#6d0912");
      c.fillStyle = k; c.beginPath(); c.moveTo(x, 0); c.lineTo(x + sw, 0); c.quadraticCurveTo(x + sw, 14, x + sw / 2, 34); c.quadraticCurveTo(x, 14, x, 0); c.fill();
      c.strokeStyle = "#e8b64c"; c.lineWidth = 2.5; c.beginPath(); c.moveTo(x, 4); c.quadraticCurveTo(x, 16, x + sw / 2, 35); c.quadraticCurveTo(x + sw, 16, x + sw, 4); c.stroke();
    }
  }
  const rr = (x, y, w, h, r) => { ctx.beginPath(); if (ctx.roundRect) ctx.roundRect(x, y, w, h, r); else ctx.rect(x, y, w, h); };

  g.onResize(() => { if (whites.length) layout(); });
  g.loop((dt) => {
    // ход мелодии: ждёт, пока сыграют нужную ноту
    if (song && !ended) {
      const was = pos, lim = mode === "learn" && notes[next] ? notes[next].t : 1e9;
      pos = Math.min(lim, pos + dt * song.speed * (mode === "learn" && !startT && pos >= -0.01 ? 0 : 1));
      while (accI < acc.length && acc[accI].t <= pos + 0.001) { const a = acc[accI++]; if (a.t > was - 6) a.ms.forEach((m) => strike(m, a.v, (a.d * 1.6) / song.speed + 0.12)); }
      if (mode === "auto") {
        while (notes[next] && notes[next].t <= pos) { const n = notes[next++]; n.hit = true; n.at = g.t; press(n.m, "auto"); g.after(Math.max(0.07, (n.d * 0.86) / song.speed), () => release(n.m)); }
        if (pos > len + 4) { ended = true; claps(); g.after(2.4, () => { if (mode === "auto" && song) start("learn"); }); }
      }
      if (mode === "learn") for (const k in keyEls) keyEls[k].classList.toggle("hint", !!notes[next] && +k === notes[next].m && pos >= notes[next].t - 1.2);
    }
    if (playT !== null && take) {
      playT += dt;
      while (take[playI] && take[playI][1] <= playT) { const x = take[playI++]; press(x[0], "auto"); trails.push({ m: x[0], y: 0, len: 0, live: true }); g.after(Math.max(0.08, x[2]), () => release(x[0])); }
      if (!take[playI]) { playT = null; g.after(1.6, () => { if (take) showTake("Вот такая мелодия", "Можно отправить её другу или сыграть новую."); }); }
    }
    if (moodT > 0 && (moodT -= dt) <= 0) face("smile");
    bounce = Math.max(0, bounce - dt * 5); shake = Math.max(0, shake - dt * 3);
    clown.style.transform = "translateY(" + (-9 * Math.sin(bounce * 3.14)).toFixed(1) + "px) rotate(" + (Math.sin(g.t * 26) * 7 * shake).toFixed(1) + "deg)";

    const W = cv.w, H = lane;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    if (back) ctx.drawImage(back, 0, 0); else ctx.clearRect(0, 0, cv.el.width, cv.el.height);
    ctx.setTransform(cv.dpr, 0, 0, cv.dpr, 0, 0);
    // дорожки над чёрными клавишами
    if (rects[lo]) for (let m = lo; m <= hi; m++) if (isBlack(m)) { ctx.fillStyle = "rgba(255,255,255,.028)"; ctx.fillRect(kx(m), 0, rects[m].w, H); }
    const px = (H - 40) / (song ? Math.max(8, song.speed * 2.3) : 10);
    if (song) for (const n of notes) {
      if (n.hit && g.t - n.at > 0.35) continue;
      if (!rects[n.m]) continue;
      const y1 = H - (n.t - pos) * px, y0 = y1 - Math.max(16, n.d * px - 5);
      if (y1 < -4 || y0 > H + 4) continue;
      const r = rects[n.m], x = kx(n.m) + 2, w = r.w - 4, b = isBlack(n.m), cur = notes[next] === n && mode === "learn", a = n.hit ? 1 - (g.t - n.at) / 0.35 : clamp((y1 - 78) / 50, 0, 1); // под меню ноты только проявляются
      ctx.globalAlpha = clamp(a, 0, 1);
      const k = ctx.createLinearGradient(x, 0, x + w, 0);
      if (b) { k.addColorStop(0, "#ff5a5a"); k.addColorStop(1, "#b30f16"); } else { k.addColorStop(0, "#ffffff"); k.addColorStop(1, "#c9c9d2"); }
      if (cur || n.hit) { ctx.shadowColor = b ? "#ff3030" : "#ffe9b0"; ctx.shadowBlur = 20; }
      ctx.fillStyle = k; rr(x, Math.min(y0, y1 - 14), w, Math.max(14, y1 - y0), 6); ctx.fill();
      ctx.shadowBlur = 0;
      const lab = g.touch ? NAMES[n.m % 12] || NAMES[(n.m - 1) % 12] + "♯" : LAT[n.m - 60];
      if (lab && w > 14) { ctx.fillStyle = b ? "#fff" : "#131313"; ctx.font = "800 " + Math.min(17, w * (g.touch ? 0.36 : 0.44)) + "px Montserrat, sans-serif"; ctx.textAlign = "center"; ctx.textBaseline = "alphabetic"; ctx.fillText(lab, x + w / 2, y1 - 7); }
      ctx.globalAlpha = 1;
    }
    // свободная игра: ленты улетают вверх
    for (let i = trails.length - 1; i >= 0; i--) {
      const t = trails[i], v = 150 * dt;
      if (t.live) t.len += v; else t.y += v;
      if (H - t.y - t.len < -40 && !t.live) { trails.splice(i, 1); continue; }
      if (!rects[t.m]) continue;
      const x = kx(t.m) + 3, w = rects[t.m].w - 6, y = H - t.y - t.len, k = ctx.createLinearGradient(0, y, 0, y + t.len + 1);
      const c = isBlack(t.m) ? "255,64,64" : "255,255,255";
      k.addColorStop(0, "rgba(" + c + ",.12)"); k.addColorStop(1, "rgba(" + c + ",.85)");
      ctx.fillStyle = k; rr(x, y, w, Math.max(4, t.len), 6); ctx.fill();
    }
    // светящаяся линия над клавишами
    const gl = ctx.createLinearGradient(0, H - 16, 0, H); gl.addColorStop(0, "rgba(209,26,26,0)"); gl.addColorStop(1, "rgba(209,26,26,.55)");
    ctx.fillStyle = gl; ctx.fillRect(0, H - 16, W, 16);
    ctx.globalCompositeOperation = "lighter";
    for (let i = sparks.length - 1; i >= 0; i--) {
      const s = sparks[i]; s.life -= dt * 2.4; if (s.life <= 0) { sparks.splice(i, 1); continue; }
      s.x += s.vx * dt; s.y += s.vy * dt; s.vy += 360 * dt;
      ctx.globalAlpha = s.life; ctx.fillStyle = s.c; ctx.beginPath(); ctx.arc(s.x, s.y, 2.2 * s.life + 0.4, 0, 6.3); ctx.fill();
    }
    ctx.globalAlpha = 1; ctx.globalCompositeOperation = "source-over";
  });

  // ---------- Старт ----------
  g.music(false); // песню страницы — на паузу, играем сами
  const gift = g.fromLink("melody");
  if (gift && gift.length >= 7) {
    take = []; for (let i = 0; i + 7 <= gift.length && take.length < 400; i += 7) take.push([parseInt(gift.substr(i, 2), 36), parseInt(gift.substr(i + 2, 3), 36) / 50, parseInt(gift.substr(i + 5, 2), 36) / 50]);
    take = take.filter((x) => x[0] >= 60 && x[0] <= 88 && x[1] >= 0);
    choose(null); warm(take.map((x) => x[0]));
    showTake("Тебе сыграли мелодию!", "Друг записал её на этом пианино специально для тебя.");
  } else choose(SONGS[0]);
  g.debug = { get s() { return { mode, pos, next, right, wrong, ended, notes, lo, hi, ready: Object.keys(bufs).length }; }, press, release, SONGS, choose, start, parse, backing };
});
