// ============================================================
// Лера: «Ритм-стрим». Лера играет в ритм-игру в прямом эфире:
// нотки едут по четырём дорожкам, нажимать надо в такт.
//
// Песни:
//   1) TUNES — три мелодии, которые игра исполняет сама (звук считается на месте);
//   2) все песни из friends/lera/data.js: игра слушает файл, находит в нём ритм
//      и сама расставляет нотки. Добавишь песню на страницу — она появится и здесь.
// Настроить: LEVEL — сложность (nps — ноток в секунду, trav — сколько секунд нотка едет).
// ============================================================
Games.add("lera-ritm", function (g) {
  "use strict";
  const { snd, el, btn, rand, irand, pick, clamp, lerp, esc, num } = g, TAU = Math.PI * 2, stage = g.stage;
  const LEVEL = {
    easy: { name: "Спокойно", nps: 1.15, gap: 0.5, trav: 2.3, hold: 0.3, dbl: 0, win: 1.25 },
    mid: { name: "Бодро", nps: 1.9, gap: 0.3, trav: 1.8, hold: 0.22, dbl: 0.07, win: 1 },
    hard: { name: "Жёстко", nps: 3, gap: 0.17, trav: 1.35, hold: 0.16, dbl: 0.14, win: 0.9 }
  };
  const CUT = 80; // длинные песни режем до самых ярких 80 секунд
  const COLOR = ["#ff5fc4", "#a97bff", "#4fd0ff", "#ffb74f"], KEY = [["KeyD", "Digit1"], ["KeyF", "Digit2"], ["KeyJ", "Digit3"], ["KeyK", "Digit4"]], CAP = ["D", "F", "J", "K"];
  const wait = el("div", "g-load", "Настраиваю звук…");

  // ---------- Чат ----------
  const INK = { vadim: "#ff8a7a", zukha: "#4be3a0", lili: "#ffb45e", slava: "#5ee7ff", anton: "#7dffb0", ira: "#ff7f9c", katya: "#ff8fc7", katyusha: "#ffc2d0", lena: "#ffe14d", lyokha: "#7fb2ff", vadik: "#ffcf5a", mirali: "#ffd76a" };
  const NAME = { mirali: "Мирали" }; (window.FRIENDS || []).forEach((f) => { NAME[f.slug] = f.name; });
  const NICK = ["мандаринка", "оливье_фан", "чихнёнок_67", "варежка", "сосулька", "плед_и_чай", "кот_учёный", "фантик", "салют22", "полярник"];
  const SAY = {
    idle: ["какой трек!", "привет, чат!", "звук супер", "вайб 10 из 10", "🎧🎧🎧", "сижу качаю головой", "Лера, привет!", "громче!", "❤️❤️❤️"],
    good: ["вот это руки!", "в самый бит!", "🔥🔥🔥", "как она это делает", "ровненько", "красота", "чистенько", "ещё! ещё!"],
    miss: ["ой", "бывает!", "соберись, мы верим", "кот толкнул руку", "лаги, точно лаги", "ничего, дальше красиво"],
    fever: ["СУПЕРЧАТ!!!", "🔥🔥🔥🔥🔥", "Я КРИЧУ", "СКОРОСТЬ СВЕТА", "ЛЕРА ТОП", "💜💜💜💜"]
  };
  const PAL = {
    vadim: "Это пойдёт в нарезку!", zukha: "Ставлю всё на фулл-комбо", lili: "Рисую этот момент", slava: "Читы? Нет, скилл", anton: "Ноль багов на дорожке", ira: "Спинку ровно, солнце 💅", katya: "И маникюр цел!",
    katyusha: "Ты умничка!", lena: "SIX SEVEN COMBO 😭", lyokha: "Пинг идеальный", vadik: "Йоу, какой флоу!", mirali: "Сервер качает вместе с вами"
  };
  const DON = [["zukha", 777], ["slava", 1337], ["lili", 500], ["ira", 1000], ["anton", 404], ["katyusha", 200], ["lena", 67], ["katya", 555], ["vadim", 300], ["lyokha", 220], ["vadik", 808], ["mirali", 2027]];

  // ============================================================
  // Свои мелодии: "C#5/2" — нота, октава, длина в долях unit
  // ============================================================
  const YOLKA = "C4 A4 A4 G4 A4 F4 C4 C4 C4 A4 A4 G4 D5 C5/3 C5 D4 D4 A#4 A#4 A4 G4 F4 C4 A4 A4 G4 A4 F4/3 C5 D4 D4 A#4 A#4 A4 G4 F4 C4 A4 A4 G4 A4 F4/3 ";
  const JB = "E4/2 E4/2 E4/4 E4/2 E4/2 E4/4 E4/2 G4/2 C4/3 D4 E4/8 F4/2 F4/2 F4/3 F4 F4/2 E4/2 E4/2 E4 E4 ";
  const NIGHT = "A4/2 C5 E5 D5/2 C5 D5 E5/3 C5 A4/4 G4/2 C5 E5 G5/2 E5 D5 D5/3 B4 G4/4 ", NIGHT2 = "E5 E5 r E5 D5 C5 A4/2 C5 C5 r C5 A4 C5 F5/2 E5 E5 r G5 E5 D5 C5/2 D5/2 B4/2 D5/4 ";
  const TUNES = [
    { id: "yolka", title: "В лесу родилась ёлочка", artist: "клубный ремикс", bpm: 108, unit: 1, times: 2, notes: YOLKA, chords: "r/1 F/4 F/4 F/2 Gm/2 F/4 Bb/4 F/4 F/2 C7/2 F/4 Bb/4 F/4 F/2 C7/2 F/3 ", tone: "bell" },
    { id: "jingle", title: "Jingle Bells", artist: "бодрая версия", bpm: 126, unit: 0.5, times: 2, notes: JB + "E4/2 D4/2 D4/2 E4/2 D4/4 G4/4 " + JB + "G4/2 G4/2 F4/2 D4/2 C4/8 ", chords: "C/8 C/8 C/8 C/8 F/8 C/8 D7/8 G7/8 C/8 C/8 C/8 C/8 F/8 C/8 G7/8 C/8 ", tone: "pluck" },
    { id: "night", title: "Ночной эфир", artist: "музыка этой игры", bpm: 118, unit: 0.5, times: 2, notes: NIGHT + NIGHT + NIGHT2 + NIGHT2, chords: "Am/8 F/8 C/8 G/8 Am/8 F/8 C/8 G/8 Am/8 F/8 C/8 G/8 Am/8 F/8 C/8 G/8 ", tone: "saw" }
  ];
  const STEP = { C: 0, "C#": 1, D: 2, "D#": 3, E: 4, F: 5, "F#": 6, G: 7, "G#": 8, A: 9, "A#": 10, B: 11, Bb: 10, Eb: 3 };
  const words = (s, fn) => { let t = 0; s.trim().split(/\s+/).forEach((w) => { const [n, d] = w.split("/"), len = +(d || 1); if (n !== "r") fn(n, t, len); t += len; }); return t; };
  const hz = (m) => 440 * Math.pow(2, (m - 69) / 12);

  async function render(q) { // мелодия → готовый звук и точные времена ноток
    const beat = 60 / q.bpm, u = beat * q.unit, intro = beat * 4, notes = [], chords = []; let len = 0;
    for (let k = 0; k < q.times; k++) {
      const t0 = intro + len * u; let a = words(q.notes, (n, t, d) => { const m = n.match(/^([A-G]#?)(\d)$/); notes.push({ t: t0 + t * u, d: d * u, m: 12 * (+m[2] + 1) + STEP[m[1]], round: k }); });
      words(q.chords, (n, t, d) => { const m = n.match(/^([A-G][b#]?)(m?)(7?)$/); if (m) chords.push({ t: t0 + t * u, d: d * u, r: STEP[m[1]], n: [0, m[2] ? 3 : 4, 7].concat(m[3] ? [10] : []) }); });
      len += Math.ceil((a * q.unit) / 4 - 0.01) * 4 / q.unit;
    }
    // Звук считаем сами: каждый удар и ноту один раз, потом складываем готовые кусочки на свои места
    const end = intro + len * u, dur = end + 2, R = 44100, N = Math.ceil(dur * R), bus = () => [new Float32Array(N), new Float32Array(N)], drums = bus(), low = bus(), lead = bus(), made = {};
    const once = (k, fn) => made[k] || (made[k] = fn()), sec = (d) => new Float32Array(Math.ceil(d * R)), put = (b, s, t, v, pan) => { const i0 = Math.round(t * R), a = v * (1 - Math.max(0, pan || 0)), z = v * (1 + Math.min(0, pan || 0)), n = Math.min(s.length, N - i0); for (let i = 0; i < n; i++) { b[0][i0 + i] += s[i] * a; b[1][i0 + i] += s[i] * z; } };
    // нота: сумма гармоник [номер, громкость, как быстро гаснет]
    const note = (f, d, harm, att) => { const s = sec(d), A = (att || 0.004) * R, tail = Math.min(s.length, 0.02 * R); harm.forEach((h) => { const w = (TAU * f * h[0]) / R; if (f * h[0] > 15000) return; const k = Math.exp(-h[2] / R), c2 = 2 * Math.cos(w); let y1 = -Math.sin(w), y0 = 0, e = h[1]; for (let i = 0; i < s.length; i++) { s[i] += y0 * e; e *= k; const y = c2 * y0 - y1; y1 = y0; y0 = y; } }); for (let i = 0; i < A; i++) s[i] *= i / A; for (let i = 0; i < tail; i++) s[s.length - 1 - i] *= i / tail; return s; };
    const saw = (n, g0, k, dk) => Array.from({ length: n }, (_, i) => [i + 1, g0 / (i + 1), k + i * dk]);
    const hiss = (f, q, d) => { const s = sec(d), w = (TAU * f) / R, al = Math.sin(w) / (2 * q), a0 = 1 + al; let x1 = 0, x2 = 0, y1 = 0, y2 = 0; for (let i = 0; i < s.length; i++) { const x = Math.random() * 2 - 1, y = (al * (x - x2) + 2 * Math.cos(w) * y1 - (1 - al) * y2) / a0; x2 = x1; x1 = x; y2 = y1; y1 = y; s[i] = y * Math.exp((-5.5 * i) / s.length); } return s; };
    const kick = () => { const s = sec(0.28); let p = 0; for (let i = 0; i < s.length; i++) { const t = i / R; p += (TAU * (44 + 110 * Math.exp(-t * 34))) / R; s[i] = Math.sin(p) * Math.exp(-t * 13); } return s; };
    const half = intro + (len * u) / q.times, duck = new Float32Array(N).fill(1);
    for (let i = 0, t = 0; t < end - 0.01; i++, t = i * beat) {
      if (i >= 2) { put(drums, once("kick", kick), t, 0.8); const i0 = Math.round(t * R), n = Math.round(beat * 0.7 * R); for (let j = 0; j < n && i0 + j < N; j++) duck[i0 + j] = 0.35 + (0.65 * j) / n; }
      if (i % 2) { put(drums, once("clap", () => hiss(1900, 0.8, 0.2)), t, 0.85); put(drums, once("snap", () => hiss(6500, 0.7, 0.1)), t, 0.3); }
      put(drums, once("hat", () => hiss(9500, 1, 0.07)), t + beat / 2, 0.42, 0.2); for (let k = 0; k < 2; k++) put(drums, once("bell", () => hiss(6900, 5, 0.09)), t + (k * beat) / 2, 0.42, -0.3); // бубенцы
      if (t >= half) for (const k of [0.25, 0.75]) put(drums, once("tick", () => hiss(10500, 1.4, 0.035)), t + beat * k, 0.3, 0.35);
    }
    for (let i = 0; i < 4; i++) put(drums, note(i === 3 ? 1568 : 1175, 0.12, [[1, 1, 24], [3, 0.2, 40]]), i * beat, 0.16);
    await nap();
    chords.forEach((h) => {
      for (let k = 0; k * beat < h.d - 0.02; k++) { const t = h.t + k * beat, b = 36 + h.r + (k % 2 && h.r < 6 ? 12 : 0); put(low, once("b" + b, () => note(hz(b), beat * 0.9, [[1, 0.9, 2], [2, 0.4, 4], [3, 0.22, 6], [4, 0.1, 8], [5, 0.06, 9]])), t, 0.4); h.n.forEach((s, j) => { const m = 55 + ((h.r + s + 5) % 12); [-1, 1].forEach((d) => put(low, once("c" + m + d, () => note(hz(m) * (1 + d * 0.0035), beat * 0.55, saw(10, 1, 4, 1.6))), t + beat / 2, 0.075, d * 0.5 + (j - 1) * 0.1)); }); }
    });
    await nap();
    const TONE = { bell: [[1, 0.5, 3], [0.5, 1, 2.4], [3, 0.24, 9], [4.2, 0.09, 14]], pluck: [[0.5, 0.7, 3], [1, 0.6, 3.4], [1.5, 0.2, 6], [2.5, 0.12, 9], [3.5, 0.07, 12]], saw: saw(14, 0.8, 1.6, 0.8) }[q.tone];
    notes.forEach((n) => { const d = clamp(n.d * 1.15, 0.3, 1.9), f = hz(n.m + (q.tone === "saw" ? 0 : 12)), id = n.m + ":" + d.toFixed(2); put(lead, once(id, () => note(f, d, TONE)), n.t, 0.3); if (q.tone === "saw") put(lead, once("d" + id, () => note(f * 1.004, d, TONE)), n.t, 0.24, 0.4); if (n.round) put(lead, once("o" + n.m, () => note(hz(n.m + 24), 0.35, [[1, 1, 9]])), n.t, 0.07, -0.4); });
    const buffer = snd.audio().createBuffer(2, N, R), ed = Math.round(beat * 0.75 * R);
    for (let ch = 0; ch < 2; ch++) { const a = lead[ch], o = buffer.getChannelData(ch), dr = drums[ch], lw = low[ch], ec = new Float32Array(N); for (let i = ed; i < N; i++) ec[i] = (a[i - ed] + ec[i - ed]) * 0.32; for (let i = 0; i < N; i++) o[i] = Math.tanh((dr[i] + lw[i] * duck[i] + a[i] + ec[i]) * 0.95) * 0.82; await nap(); }
    const lo = Math.min(...notes.map((n) => n.m)), hi = Math.max(...notes.map((n) => n.m));
    const cand = notes.map((n) => { const b = (n.t / beat) % 1, on = b < 0.05 || b > 0.95; return { t: n.t, s: (on ? 1 : 0.6) + n.d * 0.2, c: (n.m - lo) / (hi - lo || 1), d: n.d > 1 ? n.d - 0.12 : 0 }; });
    return { buffer, cand, beat, off: 0, dur: end };
  }

  // ============================================================
  // Чужая песня: где в ней удары?
  // ============================================================
  const nap = () => new Promise((ok) => setTimeout(ok, 0));
  async function listen(buf, say) {
    const step = Math.max(1, Math.round(buf.sampleRate / 11025)), sr = buf.sampleRate / step, L = buf.getChannelData(0), Q = buf.numberOfChannels > 1 ? buf.getChannelData(1) : L, n = Math.floor(L.length / step), x = new Float32Array(n);
    for (let i = 0; i < n; i++) { let a = 0; for (let k = 0; k < step; k++) a += L[i * step + k] + Q[i * step + k]; x[i] = a / (2 * step); }
    // спектр: окно 512, шаг 128 (около 12 мс)
    const N = 512, H = 128, F = Math.max(1, Math.floor((n - N) / H)), win = new Float32Array(N), rev = new Uint16Array(N), cs = new Float32Array(N / 2), sn = new Float32Array(N / 2);
    for (let i = 0; i < N; i++) { win[i] = 0.5 - 0.5 * Math.cos((TAU * i) / N); let r = 0; for (let b = 0; b < 9; b++) if (i & (1 << b)) r |= 1 << (8 - b); rev[i] = r; }
    for (let i = 0; i < N / 2; i++) { cs[i] = Math.cos((TAU * i) / N); sn[i] = -Math.sin((TAU * i) / N); }
    const re = new Float32Array(N), im = new Float32Array(N); let was = new Float32Array(N / 2), cur = new Float32Array(N / 2); const flux = new Float32Array(F), cen = new Float32Array(F), pow = new Float32Array(F);
    for (let f = 0; f < F; f++) {
      if (f % 1500 === 0) { say(f / F); await nap(); if (!g.alive) return null; }
      for (let i = 0; i < N; i++) { re[rev[i]] = x[f * H + i] * win[i]; im[i] = 0; }
      for (let s = 2; s <= N; s <<= 1) { const h = s >> 1, m = N / s; for (let i = 0; i < N; i += s) for (let k = 0; k < h; k++) { const a = i + k, b = a + h, w = k * m, tr = re[b] * cs[w] - im[b] * sn[w], ti = re[b] * sn[w] + im[b] * cs[w]; re[b] = re[a] - tr; im[b] = im[a] - ti; re[a] += tr; im[a] += ti; } }
      let sum = 0, up = 0, cw = 0, e = 0; for (let i = 1; i < N / 2; i++) { const m = Math.log(1 + 30 * Math.hypot(re[i], im[i])), d = m - was[i]; cur[i] = m; e += m; if (d > 0) { const w = i < 12 ? 2.2 : 1; up += d * w; sum += d; cw += d * Math.log(i + 1); } }
      flux[f] = f ? up : 0; cen[f] = sum ? cw / sum : 0; pow[f] = e; const z = was; was = cur; cur = z;
    }
    // ударом считаем то, что заметно выше соседей
    const fr = sr / H, W = Math.round(fr * 0.6), nov = new Float32Array(F); let run = 0; const pre = new Float32Array(F + 1); for (let i = 0; i < F; i++) { run += flux[i]; pre[i + 1] = run; }
    let top = 0; for (let i = 0; i < F; i++) { const a = Math.max(0, i - W), b = Math.min(F, i + W); nov[i] = Math.max(0, flux[i] - (pre[b] - pre[a]) / (b - a)); if (nov[i] > top) top = nov[i]; }
    const at = (i) => (i * H + N / 2) / sr;
    // темп: насколько песня похожа сама на себя со сдвигом
    let bestL = 0, bestV = -1; const AC = (l) => { let s = 0; const a = Math.floor(l), k = l - a; for (let i = 0; i + a + 1 < F; i += 1) s += nov[i] * (nov[i + a] * (1 - k) + nov[i + a + 1] * k); return s / (F - a); };
    for (let l = 0.32 * fr; l < 0.95 * fr; l += 0.5) { const sec = l / fr, v = (AC(l) + 0.5 * AC(l * 2) + 0.25 * AC(l * 4)) * Math.exp(-0.5 * Math.pow(Math.log2(sec / 0.52) / 0.7, 2)); if (v > bestV) { bestV = v; bestL = l; } }
    await nap();
    // цепочка ударов: каждый следующий — примерно через один шаг темпа
    const D = new Float32Array(F), from = new Int32Array(F).fill(-1), a0 = Math.round(bestL * 0.5), a1 = Math.round(bestL * 2); let mean = 0; for (let i = 0; i < F; i++) mean += nov[i]; mean = mean / F || 1;
    for (let i = 0; i < F; i++) { let bv = 0, bi = -1; for (let k = a0; k <= a1 && k <= i; k++) { const q = Math.log(k / bestL), v = D[i - k] - 90 * q * q; if (v > bv) { bv = v; bi = i - k; } } D[i] = nov[i] / mean + bv; from[i] = bi; }
    let e = F - 1; for (let i = Math.max(0, F - a1); i < F; i++) if (D[i] > D[e]) e = i; const beats = []; while (e >= 0) { beats.push(e); e = from[e]; } beats.reverse();
    const beat = bestL / fr, cand = [];
    for (let i = 0; i + 1 < beats.length; i++) for (let k = 0; k < 4; k++) {
      const c = beats[i] + ((beats[i + 1] - beats[i]) * k) / 4, r = Math.round(0.045 * fr); let bi = Math.round(c), v = 0; for (let j = Math.max(0, Math.round(c) - r); j <= Math.min(F - 1, Math.round(c) + r); j++) if (nov[j] > v) { v = nov[j]; bi = j; }
      const rel = v / (top * 0.35 || 1); if (rel < 0.12) continue; const near = Math.abs(bi - c) < r;
      let d = 0; const p0 = pow[Math.min(F - 1, bi + 4)]; for (let j = bi + 4; j < F && pow[j] > p0 * 0.8 && d < 2.4; j++) d += 1 / fr;
      cand.push({ t: near ? at(bi) : at(c), s: Math.min(1.4, rel) * (k === 0 ? 1.25 : k === 2 ? 0.9 : 0.55), c: cen[bi], d });
    }
    const srt = cand.map((q) => q.c).sort((a, b) => a - b); cand.forEach((q) => { let lo = 0, hi = srt.length; while (lo < hi) { const m = (lo + hi) >> 1; if (srt[m] < q.c) lo = m + 1; else hi = m; } q.c = lo / (srt.length || 1); });
    // самый яркий кусок
    let start = 0; const dur = buf.duration; if (dur > CUT + 15) { let bv = -1; beats.forEach((b, i) => { if (i % 4) return; const t = at(b); if (t + CUT > dur) return; const v = cand.reduce((s, q) => s + (q.t > t && q.t < t + CUT ? q.s : 0), 0); if (v > bv * 1.01) { bv = v; start = t; } }); start = Math.max(0, start - 0.6); }
    return { cand, beat, start, stop: Math.min(dur, start + CUT) };
  }
  async function load(song, say) {
    const ac = snd.audio(); if (!ac) throw new Error("нет звука");
    if (song.tune) { say("Настраиваю инструменты…"); return render(song.tune); }
    say("Загружаю песню…"); const r = await fetch(song.src); if (!r.ok) throw new Error("песня " + r.status);
    const raw = await r.arrayBuffer(); say("Распаковываю…"); const full = await new Promise((ok, no) => { const p = ac.decodeAudioData(raw, ok, no); if (p && p.catch) p.catch(no); });
    const a = await listen(full, (p) => say("Ловлю ритм… " + Math.round(p * 100) + " %")); if (!a) return null;
    const sr = full.sampleRate, i0 = Math.floor(a.start * sr), len = Math.max(1, Math.floor(a.stop * sr) - i0), cut = ac.createBuffer(full.numberOfChannels, len, sr); for (let i = 0; i < full.numberOfChannels; i++) cut.getChannelData(i).set(full.getChannelData(i).subarray(i0, i0 + len));
    return { buffer: cut, cand: a.cand.filter((q) => q.t > a.start + 0.3 && q.t < a.stop - 2.5).map((q) => Object.assign({}, q, { t: q.t - a.start })), beat: a.beat, dur: len / sr, fade: true };
  }

  // ---------- Расставить нотки ----------
  function chart(track, lv, seed) {
    let s = seed * 7919 + 17; const R = () => (s = (s * 16807) % 2147483647) / 2147483647; const took = [], all = track.cand, BL = 4;
    for (let b = 0; b * BL < track.dur; b++) {
      const part = all.filter((q) => q.t >= b * BL && q.t < (b + 1) * BL).sort((x, y) => y.s - x.s); let left = Math.round(lv.nps * BL);
      for (const q of part) { if (left <= 0) break; if (took.every((z) => Math.abs(z.t - q.t) >= lv.gap)) { took.push(q); left--; } }
    }
    took.sort((x, y) => x.t - y.t); const out = []; let lane = 1, same = 0, lastC = 0.5, gold = 0;
    took.forEach((q, i) => {
      let l = clamp(Math.floor(q.c * 4 + (R() - 0.5) * 0.9), 0, 3); if (l === lane && Math.abs(q.c - lastC) > 0.02) l = clamp(lane + (q.c > lastC ? 1 : -1), 0, 3); if (l === lane) { if (++same >= 2) { l = (lane + 1 + Math.floor(R() * 3)) % 4; same = 0; } } else same = 0;
      lane = l; lastC = q.c; const room = i + 1 < took.length ? took[i + 1].t - q.t : 2; let len = 0; if (room > Math.max(0.95, lv.gap * 1.9) && (q.d > 0.7 || R() < lv.hold)) len = clamp(room - 0.4, 0.5, 2.2);
      const o = { t: q.t, lane: l, len, gold: !len && ++gold % 17 === 0, hit: 0 }; out.push(o);
      if (lv.dbl && !len && !o.gold && q.s > 1.05 && room > 0.35 && R() < lv.dbl * 2) out.push({ t: q.t, lane: (l + 2) % 4, len: 0, hit: 0 });
    });
    return out;
  }

  g.need("girl").then(run).catch((x) => { console.error(x); wait.textContent = "Не загрузилось. Обнови страницу и попробуй ещё раз."; });

  function run() {
    if (!stage.isConnected) return;
    wait.remove();
    const songs = TUNES.map((q) => ({ id: q.id, title: q.title, artist: q.artist, tune: q })).concat(((window.FRIEND || {}).songs || []).filter((q) => q.src).map((q) => ({ id: q.file, title: q.title, artist: q.artist, src: q.src })));
    const cv = g.canvas({ dpr: g.touch ? 1.75 : 1.5 }), c = cv.ctx, ui = el("div", "rt"), cam = el("div", "rt-cam", '<span class="rt-live">LIVE</span>', ui), cc = g.canvas({ parent: cam }), chat = el("div", "rt-chat", null, ui), hud = el("div", "rt-hud", '<div><small>Очки</small><b class="rt-pts">0</b></div><div><small>Зрители</small><b class="rt-eye">67</b></div>', ui);
    const pts = hud.querySelector(".rt-pts"), eye = hud.querySelector(".rt-eye"), stop = el("button", "rt-pause", '<svg viewBox="0 0 24 24"><path d="M8 5v14M16 5v14"/></svg>', ui), prog = el("div", "rt-prog", "<i></i>", ui).firstChild; stop.setAttribute("aria-label", "Пауза"); g.on(stop, "click", () => pause());

    // ---------- Геометрия дорожки ----------
    let W = 0, H = 0, cx = 0, yT = 0, yJ = 0, wT = 0, wB = 0, back = null; const KP = 3.4, S0 = 1 / (1 + KP);
    const crowd = Array.from({ length: 26 }, (_, i) => ({ x: (i + 0.5) / 26 + rand(-0.01, 0.01), r: rand(0.8, 1.25), p: rand(TAU), c: pick(COLOR) }));
    function layout() {
      W = cv.w; H = cv.h; if (!W || !H) return; const ph = g.phone || H > W; cx = W / 2; yT = ph ? 168 : 62; yJ = H - (ph ? 118 : 84); wB = ph ? Math.min(W - 16, 470) : Math.min(540, W - 480); wT = wB * 0.24;
      const a = back = document.createElement("canvas"); a.width = cv.el.width; a.height = cv.el.height; const x = a.getContext("2d"); x.scale(cv.dpr, cv.dpr); let q = x.createLinearGradient(0, 0, 0, H); q.addColorStop(0, "#14062e"); q.addColorStop(0.45, "#3a1470"); q.addColorStop(0.62, "#2a0d58"); q.addColorStop(1, "#0d0420"); x.fillStyle = q; x.fillRect(0, 0, W, H);
      [[W * 0.5, yT + 30, W * 0.42, "255,95,196", 0.42], [W * 0.08, H * 0.5, W * 0.34, "79,140,255", 0.3], [W * 0.94, H * 0.45, W * 0.34, "180,90,255", 0.34]].forEach((o) => { q = x.createRadialGradient(o[0], o[1], 0, o[0], o[1], o[2]); q.addColorStop(0, "rgba(" + o[3] + "," + o[4] + ")"); q.addColorStop(1, "rgba(" + o[3] + ",0)"); x.fillStyle = q; x.fillRect(0, 0, W, H); });
      for (let i = 0; i < 70; i++) { x.fillStyle = "rgba(255,255,255," + rand(0.1, 0.6) + ")"; x.fillRect(rand(W), rand(H * 0.5), 1.4, 1.4); }
      if (cc.w) girl.fit(clamp((cc.h / 800) * cc.dpr, 0.12, 0.9));
    }
    const wide = (y) => lerp(wT, wB, (y - yT) / (yJ - yT)), X = (u, y) => cx + (u / 4 - 0.5) * wide(y);
    const deep = (left, tr) => { const p = 1 - left / tr, s = 1 / (1 + KP * Math.max(-0.12, 1 - p)); return { y: yT + ((yJ - yT) * (s - S0)) / (1 - S0), s }; };

    // ---------- Лера в камере ----------
    const girl = window.GIRL({ hair: "long", bang: "curtain", col: "#6d3420", eye: "#4f9a74", head: "phones", headC: "#ff5fc4", top: "hoodie", topC: "#7a3df0", topC2: "#ffb0e6", print: "♥", lash: 0.7, liner: 1, shadow: "#c48be8", blush: "#ff7fa8", blushA: 0.5, lips: "#dd5480", gloss: 0.8, glow: 0.4 });
    const MOOD = { smile: { mouth: "smile", joy: 0.7, brow: 0.1 }, laugh: { mouth: "open", joy: 1, happy: 0.85, brow: 0.4 }, wow: { mouth: "o", brow: 1, wide: 0.94 }, sad: { mouth: "sad", worry: 1, open: 0.86 }, love: { mouth: "smile", joy: 1, happy: 1 }, sing: { mouth: "sing", happy: 0.9, brow: 0.7 } };
    let mood = "smile", moodT = 0, blink = 2, tick = 0; const E = { joy: 0, happy: 0, brow: 0, worry: 0, wide: 1, open: 1 }, look = [0, 0]; const feel = (m, t) => { mood = m; moodT = t || 1.2; };
    function camera(dt, t, now) {
      if (!cc.w) return; if ((moodT -= dt) < 0) mood = fever > 0 ? "laugh" : mode === "play" && combo > 14 ? "sing" : "smile"; if ((blink -= dt) < 0) blink = rand(2.2, 5);
      const M = MOOD[mood], base = { joy: 0, happy: 0, brow: 0, worry: 0, wide: 1, open: 1 }; Object.keys(E).forEach((k) => { E[k] = lerp(E[k], M[k] === undefined ? base[k] : M[k], Math.min(1, dt * 11)); });
      if (tick++ % 2 && g.touch) return; const x = cc.ctx, w = cc.w, h = cc.h, b = (((now || t) / (track ? track.beat : 0.55)) % 1 + 1) % 1, nod = Math.exp(-b * 5), k = h / 800; look[0] = lerp(look[0], mode === "play" ? 0.35 : 0, dt * 4); look[1] = lerp(look[1], mode === "play" ? 0.4 : 0, dt * 4);
      const q = x.createLinearGradient(0, 0, w, h); q.addColorStop(0, "#5a2a9c"); q.addColorStop(1, fever > 0 ? "#d63aa0" : "#24104c"); x.fillStyle = q; x.fillRect(0, 0, w, h); COLOR.forEach((col, i) => { x.fillStyle = col; x.globalAlpha = 0.25 + 0.5 * nod; x.beginPath(); x.arc(w * (0.08 + i * 0.28), h * 0.1 + (i % 2) * 8, 4, 0, TAU); x.fill(); }); x.globalAlpha = 1;
      x.save(); x.translate(w / 2 - 400 * k, h * 0.02); x.scale(k, k); girl.draw(x, { open: E.open * (blink < 0.13 ? 0.04 : 1), happy: E.happy, joy: E.joy, brow: E.brow, worry: E.worry, wide: E.wide, lx: look[0], ly: look[1], mouth: M.mouth, talk: mood === "sing" ? 0.3 + 0.7 * Math.abs(Math.sin(t * 6)) : 0, tilt: Math.sin(t * 1.7) * 0.03, dy: nod * 16, breathe: Math.sin(t * 2) }); x.restore();
    }

    // ---------- Чат ----------
    let quiet = 0; const say = (nick, col, text, cls) => { const d = el("p", cls || "", '<b style="color:' + col + '">' + esc(nick) + "</b> " + esc(text), chat); while (chat.children.length > 14) chat.firstChild.remove(); chat.scrollTop = chat.scrollHeight; return d; };
    const viewer = (k) => { if (rand() < 0.3) { const f = pick(Object.keys(PAL)); say(NAME[f] || f, INK[f], PAL[f]); } else say(pick(NICK), pick(COLOR), pick(SAY[k])); };

    // ---------- Состояние ----------
    let mode = "menu", song = songs[0], lvl = LEVEL[g.load("lvl", "easy")] ? g.load("lvl", "easy") : "easy", shift = clamp(+g.load("shift", 0) || 0, -300, 300), track = null, notes = [], src = null, gain = null, ana = null, eq = null, t0 = 0, now = 0, clock = 0, first = 0;
    let score = 0, combo = 0, best = 0, st = null, view = 67, shown = 67, hype = 0, fever = 0, word = null, busy = 0, pos = 0; const down = [0, 0, 0, 0], lit = [0, 0, 0, 0], held = [null, null, null, null], bits = [], rings = [];
    song = songs.find((q) => q.id === g.load("song", "")) || song; const cache = {};

    const lag = () => { const a = snd.audio(); return (a.outputLatency || a.baseLatency || 0) + shift / 1000; }, raw = () => snd.audio().currentTime - t0 - lag();
    const exact = () => (mode === "play" ? now + (performance.now() - clock) / 1000 : now);
    function sound(from, lead) { // включить песню с места from через lead секунд
      const a = snd.audio(); hushSrc(); src = a.createBufferSource(); src.buffer = track.buffer; gain = a.createGain(); gain.gain.value = 0.85; if (!ana) { ana = a.createAnalyser(); ana.fftSize = 256; ana.smoothingTimeConstant = 0.75; eq = new Uint8Array(ana.frequencyBinCount); ana.connect(snd.out); }
      src.connect(gain); gain.connect(ana); const at = a.currentTime + lead; src.start(at, Math.max(0, from)); t0 = at - from; if (track.fade) { const e = t0 + track.dur; gain.gain.setValueAtTime(0.85, Math.max(at, e - 2.4)); gain.gain.linearRampToValueAtTime(0.0001, e); }
      now = raw(); clock = performance.now();
    }
    function hushSrc() { if (src) { try { src.stop(); } catch (e) { /* уже молчит */ } src.disconnect(); src = null; } }
    g.stop = hushSrc;

    function menu() {
      mode = "menu"; hushSrc(); notes = []; combo = 0; fever = 0; hype = 0; ui.classList.remove("on"); busy++;
      const s = g.screen({ title: "Ритм-стрим", text: g.touch ? "Нотка доехала до линии — касайся дорожки. Длинную держи." : "Нотка доехала до линии — жми <kbd>D</kbd> <kbd>F</kbd> <kbd>J</kbd> <kbd>K</kbd> или мышкой по дорожке. Длинную держи.", html: '<div class="rt-lv"></div><div class="rt-songs"></div><div class="rt-shift">Нотки не в такт? <button type="button" aria-label="Раньше">−</button><b></b><button type="button" aria-label="Позже">+</button></div>', buttons: [["Начать стрим", begin, "main"]] }); s.classList.add("rt-menu");
      const lv = s.querySelector(".rt-lv"), ls = s.querySelector(".rt-songs"), sh = s.querySelector(".rt-shift"), sb = sh.querySelectorAll("button");
      const draw = () => {
        lv.innerHTML = ""; Object.keys(LEVEL).forEach((k) => { const b = el("button", k === lvl ? "on" : "", LEVEL[k].name, lv); b.setAttribute("aria-pressed", k === lvl); b.onclick = () => { lvl = k; g.save("lvl", k); snd.click(); draw(); }; });
        const y = ls.scrollTop; ls.innerHTML = ""; songs.forEach((q, i) => { const r = g.best(q.id + ":" + lvl), b = el("button", q === song ? "on" : "", '<i style="background:linear-gradient(135deg,' + COLOR[i % 4] + "," + COLOR[(i + 1) % 4] + ')">' + (q.tune ? "🎄" : "🎧") + "</i><span><b>" + esc(q.title) + "</b><small>" + esc(q.artist || "") + "</small></span>" + (r ? "<em>" + r + " %</em>" : ""), ls); b.setAttribute("aria-pressed", q === song); b.onclick = () => { song = q; g.save("song", q.id); snd.click(); draw(); }; }); ls.scrollTop = y;
        sh.querySelector("b").textContent = (shift > 0 ? "+" : "") + shift + " мс";
      };
      [-20, 20].forEach((d, i) => { sb[i].onclick = () => { shift = clamp(shift + d, -300, 300); g.save("shift", shift); snd.tick(); draw(); }; }); draw();
    }
    async function begin() {
      const me = ++busy; mode = "load"; g.music(false); const box = el("div", "g-load rt-load", "Подключаюсь…");
      try {
        let q = cache[song.id]; if (!q) { q = await load(song, (x) => { if (me === busy) box.textContent = x; }); Object.keys(cache).forEach((k) => delete cache[k]); if (q) cache[song.id] = q; }
        if (me !== busy || !q || !g.alive) { box.remove(); return; } track = q; box.remove(); start();
      } catch (x) { console.warn(x); box.remove(); if (me === busy && g.alive) g.screen({ title: "Песня не открылась", text: "Похоже, пропал интернет или браузер не понимает этот файл. Попробуй другую.", buttons: [["К песням", menu, "main"]] }); }
    }
    function start() {
      notes = chart(track, LEVEL[lvl], songs.indexOf(song) + 3); st = { perfect: 0, great: 0, good: 0, miss: 0, don: 0 }; score = combo = best = hype = fever = first = 0; view = shown = 67; bits.length = rings.length = 0; held.fill(null); down.fill(0); word = null; chat.innerHTML = ""; ui.classList.add("on"); stage.classList.remove("rt-fever");
      say("Лера", "#ff8fe0", "Всем привет! Играем «" + song.title + "»"); sound(0, 2.4); mode = "play"; feel("love", 2); g.toast(esc(song.title) + " · " + LEVEL[lvl].name, 2);
    }
    function pause() { if (mode !== "play") return; pos = Math.max(-1, raw()); mode = "pause"; hushSrc(); down.fill(0); held.forEach((n, i) => { if (n) finish(n, i, false); }); g.screen({ title: "Пауза", text: "Чат подождёт. Наверное.", buttons: [["Дальше", () => { sound(Math.max(0, pos), 1.6); mode = "play"; }, "main"], ["Заново", start], ["Другая песня", menu]] }); }
    g.onHide = pause;

    // ---------- Попадания ----------
    const NAMEJ = { perfect: ["Идеально!", "#fff3a8", 1], great: ["Отлично", "#8ff0ff", 0.8], good: ["Хорошо", "#c9b5ff", 0.5], miss: ["Мимо", "#ff8a9c", 0] };
    function add(p) { score += Math.round(p * (1 + Math.min(combo, 50) / 50) * (fever > 0 ? 2 : 1)); }
    function burst(l, col, n) { const x = X(l + 0.5, yJ); rings.push({ x, t: 0, col, w: wB / 4 }); for (let i = 0; i < n; i++) bits.push({ x: x + rand(-20, 20), y: yJ, vx: rand(-130, 130), vy: rand(-330, -90), t: rand(0.35, 0.7), col, r: rand(2, 4.6) }); }
    function judge(n, d) {
      const k = LEVEL[lvl].win, r = d <= 0.065 * k ? "perfect" : d <= 0.12 * k ? "great" : "good"; n.hit = 1; n.r = r; st[r]++; combo++; best = Math.max(best, combo); add(300 * NAMEJ[r][2]); word = { r, t: 0 }; burst(n.lane, n.gold ? "#ffe066" : COLOR[n.lane], r === "perfect" ? 16 : 9);
      snd.noise({ f: 5200, t: 0.045, v: r === "perfect" ? 0.13 : 0.09, type: "highpass" }); if (r === "perfect") snd.tone({ f: 1760, t: 0.06, v: 0.04 });
      if (fever <= 0) { hype += r === "perfect" ? 2.6 : r === "great" ? 1.8 : 1; if (hype >= 100) { fever = 9; hype = 100; stage.classList.add("rt-fever"); feel("wow", 1.2); g.toast("СУПЕРЧАТ! Очки ×2", 1.8); for (let i = 0; i < 4; i++) viewer("fever"); snd.chord([784, 988, 1175, 1568], { t: 0.3, v: 0.07, type: "triangle", step: 0.05 }); } }
      view += (2 + combo * 0.6) * (fever > 0 ? 3 : 1); if (n.gold) { const q = pick(DON); st.don++; add(1500); view += 60; snd.coin(); say(NAME[q[0]] || q[0], "#2a1500", "донат " + num(q[1]) + " ❤️", "don"); feel("love", 1.4); }
      if ([10, 25, 50, 100, 150, 200].includes(combo)) { feel(combo > 25 ? "wow" : "laugh", 1.3); viewer("good"); g.party(cx, yJ - 40, 26); }
    }
    function miss(n) { n.hit = -1; st.miss++; if (combo > 9) { viewer("miss"); feel("sad", 1); } combo = 0; word = { r: "miss", t: 0 }; hype = Math.max(0, hype - 5); view = Math.max(67, view * 0.985); }
    function press(l) {
      if (mode !== "play") return; lit[l] = 1; const t = exact(), w = 0.185 * LEVEL[lvl].win; let n = null; for (const q of notes) { if (q.t - t > w) break; if (!q.hit && q.lane === l && Math.abs(q.t - t) <= w) { n = q; break; } }
      if (!n) { snd.tone({ f: 300 + l * 60, t: 0.04, v: 0.03, type: "triangle" }); return; } judge(n, Math.abs(n.t - t)); if (n.len) { held[l] = n; n.on = true; }
    }
    function finish(n, l, ok) { held[l] = null; n.on = false; n.done = ok ? 1 : -1; if (ok) { add(300); view += 8; burst(l, COLOR[l], 12); snd.tone({ f: 1320, t: 0.09, v: 0.05 }); } else { combo = 0; } }
    function release(l) { const n = held[l]; if (n) finish(n, l, exact() >= n.t + n.len - 0.28); }
    const laneAt = (p) => { if (p.y < yT + (yJ - yT) * 0.35) return -1; const u = Math.floor(((p.x - cx) / wB + 0.5) * 4); return u < -1 || u > 4 ? -1 : clamp(u, 0, 3); }, fing = {};
    g.pointer(cv.el, { down(p) { const l = laneAt(p); if (l < 0) return false; fing[p.id] = l; if (!down[l]++) press(l); else press(l); }, up(p) { const l = fing[p.id]; delete fing[p.id]; if (l === undefined) return; down[l] = Math.max(0, down[l] - 1); if (!down[l]) release(l); } });
    g.keys((e, on) => {
      if (on && (e.code === "KeyP" || e.code === "Space") && mode === "play") { if (!e.repeat) pause(); return true; }
      const l = KEY.findIndex((k) => k.includes(e.code)); if (l < 0 || mode !== "play") return false; if (e.repeat) return true; if (on) { down[l]++; press(l); } else { down[l] = 0; release(l); } return true;
    });

    function over() {
      mode = "end"; hushSrc(); fever = 0; stage.classList.remove("rt-fever"); const total = notes.length || 1, sum = st.perfect + st.great * 0.8 + st.good * 0.5, pc = Math.round((sum / total) * 100), full = !st.miss, rank = pc >= 95 ? "S" : pc >= 85 ? "A" : pc >= 70 ? "B" : "C", r = g.record(song.id + ":" + lvl, pc); g.record("view", Math.round(view));
      if (pc >= 70) { snd.win(); g.party(undefined, undefined, 90, ["💜", "🎧", "⭐"]); feel("love", 9); } else feel("smile", 9);
      g.screen({ top: '<div class="rt-rank r' + rank + '">' + rank + "</div>", title: full ? "Фулл-комбо!" : { S: "Легенда ритма", A: "Чат в восторге", B: "Отличный стрим", C: "Разогрев окончен" }[rank], text: "«" + esc(song.title) + "», " + LEVEL[lvl].name.toLowerCase() + ". " + (rank === "C" ? "Попробуй ещё раз: руки уже запомнили." : "Лера машет в камеру и благодарит чат."),
        stats: [[pc + " %", "точность"], [num(score), "очки"], [best, "лучшее комбо"], [num(Math.round(view)), "зрители"]], fresh: r.isNew, html: '<p class="rt-sum">Идеально ' + st.perfect + " · Отлично " + st.great + " · Хорошо " + st.good + " · Мимо " + st.miss + "</p>", buttons: [["Ещё раз", start, "main"], ["Другая песня", menu]] }).classList.add("rt-end");
    }

    // ---------- Рисование ----------
    const quad = (u0, u1, a, b) => { c.beginPath(); c.moveTo(X(u0, a), a); c.lineTo(X(u1, a), a); c.lineTo(X(u1, b), b); c.lineTo(X(u0, b), b); c.closePath(); };
    function pill(l, y, s, col, gold) { const m = X(l + 0.5, y), w = (wide(y) / 4) * 0.9, h = Math.max(5, 27 * s); c.fillStyle = "rgba(10,0,30,.4)"; c.beginPath(); c.roundRect(m - w / 2, y - h / 2 + h * 0.22, w, h, h / 2); c.fill(); c.fillStyle = gold ? "#ffcf3d" : col; c.beginPath(); c.roundRect(m - w / 2, y - h / 2, w, h, h / 2); c.fill(); c.fillStyle = gold ? "#fff6cf" : "rgba(255,255,255,.92)"; c.beginPath(); c.roundRect(m - w * 0.38, y - h * 0.27, w * 0.76, h * 0.42, h * 0.2); c.fill(); if (gold) { c.fillStyle = "#e08a00"; c.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + (i * Math.PI) / 5, r = (i % 2 ? 0.34 : 0.8) * h; c.lineTo(m + Math.cos(a) * r, y + Math.sin(a) * r); } c.fill(); } }
    function scene(dt, t) {
      if (!back) return; if (ana && src) ana.getByteFrequencyData(eq); const live = mode === "play", beat = track ? track.beat : 0.55, b = ((now / beat) % 1 + 1) % 1, kick = live ? Math.exp(-b * 4.5) : 0.3 + 0.2 * Math.sin(t * 2), hot = fever > 0;
      c.drawImage(back, 0, 0, W, H); c.save(); c.globalCompositeOperation = "lighter";
      for (let i = 0; i < 6; i++) { const a = Math.sin(t * 0.7 + i * 1.3) * 0.5 + (i - 2.5) * 0.22, x = W * (0.5 + (i - 2.5) * 0.13), q = c.createLinearGradient(x, yT - 40, x + Math.sin(a) * H, H); q.addColorStop(0, hot ? "hsla(" + ((t * 90 + i * 60) % 360) + ",95%,65%," + (0.2 + kick * 0.2) + ")" : "rgba(190,130,255," + (0.08 + kick * 0.12) + ")"); q.addColorStop(1, "rgba(120,60,255,0)"); c.fillStyle = q; c.beginPath(); c.moveTo(x, yT - 60); c.lineTo(x + Math.sin(a - 0.1) * H * 1.2, H); c.lineTo(x + Math.sin(a + 0.1) * H * 1.2, H); c.fill(); }
      const n = 44; for (let i = 0; i < n; i++) { const k = Math.abs(i - n / 2 + 0.5), v = eq && src ? eq[2 + Math.floor(k * 1.7)] / 255 : 0.16 + 0.1 * Math.sin(t * 2 + i), h = 6 + v * (yT < 100 ? 90 : 70), w = W / n; c.fillStyle = hot ? "hsla(" + ((i * 9 + t * 120) % 360) + ",95%,65%,.7)" : "rgba(214,130,255," + (0.22 + v * 0.5) + ")"; c.fillRect(i * w + 2, yT + 34 - h, w - 4, h); } c.restore();
      // зрители с огоньками
      crowd.forEach((q, i) => { const x = q.x * W, y = yT + 54 + (i % 3) * 13 - Math.max(0, Math.sin(b * TAU + q.p * 0.3)) * (live ? 7 : 2), r = 13 * q.r, a = Math.sin(t * 3 + q.p) * 0.4; c.fillStyle = "#12052b"; c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill(); c.fillRect(x - r * 1.2, y + r * 0.7, r * 2.4, 40); c.strokeStyle = hot ? "hsl(" + ((i * 30 + t * 200) % 360) + ",95%,70%)" : q.c; c.lineWidth = 4; c.lineCap = "round"; c.beginPath(); c.moveTo(x + r, y - 4); c.lineTo(x + r + Math.sin(a) * 20, y - 4 - 24 * Math.cos(a)); c.stroke(); });
      const fl = c.createLinearGradient(0, yT + 60, 0, H); fl.addColorStop(0, "rgba(18,5,43,0)"); fl.addColorStop(0.2, "rgba(18,5,43,.92)"); fl.addColorStop(1, "rgba(9,2,24,.96)"); c.fillStyle = fl; c.fillRect(0, yT + 60, W, H);
      // дорожка
      const yB = H + 4, rd = c.createLinearGradient(0, yT, 0, H); rd.addColorStop(0, "rgba(30,8,66,.35)"); rd.addColorStop(0.35, "rgba(26,8,60,.88)"); rd.addColorStop(1, "rgba(14,4,36,.95)"); quad(0, 4, yT, yB); c.fillStyle = rd; c.fill();
      for (let l = 0; l < 4; l++) { lit[l] = down[l] && live ? 1 : Math.max(0, lit[l] - dt * 5); if (lit[l] > 0.01) { const q = c.createLinearGradient(0, yT, 0, yJ); q.addColorStop(0, COLOR[l] + "00"); q.addColorStop(1, COLOR[l] + Math.round(lit[l] * 130).toString(16).padStart(2, "0")); quad(l, l + 1, yT, yB); c.fillStyle = q; c.fill(); } }
      if (live) for (let i = Math.floor(now / beat) + 1, k = 0; k < 9; i++, k++) { const z = i * beat - now; if (z > LEVEL[lvl].trav) break; const d = deep(z, LEVEL[lvl].trav); c.fillStyle = "rgba(255,255,255," + 0.1 * d.s + ")"; c.fillRect(X(0, d.y), d.y, wide(d.y), 2 * d.s + 0.5); }
      c.lineWidth = 1.5; for (let l = 0; l <= 4; l++) { c.strokeStyle = l % 4 ? "rgba(220,190,255,.22)" : hot ? "#ffe066" : "#d59bff"; if (!(l % 4)) c.lineWidth = 3; else c.lineWidth = 1.5; c.beginPath(); c.moveTo(X(l, yT), yT); c.lineTo(X(l, yB), yB); c.stroke(); }
      // линия и кнопки
      const gl = c.createLinearGradient(0, yJ - 26, 0, yJ + 26); gl.addColorStop(0, "rgba(255,255,255,0)"); gl.addColorStop(0.5, "rgba(255,170,240," + (0.3 + kick * 0.3) + ")"); gl.addColorStop(1, "rgba(255,255,255,0)"); quad(0, 4, yJ - 26, yJ + 26); c.fillStyle = gl; c.fill();
      for (let l = 0; l < 4; l++) { const m = X(l + 0.5, yJ), w = (wB / 4) * 0.94; c.strokeStyle = COLOR[l]; c.lineWidth = 3 + lit[l] * 2; c.fillStyle = "rgba(20,5,48," + (0.75 - lit[l] * 0.4) + ")"; c.beginPath(); c.roundRect(m - w / 2, yJ - 17, w, 34, 17); c.fill(); c.stroke(); if (!g.touch) { c.fillStyle = "rgba(255,255,255," + (0.6 + lit[l] * 0.4) + ")"; c.font = "800 16px Montserrat, sans-serif"; c.textAlign = "center"; c.textBaseline = "middle"; c.fillText(CAP[l], X(l + 0.5, yJ + 42), yJ + 42); } }
      if (live || mode === "pause") {
        const tr = LEVEL[lvl].trav; for (let i = notes.length - 1; i >= first; i--) { const q = notes[i]; if (q.hit === 1 && !q.on && !(q.len && q.done === -1 && q.t + q.len > now)) continue; const z = q.t - now; if (z > tr) continue; const col = q.gold ? "#ffcf3d" : COLOR[q.lane];
          if (q.len) { const a = deep(Math.max(q.on ? 0 : -0.1, z), tr), e = deep(clamp(q.t + q.len - now, q.on ? 0 : -0.1, tr), tr), o = q.on ? 0.85 : q.hit ? 0.2 : 0.55; if (a.y > e.y) { c.globalAlpha = o; c.fillStyle = col; quad(q.lane + 0.16, q.lane + 0.84, e.y, Math.min(a.y, yB)); c.fill(); c.globalAlpha = 1; if (!q.hit || q.on) pill(q.lane, e.y, e.s * 0.7, col); } if (q.on && rand() < 0.4) bits.push({ x: X(q.lane + rand(0.2, 0.8), yJ), y: yJ, vx: rand(-30, 30), vy: rand(-190, -80), t: 0.4, col, r: 2.6 }); }
          if (!q.hit || q.on) { const d = deep(q.on ? 0 : z, tr); if (d.y < yB + 20) { c.globalAlpha = q.hit < 0 ? 0.3 : clamp((tr - z) * 5, 0, 1); pill(q.lane, d.y, d.s, col, q.gold); c.globalAlpha = 1; } } else if (q.hit < 0 && z > -0.4) { const d = deep(z, tr); c.globalAlpha = 0.25; pill(q.lane, d.y, d.s, "#8a7aa8"); c.globalAlpha = 1; } }
      }
      c.save(); c.globalCompositeOperation = "lighter"; for (let i = rings.length - 1; i >= 0; i--) { const q = rings[i]; if ((q.t += dt) > 0.35) { rings.splice(i, 1); continue; } const k = q.t / 0.35; c.globalAlpha = 1 - k; c.strokeStyle = q.col; c.lineWidth = 6 * (1 - k) + 1; c.beginPath(); c.ellipse(q.x, yJ, q.w * (0.45 + k * 0.6), 18 + k * 34, 0, 0, TAU); c.stroke(); const r = c.createLinearGradient(0, yJ - 150, 0, yJ); r.addColorStop(0, q.col + "00"); r.addColorStop(1, q.col); c.globalAlpha = (1 - k) * 0.5; c.fillStyle = r; c.fillRect(q.x - q.w * 0.4, yJ - 150, q.w * 0.8, 150); }
      for (let i = bits.length - 1; i >= 0; i--) { const q = bits[i]; if ((q.t -= dt) < 0) { bits.splice(i, 1); continue; } q.vy += 520 * dt; q.x += q.vx * dt; q.y += q.vy * dt; c.globalAlpha = Math.min(1, q.t * 3); c.fillStyle = q.col; c.beginPath(); c.arc(q.x, q.y, q.r, 0, TAU); c.fill(); } c.restore();
      if (live) {
        c.textAlign = "center"; c.textBaseline = "middle"; const ym = yT + (yJ - yT) * 0.6; if (word && (word.t += dt) < 0.6) { const q = NAMEJ[word.r], k = 1 + Math.max(0, 0.12 - word.t) * 2.4; c.save(); c.translate(cx, ym); c.scale(k, k); c.globalAlpha = Math.min(1, (0.6 - word.t) * 5); c.font = "30px 'Russo One', Montserrat, sans-serif"; c.lineWidth = 7; c.lineJoin = "round"; c.strokeStyle = "rgba(20,0,45,.85)"; c.strokeText(q[0], 0, 0); c.fillStyle = q[1]; c.fillText(q[0], 0, 0); c.restore(); }
        if (combo > 2) { c.save(); c.translate(cx, ym - 58); const k = 1 + (word ? Math.max(0, 0.1 - word.t) * 2 : 0); c.scale(k, k); c.font = "46px 'Russo One', Montserrat, sans-serif"; c.lineWidth = 8; c.lineJoin = "round"; c.strokeStyle = "rgba(20,0,45,.8)"; c.strokeText(combo, 0, 0); c.fillStyle = hot ? "#ffe066" : "#fff"; c.fillText(combo, 0, 0); c.font = "700 13px Montserrat, sans-serif"; c.strokeStyle = "rgba(20,0,45,.7)"; c.lineWidth = 4; c.strokeText("комбо", 0, -32); c.fillText("комбо", 0, -32); c.restore(); }
        // шкала хайпа — по левому краю дорожки
        const h0 = yT + (yJ - yT) * 0.42, k = fever > 0 ? fever / 9 : hype / 100, y1 = lerp(yJ - 20, h0, k), side = (a, b2, col, w) => { c.strokeStyle = col; c.lineWidth = w; c.lineCap = "round"; c.beginPath(); c.moveTo(X(-0.13, a), a); c.lineTo(X(-0.13, b2), b2); c.stroke(); }; side(yJ - 20, h0, "rgba(255,255,255,.14)", 9); if (k > 0.01) side(yJ - 20, y1, hot ? "hsl(" + ((t * 240) % 360) + ",95%,68%)" : "#ff5fc4", 9);
      }
    }
    let hudT = 0;
    g.loop((dt, t) => {
      if (mode === "play") {
        const p = performance.now(); now += (p - clock) / 1000; clock = p; const d = raw() - now; if (Math.abs(d) > 0.06) now += d; else now += d * 0.08;
        const w = 0.185 * LEVEL[lvl].win; for (let i = first; i < notes.length; i++) { const q = notes[i]; if (q.t - now > 0) break; if (!q.hit && now - q.t > w) miss(q); if (q.on && now >= q.t + q.len) finish(q, q.lane, true); } while (first < notes.length && notes[first].hit && !notes[first].on && now > notes[first].t + notes[first].len + 0.5) first++;
        if (fever > 0 && (fever -= dt) <= 0) { hype = 0; stage.classList.remove("rt-fever"); }
        if ((quiet -= dt) < 0) { quiet = fever > 0 ? 0.45 : rand(1.1, 2.4); viewer(fever > 0 ? "fever" : combo > 8 ? "good" : "idle"); } view += dt * (1 + combo * 0.12);
        const last = notes.length ? notes[notes.length - 1] : { t: 0, len: 0 }; if (now > Math.min(track.dur, last.t + last.len + 2.6)) over();
      }
      shown = lerp(shown, view, Math.min(1, dt * 4)); if ((hudT -= dt) < 0) { hudT = 0.1; pts.textContent = num(score); eye.textContent = num(Math.round(shown)); prog.style.transform = "scaleX(" + (track && mode !== "menu" ? clamp(now / track.dur, 0, 1) : 0) + ")"; }
      scene(dt, t); camera(dt, t, mode === "play" ? now : 0);
    });
    g.onResize(layout); layout(); menu();
    g.debug = { songs, load, listen, chart, LEVEL, press, release, set(id, l) { song = songs.find((q) => q.id === id) || songs[id]; if (l) lvl = l; }, begin: () => { g.closeScreen(); return begin(); }, menu, over, pause, get s() { return { mode, now, notes, st, combo, best, score, hype, fever, track, view, raw: mode === "play" ? raw() : 0 }; } };
  }
});
