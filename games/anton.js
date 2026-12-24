// ============================================================
// Антон: «Деплой в пятницу».
// По коду ползут баги, внизу — прод. Дави их, пока идёт деплой.
// Пропустил три — 502 и откат. Рабочая неделя: с понедельника по пятницу.
//
// Настроить: DAYS — уровни, BUGS — виды багов, FILES — код на экране, LOG — шутки в терминале.
// ============================================================
Games.add("anton", function (g) {
  "use strict";
  const { rand, irand, pick, clamp, lerp, snd, num } = g, PI = Math.PI;

  // ---------- Уровни: длина деплоя, как часто лезут баги, кто бывает ----------
  const DAYS = [
    { name: "Понедельник", file: "elka.js", sec: 32, gap: 1.5, max: 5, kinds: { bug: 1 }, tip: "Дави баги, пока они не доползли до прода" },
    { name: "Вторник", file: "friends.ts", sec: 36, gap: 1.25, max: 6, kinds: { bug: 5, fast: 2, feature: 1 }, tip: "Баг с бантиком — это фича. Её не трогать!" },
    { name: "Среда", file: "salut.py", sec: 40, gap: 1.1, max: 7, kinds: { bug: 5, fast: 2, legacy: 2, feature: 1 }, tip: "Легаси в броне: бить три раза" },
    { name: "Четверг", file: "ne_trogat.js", sec: 42, gap: 0.98, max: 8, kinds: { bug: 4, fast: 3, legacy: 2, leak: 2, ghost: 2, feature: 1.4 }, tip: "Гейзенбаг исчезает, когда на него смотрят" },
    { name: "Пятница, 17:58", file: "deploy.sh", sec: 48, gap: 0.84, max: 10, kinds: { bug: 4, fast: 3, legacy: 2.4, leak: 2, ghost: 2, feature: 1.4 }, boss: true, tip: "Кто деплоит в пятницу, тот не спит в субботу" }
  ];
  const OVER = { name: "Суббота, сверхурочно", file: "deploy.sh", sec: 45, gap: 0.8, max: 11, kinds: { bug: 4, fast: 4, legacy: 3, leak: 2, ghost: 2, feature: 1.4 }, boss: true, tip: "Выходные? Не слышали" };
  const BUGS = {
    bug: { hp: 1, sp: 34, r: 17, pts: 10, c: ["#7ef29a", "#1f9d57", "#0c4a2b"] },
    fast: { hp: 1, sp: 82, r: 13, pts: 20, c: ["#ffd36b", "#ff7a2f", "#7a2a08"] },
    legacy: { hp: 3, sp: 21, r: 24, pts: 40, c: ["#c3ccd8", "#77849a", "#2f3848"] },
    leak: { hp: 1, sp: 23, r: 13, pts: 25, c: ["#c9a5ff", "#7a3ff0", "#32127a"], grow: true },
    ghost: { hp: 1, sp: 40, r: 16, pts: 30, c: ["#a8f0ff", "#36a9d6", "#0e4660"], blink: 2 },
    mini: { hp: 1, sp: 58, r: 9, pts: 5, c: ["#c9a5ff", "#7a3ff0", "#32127a"] },
    feature: { hp: 1, sp: 30, r: 17, pts: -50, c: ["#ffb3da", "#ff4fa0", "#8a1450"] },
    boss: { hp: 26, sp: 8.5, r: 58, pts: 500, c: ["#ff9d8a", "#c4263c", "#4a0a18"] }
  };
  const FILES = {
    "elka.js": `// ёлка на главной. Работает — не трогай
import { snow, joy } from "./new-year";

const YEAR = 2027;
let toys = ["шар", "звезда", "Чихнёнок"];

export function decorate(tree) {
  for (const toy of toys) {
    tree.hang(toy, { shiny: true });
  }
  if (tree.isFalling()) {
    return hold(tree, "скотч"); // временно, с 2019
  }
  snow.start({ speed: 0.3 });
  return joy(YEAR);
}

// TODO: понять, почему без этой строки всё падает
const magic = 42;`,
    "friends.ts": `type Friend = { name: string; vibe: string };

const friends: Friend[] = await load("чихнята");

for (const f of friends) {
  switch (f.name) {
    case "Зуха":   casino.dodep(1000); break;
    case "Лёха":   pc.restart();       break;
    case "Лена":   salon.open(67);     break;
    case "Слава":  gg("wp");           break;
    default:       hug(f);
  }
}

// ts-ignore, потому что я так сказал
// @ts-ignore
const happiness: number = friends as any;

export default happiness;`,
    "salut.py": `import random, time
from party import Salut, Olivier

def new_year(friends: list) -> bool:
    """Запускает праздник. Останавливать не умеет."""
    salad = Olivier(mayo=True, peas=300)
    while salad.left() > 0:
        for friend in friends:
            friend.eat(salad)
    try:
        Salut().fire(count=2027)
    except NeighborError:
        pass  # соседи привыкнут
    time.sleep(12 * 60 * 60)
    return True

# у меня на компе работает
assert new_year(["Антон"]) is True`,
    "ne_trogat.js": `// НЕ ТРОГАТЬ. Автор уволился в 2014 году
// Последний, кто сюда зашёл, теперь фермер
var a = 1, b = 2, c = "3", data2_final_NEW = null;

function doStuff(x, y, z, t, cb) {
  if (x) { if (!y) { if (z == "true") {
    a = a + c; // "13". Так и надо
  } } }
  setTimeout(function () {
    setTimeout(function () {
      cb && cb(a == b ? !!0 : !1);
    }, 300);
  }, 300);
  return undefined || null || "ok";
}

while (false) { console.log("сюда не дойдёт"); }
doStuff(); doStuff(); // два раза, для надёжности`,
    "deploy.sh": `#!/bin/bash
# пятница, 17:58. Что может пойти не так?
set +e   # ошибки — для слабых

git add . && git commit -m "теперь точно fix"
git push --force origin main

npm install --legacy-peer-deps --force --please
npm test || echo "тесты врут"

if [ "$(date +%A)" = "пятница" ]; then
  echo "деплоим прямо в прод"
  rm -rf ./сомнения
  ssh prod "restart everything"
fi

curl -s https://prod/health || echo "само починится"
exit 0   # всегда успех`
  };
  const LOG = [
    ["$ git commit -m \"fix\"", "$ git commit -m \"fix 2\"", "$ git commit -m \"теперь точно fix\"", "$ git commit -m \"asdfgh\"", "npm install… 1 847 пакетов, полезных 3", "⚠ 412 предупреждений. Игнорирую, как всегда", "сборка… у меня на компе работает", "Антон: я поменял одну строчку", "webpack думает о жизни…", "node_modules весит как Газель"],
    ["✓ тест «2 + 2» пройден", "✓ 3 из 3 тестов прошли, остальные удалены", "✗ тест упал → тест удалён", "✓ покрытие 4 %, но зато какие 4 %", "✓ проверено на Чихнёнке", "⚠ тест зависит от фазы луны", "✓ ожидалось true, получено «ну почти»"],
    ["$ git push --force", "конфликт решён: оставил своё", "Everything up-to-date. Подозрительно…", "code review: «ну вроде норм» 👍", "Антон сам себе одобрил PR", "$ git blame → это был я"],
    ["останавливаю старый прод…", "миграция базы… держим кулачки", "сервер: «может, не надо?»", "кэш сброшен. И ещё раз", "Ахтунг, пинг 999… показалось", "нейросеть: «отличный вопрос!»", "докер завёлся с третьего раза", "SSL ещё жив, до вторника", "последние проценты самые длинные…"]
  ];
  const STAGES = ["build", "test", "push", "deploy"];
  const GOT = ["БАГ УДАЛЁН", "ШЛЁП", "ФИКС", "ЗАКРЫТО", "ПОЧИНЕНО", "НЕ БАГ БОЛЬШЕ", "ГОТОВО"];

  // ============================================================
  // Окно редактора
  // ============================================================
  const win = g.el("div", "an-win", "");
  const side = g.el("div", "an-side", '<b>ПРОВОДНИК</b><i class="d">▾ new-year-2027</i>' + ["elka.js", "friends.ts", "salut.py", "ne_trogat.js", "deploy.sh"].map((f) => '<i data-f="' + f + '">' + f + "</i>").join("") + '<i class="q">TODO_2019.md</i><i class="q">node_modules</i><i class="q">final_FINAL_2.zip</i>', win);
  const main = g.el("div", "an-main", "", win), tabs = g.el("div", "an-tabs", "", main), code = g.el("div", "an-code", "", main), cv = g.canvas({ cls: "an-cv", parent: code, dpr: 2 }), ctx = cv.ctx;
  const bar = g.el("div", "an-bar", '<div class="an-pipe">' + STAGES.map((s) => "<span><b>" + s + "</b><i><u></u></i></span>").join("") + '</div><div class="an-stat"></div>', main), pipe = [...bar.querySelectorAll("span")], stat = bar.querySelector(".an-stat");
  const term = g.el("div", "an-term", "", main), foot = g.el("div", "an-foot", "", win);
  const vibeBtn = g.btn('<b>✨ Вайб-режим</b><i><u></u></i>', () => vibe(), "an-vibe", code), vibeFill = vibeBtn.querySelector("u"), say = g.el("div", "an-say", "", code);

  // ============================================================
  // Код: буквы лежат в таблице, баги их едят
  // ============================================================
  const COL = { k: "#c792ea", s: "#c3e88d", c: "#5f7a6c", n: "#f78c6c", f: "#82aaff", p: "#89ddff", t: "#d7e7dd", y: "#ffcb6b" };
  const KEY = /^(import|from|const|let|var|export|default|function|for|of|in|if|else|return|while|try|except|pass|def|switch|case|break|type|await|as|any|string|number|true|false|null|undefined|True|False|set|echo|then|fi|exit|assert|is|not|git|npm|ssh|curl|rm|list|bool)$/;
  function paint(src) { // строка кода → буквы с цветами
    return src.split("\n").map((line) => {
      const out = []; let i = 0; const put = (s, c) => { for (const ch of s) out.push({ ch, c }); };
      while (i < line.length) {
        const r = line.slice(i); let m;
        if ((m = /^(\/\/.*|#(?!!).*)/.exec(r))) put(m[0], "c"); else if ((m = /^#!.*/.exec(r))) put(m[0], "c"); else if ((m = /^("""[^"]*"""|"[^"]*"?|'[^']*'?)/.exec(r))) put(m[0], "s"); else if ((m = /^\d+(\.\d+)?/.exec(r))) put(m[0], "n"); else if ((m = /^[A-Za-zА-Яа-яЁё_$][\wА-Яа-яЁё$-]*/.exec(r))) put(m[0], KEY.test(m[0]) ? "k" : /^\s*\(/.test(r.slice(m[0].length)) ? "f" : /^[A-Z]/.test(m[0]) ? "y" : "t"); else if ((m = /^\s+/.exec(r))) put(m[0], "t"); else { m = [r[0]]; put(r[0], "p"); }
        i += m[0].length;
      }
      return out;
    });
  }
  let rows = [], cw = 8.4, lh = 21, x0 = 46, y0 = 14, fs = 14;
  function metrics() { // размер букв — под окно
    const n = rows.length || 19, H = cv.h - 34; lh = clamp(H / (n + 0.4), 14, 25); fs = Math.round(lh * 0.7 * 2) / 2; ctx.font = "500 " + fs + "px 'JetBrains Mono', monospace"; cw = ctx.measureText("0").width; const w = Math.max(...rows.map((r) => r.length), 40); if (x0 + w * cw > cv.w - 6) { const k = Math.max(0.66, (cv.w - x0 - 6) / (w * cw)); fs *= k; cw *= k; } y0 = 8 + lh * 0.5; dirty = true;
  }
  let dirty = true; const layer = document.createElement("canvas"), lc = layer.getContext("2d");
  function drawCode() { // код рисуем один раз на отдельный слой и обновляем, только когда съели букву
    dirty = false; const d = cv.dpr; layer.width = cv.w * d; layer.height = cv.h * d; lc.setTransform(d, 0, 0, d, 0, 0); lc.clearRect(0, 0, cv.w, cv.h); lc.textBaseline = "middle"; lc.font = "500 " + fs + "px 'JetBrains Mono', monospace";
    rows.forEach((r, i) => {
      const y = y0 + i * lh; lc.fillStyle = "#33493d"; lc.textAlign = "right"; lc.fillText(i + 1, x0 - 14, y); lc.textAlign = "left"; let k = 0;
      while (k < r.length) { const c = r[k].c, e = r[k].eaten; let s = "", b = k; while (k < r.length && r[k].c === c && r[k].eaten === e) s += r[k++].ch; if (!e) { lc.fillStyle = COL[c]; lc.fillText(s, x0 + b * cw, y); } else if (s.trim()) { lc.strokeStyle = "#ff5468"; lc.lineWidth = 1.2; lc.beginPath(); for (let x = x0 + b * cw, q = 0; x < x0 + k * cw; x += 3, q++) lc[q ? "lineTo" : "moveTo"](x, y + lh * 0.36 + (q % 2 ? 1.6 : -1)); lc.stroke(); } }
    });
  }
  const letter = (x, y) => { const i = Math.round((y - y0) / lh), k = Math.floor((x - x0) / cw), r = rows[i]; return r && r[k] && !r[k].eaten && r[k].ch.trim() ? r[k] : null; };

  // ============================================================
  // Состояние
  // ============================================================
  let mode = "menu", day = 0, D = DAYS[0], prog = 0, lives = 3, score = 0, combo = 0, bestCombo = 0, spawnT = 0, sinceLog = 0, killed = 0, charge = 0, vibeT = 0, slowT = 0, shake = 0, boss = null, lost = 0, features = 0, red = 0, mouse = { x: -999, y: -999 }, stageI = -1, eaten = 0, week = 0, nextT = 0;
  const bugs = [], bits = [], slaps = [], marks = [], goo = [], cups = [];
  const floorY = () => cv.h - 26;

  function log(html, c) { const l = g.el("div", c || "", html, term); while (term.children.length > 40) term.firstChild.remove(); term.scrollTop = term.scrollHeight; return l; }
  function open(d, i) {
    D = d; day = i; rows = paint(FILES[d.file]); metrics(); tabs.innerHTML = "<span>" + d.file + "<em>●</em></span><small>" + d.name + "</small>"; side.querySelectorAll("[data-f]").forEach((x) => x.classList.toggle("on", x.dataset.f === d.file));
    pipe.forEach((p) => { p.className = ""; p.querySelector("u").style.width = "0"; }); stageI = -1; prog = 0; bugs.length = 0; goo.length = 0; cups.length = 0; boss = null; spawnT = 0.7; sinceLog = 0; nextT = 0; status();
  }
  function status() { stat.innerHTML = "<b>" + num(score) + "</b><span>" + [0, 1, 2].map((i) => '<i class="' + (i < lives ? "" : "off") + '">♥</i>').join("") + "</span>"; foot.innerHTML = "<span>⎇ main*</span><span>⊗ " + many(bugs.filter((b) => b.kind !== "feature").length) + "</span><span>комбо ×" + mult() + "</span><span class='r'>Антон · вайбкодинг</span>"; }
  const many = (n) => n + (n % 10 === 1 && n % 100 !== 11 ? " баг" : n % 10 > 1 && n % 10 < 5 && (n % 100 < 10 || n % 100 > 20) ? " бага" : " багов");
  const mult = () => Math.min(5, 1 + Math.floor(combo / 6));
  function hint(t, c, sec) { say.innerHTML = '<div class="' + (c || "") + '">' + t + "</div>"; if (hint.t) g.stopTimer(hint.t); hint.t = g.after(sec || 1.8, () => { say.innerHTML = ""; }); }

  // ---------- Баги ----------
  function add(kind, x, y) {
    const k = BUGS[kind], b = { kind, k, hp: k.hp, r: k.r * (g.phone ? 1.12 : 1), x: x === undefined ? rand(60, cv.w - 60) : x, y: y === undefined ? -k.r - 4 : y, a: PI / 2, t: rand(9), sp: k.sp * (1 + Math.min(0.5, week * 0.12)) * rand(0.88, 1.16) * clamp(cv.h / 330, 0.8, 1.5), tx: 0, ty: 0, hit: 0, eat: 0, blink: k.blink || 0, vis: 1, legs: rand(9), wait: 0 };
    if (kind === "boss") { b.x = cv.w / 2; boss = b; hint("ЛЕГАСИ-МОНОЛИТ 2009 ГОДА", "bad", 2.6); snd.tone({ f: 80, f2: 50, t: 1.2, v: 0.45, type: "sawtooth", lp: 500 }); shake = 1; }
    aim(b); bugs.push(b); return b;
  }
  const aim = (b) => { b.tx = clamp(b.x + rand(-1, 1) * (b.kind === "boss" ? 60 : 170), 34, cv.w - 34); b.ty = b.y + rand(26, 80); };
  function spawn() { const L = Object.keys(D.kinds), s = L.reduce((q, k) => q + D.kinds[k], 0); let r = rand(s), k = L[0]; for (const x of L) { if ((r -= D.kinds[x]) <= 0) { k = x; break; } } add(k); if (k === "fast" && week > 0) add("fast"); }
  function squash(b, x, y, by) {
    const legs = b.k.c; b.hit = 1;
    if (--b.hp > 0) { snd.tone({ f: b.kind === "boss" ? 190 : 900, f2: b.kind === "boss" ? 90 : 500, t: 0.12, v: 0.25, type: "square", lp: 2200 }); puff(x, y, legs[0], b.kind === "boss" ? 9 : 5); b.y -= b.kind === "boss" ? 5 : 8; if (b.kind === "boss" && b.hp % 6 === 0) for (let i = 0; i < 2; i++) add("mini", b.x + rand(-50, 50), b.y + 30); mark(x, y, b.kind === "boss" ? pick(["АЙ", "2009!", "ЗА ЧТО", "jQuery!"]) : "ДЗЫНЬ", "#c3ccd8"); return; }
    bugs.splice(bugs.indexOf(b), 1); goo.push({ x: b.x, y: b.y, r: b.r, c: legs[1], t: 0, s: irand(99) }); puff(b.x, b.y, legs[0], b.kind === "boss" ? 70 : 13);
    if (b.kind === "feature") { combo = 0; score = Math.max(0, score - 50); mark(b.x, b.y, "ЭТО БЫЛА ФИЧА! −50", "#ff8ac4"); hint("Это не баг, это фича!", "bad"); snd.bad(); log("менеджер: «где фича?!» 😭", "e"); status(); return; }
    killed++; combo++; bestCombo = Math.max(bestCombo, combo); const p = b.k.pts * mult(); score += p; if (!by) charge = Math.min(1, charge + (b.kind === "boss" ? 0.5 : 0.056)); mark(b.x, b.y, "+" + p + (Math.random() < 0.2 ? " " + pick(GOT) : ""), "#39ff88"); snd.splat(); snd.tone({ f: 420 + Math.min(combo, 24) * 26, t: 0.07, v: 0.13, type: "triangle" });
    if (combo && combo % 6 === 0 && mult() > 1 && combo <= 24) { hint("КОМБО ×" + mult(), "ok", 1); snd.chord([523, 659, 784], { t: 0.2, v: 0.1, step: 0.04 }); }
    if (b.kind === "leak" && b.r > 20) { mark(b.x, b.y + 18, "УТЕЧКА!", "#c9a5ff"); for (let i = 0; i < 3; i++) add("mini", b.x + rand(-26, 26), b.y + rand(-12, 6)); }
    if (b.kind === "boss") { boss = null; shake = 1.4; hint("МОНОЛИТ РАСПИЛЕН НА МИКРОСЕРВИСЫ", "ok", 2.6); snd.win(); g.party(undefined, undefined, 60, ["💾", "☕", "{ }"]); }
    if (Math.random() < 0.055 && !cups.length) cups.push({ x: clamp(b.x, 40, cv.w - 40), y: b.y, t: 0 });
    status();
  }
  function miss(b) { // баг дошёл до прода
    bugs.splice(bugs.indexOf(b), 1);
    if (b.kind === "feature") { features++; score += 60; mark(b.x, floorY() - 14, "ФИЧА В ПРОДЕ +60", "#ff8ac4"); snd.ok(); log("✓ фича уехала в прод. Пользователи рады", "ok"); status(); return; }
    lives -= b.kind === "boss" ? 3 : 1; lost++; combo = 0; red = 1; shake = 1; snd.bad(); log("✗ ERROR: баг в проде! " + pick(["Телефон начинает звонить", "Лёха уже пишет в чат", "Кнопка «купить» теперь продаёт сайт", "Ира смотрит с укором"]), "e"); if (navigator.vibrate && g.touch) navigator.vibrate(60); status(); if (lives <= 0) fail();
  }
  const puff = (x, y, c, n) => { for (let i = 0; i < n && bits.length < 240; i++) { const a = rand(PI * 2), v = rand(30, 170); bits.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 50, c, t: 0, l: rand(0.35, 0.8), ch: Math.random() < 0.45 ? pick(["{", "}", ";", "(", ")", "=", "!", "0", "1", "</>"]) : "", s: rand(2, 5) }); } };
  const mark = (x, y, s, c) => marks.push({ x: clamp(x, 60, cv.w - 60), y: Math.max(22, y), s, c, t: 0 });

  // ---------- Тапок ----------
  function slap(x, y) {
    if (mode !== "play") return; slaps.push({ x, y, t: 0 }); let best = null, bd = 1e9; const pad = g.touch ? 20 : 8;
    for (const c of cups) if (Math.hypot(c.x - x, c.y - y) < 32) { cups.length = 0; slowT = 6; hint("КОФЕ: баги засыпают", "ok"); snd.coin(); return; }
    for (const b of bugs) { const d = Math.hypot(b.x - x, b.y - y) - b.r; if (d < pad && d < bd) { bd = d; best = b; } }
    if (!best) { snd.tick(0.6); if (!g.touch && combo > 0) { combo = Math.max(0, combo - 3); status(); } return; }
    if (best.blink > 0 && g.touch) return jump(best); squash(best, x, y); status();
  }
  function jump(b) { b.blink--; puff(b.x, b.y, "#a8f0ff", 8); mark(b.x, b.y, "у меня не воспроизводится", "#a8f0ff"); b.x = clamp(b.x + pick([-1, 1]) * rand(90, 190), 40, cv.w - 40); b.y = Math.max(20, b.y - rand(10, 40)); b.vis = 0; aim(b); snd.whoosh(); }
  function vibe() { if (mode !== "play" || charge < 1) return; charge = 0; vibeT = 5; hint("ВАЙБ-РЕЖИМ: нейросеть чинит сама", "ok", 2); snd.chord([392, 494, 587, 784, 988], { t: 0.6, v: 0.13, step: 0.06 }); log("✨ нейросеть: «Отличный вопрос! Удаляю баги…»", "ok"); }

  g.pointer(cv.el, { down(p) { mouse.x = p.x; mouse.y = p.y; slap(p.x, p.y); }, move(p) { mouse.x = p.x; mouse.y = p.y; }, hover(p) { mouse.x = p.x; mouse.y = p.y; }, leave() { mouse.x = mouse.y = -999; } });
  g.keys((e, down) => { if (e.code === "Space" && mode === "play") { if (down) vibe(); return true; } if (e.code === "Enter" && down && mode === "between") { const b = g.stage.querySelector(".g-screen .main"); if (b) b.click(); return true; } return false; });

  // ============================================================
  // Ход игры
  // ============================================================
  function start() { lives = 3; score = combo = bestCombo = killed = charge = lost = features = eaten = week = 0; vibeT = slowT = 0; term.innerHTML = ""; begin(0); }
  function begin(i) { week = i; open(i < DAYS.length ? DAYS[i] : Object.assign({}, OVER, { gap: Math.max(0.5, OVER.gap - (i - DAYS.length) * 0.07), name: OVER.name + (i > DAYS.length ? " №" + (i - DAYS.length + 1) : "") }), i); g.closeScreen(); mode = "play"; hint(D.name + "<small>" + D.tip + "</small>", "", 2.8); log("─── " + D.name + " ───", "d"); snd.chord([330, 440], { t: 0.25, v: 0.12, step: 0.1 }); }
  function done() {
    mode = "between"; bugs.forEach((b) => { if (b.kind !== "feature") puff(b.x, b.y, b.k.c[0], 10); }); bugs.length = 0; boss = null; const bonus = 100 * (week + 1) + lives * 50; score += bonus; status(); log("✓ задеплоено. Прод жив! +" + bonus, "ok"); snd.win(); pipe.forEach((p) => { p.className = "ok"; });
    g.after(1, () => {
      if (mode !== "between") return;
      if (week === DAYS.length - 1) { g.party(undefined, undefined, 110, ["🚀", "🎉", "☕"]); const r = g.record("score", score); g.screen({ title: "Пятница, 18:00. Прод жив!", text: "Антон задеплоил в пятницу и остался человеком. Такое бывает раз в году.", fresh: r.isNew, stats: res(), buttons: [["Остаться сверхурочно", () => begin(week + 1), "main"], ["Домой", menu]] }); }
      else { lives = Math.min(3, lives + 1); const n = DAYS[week + 1] || OVER; g.screen({ title: D.name.split(",")[0] + " закрыт", text: "Дальше: <b>" + n.name + "</b>. " + n.tip + (/[!?]$/.test(n.tip) ? "" : "."), stats: [[num(score), "очки"], [killed, "багов раздавлено"], ["♥".repeat(lives), "прод"]], buttons: [["Дальше", () => begin(week + 1), "main"]] }); }
    });
  }
  const res = () => [[num(score), "очки"], [killed, "багов раздавлено"], [bestCombo, "лучшее комбо"], [features, "фич в проде"], [eaten, "букв съедено"]];
  function fail() {
    mode = "over"; snd.lose(); red = 1.6; shake = 1.8; log("✗ prod is down. Откатываю…", "e"); const r = g.record("score", score);
    g.after(0.9, () => { const s = g.screen({ title: "Прод упал", html: '<div class="an-502"><h3>502 Bad Gateway</h3><hr><p>nginx/1.27 (Anton edition)</p></div>', text: week >= 4 ? "В пятницу вечером. Классика." : D.name + ". Антон говорит, что это не он.", fresh: r.isNew && score > 0, stats: res(), buttons: [["Откатить и ещё раз", start, "main"], ["Меню", menu]] }); s.classList.add("an-down"); });
  }
  function menu() { mode = "menu"; open(DAYS[0], 0); term.innerHTML = ""; log("$ ssh anton@prod"); log("добро пожаловать. Последний деплой: только что", "d"); const b = g.best("score"); g.screen({ title: "Деплой в пятницу", text: "По коду ползут баги. " + (g.touch ? "Бей их пальцем" : "Бей их тапком") + ", пока идёт деплой. Три бага в проде — и сайт упал.", html: '<div class="an-who">' + [["bug", "баг", "1 удар"], ["fast", "гонка", "быстрая"], ["legacy", "легаси", "3 удара"], ["feature", "фича", "не бить!"]].map((x) => '<span><canvas data-k="' + x[0] + '" width="116" height="92"></canvas><b>' + x[1] + "</b>" + x[2] + "</span>").join("") + "</div>", stats: b ? [[num(b), "рекорд"]] : null, buttons: [["Деплоить", start, "main"]] }); g.stage.querySelectorAll(".an-who canvas").forEach((c) => { const q = c.getContext("2d"); q.scale(2, 2); q.translate(29, 24); drawBug(q, { kind: c.dataset.k, k: BUGS[c.dataset.k], r: 15, x: 0, y: 0, a: PI / 2, legs: 1, t: 1, hit: 0, vis: 1, hp: 3 }, 1); }); }

  // ============================================================
  // Рисуем
  // ============================================================
  function drawBug(q, b, t) { // жук смотрит по направлению a
    const r = b.r, c = b.k.c, s = b.hit > 0 ? 1 + b.hit * 0.14 : 1, still = b.wait > 0; q.save(); q.translate(b.x, b.y); q.globalAlpha *= 0.15 + 0.85 * b.vis; q.fillStyle = "rgba(0,0,0,.34)"; q.beginPath(); q.ellipse(3, 6, r * 1.05, r * 0.86, 0, 0, 7); q.fill(); q.rotate(b.a + PI / 2); q.scale(s, s / (b.hit > 0 ? 1 + b.hit * 0.2 : 1));
    q.lineCap = "round"; q.strokeStyle = c[2]; q.lineWidth = Math.max(1.6, r * 0.14); // лапки
    for (let i = 0; i < 3; i++) for (const k of [-1, 1]) { const w = still ? 0 : Math.sin(b.legs + i * 2.1 + (k > 0 ? PI : 0)) * 0.32, y = (i - 1) * r * 0.5, a = (i - 1) * 0.55 + w; q.beginPath(); q.moveTo(k * r * 0.5, y); q.lineTo(k * r * 1.12, y + Math.sin(a) * r * 0.5 - r * 0.1); q.lineTo(k * r * 1.42, y + Math.sin(a) * r * 0.9 + r * 0.2); q.stroke(); }
    q.lineWidth = Math.max(1.3, r * 0.09); for (const k of [-1, 1]) { q.beginPath(); q.moveTo(k * r * 0.2, -r * 0.95); q.quadraticCurveTo(k * r * 0.35, -r * 1.5, k * r * (0.62 + Math.sin(t * 6 + k) * 0.06), -r * 1.55); q.stroke(); q.fillStyle = c[0]; q.beginPath(); q.arc(k * r * 0.62, -r * 1.55, r * 0.09, 0, 7); q.fill(); }
    q.fillStyle = c[2]; q.beginPath(); q.arc(0, -r * 0.72, r * 0.48, 0, 7); q.fill(); // голова
    const gr = q.createRadialGradient(-r * 0.3, -r * 0.3, r * 0.1, 0, 0, r * 1.15); gr.addColorStop(0, c[0]); gr.addColorStop(0.55, c[1]); gr.addColorStop(1, c[2]); q.fillStyle = gr; q.beginPath(); q.ellipse(0, r * 0.12, r * 0.78, r * 0.92, 0, 0, 7); q.fill();
    q.strokeStyle = c[2]; q.lineWidth = Math.max(1, r * 0.08); q.beginPath(); q.moveTo(0, -r * 0.7); q.lineTo(0, r); q.stroke();
    if (b.kind === "legacy" || b.kind === "boss") { q.fillStyle = "rgba(30,38,52,.5)"; for (const p of [[-0.4, -0.15], [0.4, -0.15], [-0.36, 0.4], [0.36, 0.4]]) { q.beginPath(); q.arc(p[0] * r, p[1] * r, r * 0.085, 0, 7); q.fill(); } q.strokeStyle = "rgba(255,255,255,.28)"; q.lineWidth = r * 0.07; q.beginPath(); q.moveTo(-r * 0.62, r * 0.12); q.lineTo(r * 0.62, r * 0.12); q.stroke(); if (b.hp < b.k.hp) { q.strokeStyle = "#0a0f16"; q.lineWidth = r * 0.06; q.beginPath(); q.moveTo(-r * 0.3, -r * 0.5); q.lineTo(-r * 0.1, -r * 0.1); q.lineTo(-r * 0.35, r * 0.2); if (b.hp < b.k.hp * 0.5) { q.moveTo(r * 0.5, -r * 0.3); q.lineTo(r * 0.15, r * 0.1); q.lineTo(r * 0.4, r * 0.6); } q.stroke(); } }
    else if (b.kind !== "feature") { q.fillStyle = "rgba(0,0,0,.24)"; for (const p of [[-0.38, -0.1, 0.15], [0.38, -0.1, 0.15], [-0.32, 0.45, 0.12], [0.32, 0.45, 0.12]]) { q.beginPath(); q.arc(p[0] * r, p[1] * r, p[2] * r, 0, 7); q.fill(); } }
    q.fillStyle = "rgba(255,255,255,.34)"; q.beginPath(); q.ellipse(-r * 0.32, -r * 0.3, r * 0.14, r * 0.26, 0.5, 0, 7); q.fill();
    for (const k of [-1, 1]) { q.fillStyle = b.kind === "boss" ? "#ffe14d" : "#fff"; q.beginPath(); q.arc(k * r * 0.22, -r * 0.86, r * 0.17, 0, 7); q.fill(); q.fillStyle = "#0b0f0c"; q.beginPath(); q.arc(k * r * 0.22, -r * 0.92, r * 0.085, 0, 7); q.fill(); }
    if (b.kind === "feature") { q.fillStyle = "#ffe14d"; q.strokeStyle = "#8a5a00"; q.lineWidth = 1; for (const k of [-1, 1]) { q.beginPath(); q.moveTo(0, -r * 0.42); q.lineTo(k * r * 0.62, -r * 0.78); q.lineTo(k * r * 0.62, -r * 0.1); q.closePath(); q.fill(); q.stroke(); } q.beginPath(); q.arc(0, -r * 0.42, r * 0.15, 0, 7); q.fill(); q.stroke(); q.fillStyle = "#fff"; q.font = "800 " + r * 0.72 + "px 'JetBrains Mono'"; q.textAlign = "center"; q.textBaseline = "middle"; q.fillText("♥", 0, r * 0.4); }
    if (b.hit > 0) { q.globalAlpha = b.hit * 0.7; q.fillStyle = "#fff"; q.beginPath(); q.ellipse(0, 0, r * 0.85, r * 1.1, 0, 0, 7); q.fill(); }
    q.restore();
  }
  function shoe(q, s) { // тапок бьёт и исчезает
    const u = s.t / 0.22, k = u < 0.35 ? lerp(1.7, 1, u / 0.35) : 1; q.save(); q.translate(s.x, s.y); q.rotate(-0.5); q.scale(k, k); q.globalAlpha = u < 0.35 ? 0.5 + u : 1 - (u - 0.35) / 0.65; q.fillStyle = "#2c4d8f"; q.beginPath(); q.ellipse(0, 4, 17, 33, 0, 0, 7); q.fill(); q.fillStyle = "#4b7be0"; q.beginPath(); q.ellipse(0, 6, 12.5, 27, 0, 0, 7); q.fill(); q.fillStyle = "#ff5468"; q.beginPath(); q.moveTo(-18, -4); q.quadraticCurveTo(-17, -31, 0, -31); q.quadraticCurveTo(17, -31, 18, -4); q.quadraticCurveTo(0, -12, -18, -4); q.fill(); q.strokeStyle = "rgba(255,255,255,.75)"; q.lineWidth = 2; q.setLineDash([3, 3]); q.beginPath(); q.moveTo(-15, -9); q.quadraticCurveTo(0, -16, 15, -9); q.stroke(); q.restore();
  }

  g.onResize(() => { if (rows.length) metrics(); });
  g.loop((dt, t) => {
    const W = cv.w, H = cv.h, fy = floorY(); shake = Math.max(0, shake - dt * 3); red = Math.max(0, red - dt * 1.6); slowT = Math.max(0, slowT - dt);
    if (mode === "play") {
      // деплой: последние проценты тянутся
      const old = prog; prog = Math.min(1, prog + dt / D.sec * (prog > 0.9 ? 0.6 : 1.07)); const st = Math.min(3, Math.floor(prog * 4)); if (st !== stageI) { stageI = st; pipe.forEach((p, i) => { p.className = i < st ? "ok" : i === st ? "on" : ""; if (i < st) p.querySelector("u").style.width = "100%"; }); log("▶ " + STAGES[st] + "…", "d"); if (st) snd.tone({ f: 700 + st * 120, t: 0.09, v: 0.1 }); }
      pipe[st].querySelector("u").style.width = ((prog * 4 - st) * 100).toFixed(1) + "%"; if ((sinceLog += dt) > 2.3) { sinceLog = 0; log(pick(LOG[st])); }
      if (D.boss && !boss && old < 0.45 && prog >= 0.45) add("boss");
      if ((spawnT -= dt) <= 0 && bugs.length < D.max + (boss ? 1 : 0) && prog < 0.985) { spawn(); spawnT = D.gap * rand(0.65, 1.3) * (boss ? 1.5 : 1); status(); }
      if (prog >= 1) { if (boss) prog = 0.985; else done(); }
      if (vibeT > 0) { vibeT -= dt; if ((nextT -= dt) <= 0) { nextT = 0.17; const L = bugs.filter((b) => b.kind !== "feature" && b.y > 4).sort((a, b) => b.y - a.y), b = L[0]; if (b) { slaps.push({ x: b.x, y: b.y, t: 0, ai: true }); squash(b, b.x, b.y, true); } } }
    }
    vibeFill.style.width = (vibeT > 0 ? (vibeT / 5) * 100 : charge * 100) + "%"; vibeBtn.classList.toggle("ready", charge >= 1 && mode === "play"); vibeBtn.classList.toggle("run", vibeT > 0);
    // баги ползут к проду и едят буквы
    for (const b of bugs.slice()) {
      b.t += dt; b.hit = Math.max(0, b.hit - dt * 6); if (mode !== "play") continue; const slow = slowT > 0 ? 0.35 : 1; b.vis = Math.min(1, b.vis + dt * 1.4);
      if (b.blink > 0 && !g.touch && Math.hypot(b.x - mouse.x, b.y - mouse.y) < b.r + 34) { jump(b); continue; }
      if (b.k.grow && b.r < 31) b.r += dt * 2.1; b.wait -= dt * slow; if (b.wait > 0) continue; const dx = b.tx - b.x, dy = b.ty - b.y, d = Math.hypot(dx, dy); if (d < 7) { aim(b); continue; }
      let da = Math.atan2(dy, dx) - b.a; da = Math.atan2(Math.sin(da), Math.cos(da)); b.a += da * Math.min(1, dt * 5); const v = b.sp * slow * (b.kind === "fast" ? 0.35 + 1.3 * Math.max(0, Math.sin(b.t * 3)) : 1); b.x = clamp(b.x + Math.cos(b.a) * v * dt, 16, W - 16); b.y += Math.sin(b.a) * v * dt; b.legs += v * dt * 0.34;
      const l = letter(b.x + Math.cos(b.a) * b.r * 0.8, b.y + Math.sin(b.a) * b.r * 0.8); if (l && b.kind !== "feature") { l.eaten = true; eaten++; dirty = true; b.eat++; if (b.eat % 3 === 0) b.wait = 0.16; if (b.kind === "boss") for (let i = 0; i < 6; i++) { const m = letter(b.x + rand(-1, 1) * b.r, b.y + rand(-1, 1) * b.r); if (m) m.eaten = true; } }
      if (b.y > fy - 2) miss(b);
    }
    if (dirty) drawCode();
    ctx.clearRect(0, 0, W, H); ctx.save(); if (shake > 0) ctx.translate(rand(-1, 1) * shake * 5, rand(-1, 1) * shake * 5);
    ctx.fillStyle = "rgba(57,255,136,.035)"; ctx.fillRect(0, y0 + (Math.floor(t / 2.4) % Math.max(1, rows.length)) * lh - lh / 2, W, lh);
    for (let i = goo.length - 1; i >= 0; i--) { const q = goo[i]; q.t += dt; if (q.t > 5) { goo.splice(i, 1); continue; } ctx.globalAlpha = (1 - q.t / 5) * 0.34; ctx.fillStyle = q.c; for (let k = 0; k < 7; k++) { const a = k * 0.9 + q.s, r = q.r * (0.3 + ((q.s * (k + 3)) % 7) / 12); ctx.beginPath(); ctx.arc(q.x + Math.cos(a) * r * 1.4, q.y + Math.sin(a) * r * 1.2, r * 0.62, 0, 7); ctx.fill(); } ctx.globalAlpha = 1; }
    ctx.drawImage(layer, 0, 0, W, H);
    // прод — полоса внизу
    const pg = ctx.createLinearGradient(0, fy - 16, 0, H); pg.addColorStop(0, "rgba(57,255,136,0)"); pg.addColorStop(0.4, red > 0 ? "rgba(255,60,80,.35)" : "rgba(57,255,136,.15)"); pg.addColorStop(1, red > 0 ? "rgba(255,60,80,.6)" : "rgba(57,255,136,.3)"); ctx.fillStyle = pg; ctx.fillRect(0, fy - 16, W, H - fy + 16); ctx.fillStyle = red > 0 ? "#ff5468" : "#39ff88"; ctx.fillRect(0, fy, W, 2); ctx.font = "700 12px 'JetBrains Mono', monospace"; ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.fillText(red > 0 ? "▼ ПРОД ГОРИТ ▼" : "▼ ПРОД. БАГАМ НЕЛЬЗЯ ▼", W / 2, fy + 14);
    cups.forEach((c) => { c.t += dt; const y = c.y + Math.sin(c.t * 3) * 4; ctx.font = "30px serif"; ctx.shadowColor = "#ffcb6b"; ctx.shadowBlur = 16; ctx.fillText("☕", c.x, y); ctx.shadowBlur = 0; if (c.t > 7) cups.length = 0; });
    bugs.forEach((b) => drawBug(ctx, b, t));
    if (boss) { const w = 130; ctx.fillStyle = "rgba(0,0,0,.6)"; const by = Math.max(6, boss.y - 104); ctx.fillRect(boss.x - w / 2, by, w, 8); ctx.fillStyle = "#ff5468"; ctx.fillRect(boss.x - w / 2 + 1, by + 1, (w - 2) * boss.hp / boss.k.hp, 6); }
    if (slowT > 0) { ctx.fillStyle = "rgba(255,203,107,.05)"; ctx.fillRect(0, 0, W, H); }
    if (vibeT > 0) { ctx.strokeStyle = "hsl(" + ((t * 240) % 360) + " 95% 65%)"; ctx.lineWidth = 4; ctx.globalAlpha = 0.8; ctx.strokeRect(2, 2, W - 4, H - 4); ctx.globalAlpha = 1; }
    for (let i = bits.length - 1; i >= 0; i--) { const p = bits[i]; p.t += dt; if (p.t > p.l) { bits.splice(i, 1); continue; } p.vy += 420 * dt; p.x += p.vx * dt; p.y += p.vy * dt; ctx.globalAlpha = 1 - p.t / p.l; ctx.fillStyle = p.c; if (p.ch) { ctx.font = "700 14px 'JetBrains Mono', monospace"; ctx.fillText(p.ch, p.x, p.y); } else ctx.fillRect(p.x - p.s / 2, p.y - p.s / 2, p.s, p.s); } ctx.globalAlpha = 1;
    for (let i = slaps.length - 1; i >= 0; i--) { const s = slaps[i]; s.t += dt; if (s.t > 0.22) { slaps.splice(i, 1); continue; } if (s.ai) { ctx.globalAlpha = 1 - s.t / 0.22; ctx.strokeStyle = "#b9f7ff"; ctx.lineWidth = 3; ctx.beginPath(); let x = s.x + 40, y = -4; ctx.moveTo(x, y); for (let k = 1; k <= 6; k++) ctx.lineTo(lerp(s.x + 40, s.x, k / 6) + (k < 6 ? rand(-14, 14) : 0), lerp(-4, s.y, k / 6)); ctx.stroke(); ctx.globalAlpha = 1; } else shoe(ctx, s); }
    ctx.lineJoin = "round"; ctx.textAlign = "center"; for (let i = marks.length - 1; i >= 0; i--) { const m = marks[i]; m.t += dt; if (m.t > 1) { marks.splice(i, 1); continue; } ctx.globalAlpha = 1 - m.t * m.t; ctx.font = "800 15px 'JetBrains Mono', monospace"; ctx.lineWidth = 4; ctx.strokeStyle = "rgba(6,12,8,.85)"; ctx.strokeText(m.s, m.x, m.y - m.t * 34); ctx.fillStyle = m.c; ctx.fillText(m.s, m.x, m.y - m.t * 34); } ctx.globalAlpha = 1;
    ctx.restore(); if (red > 0) { ctx.fillStyle = "rgba(255,50,70," + Math.min(0.3, red * 0.25) + ")"; ctx.fillRect(0, 0, W, H); }
  });
  g.debug = { bugs, start, begin, add, slap, menu, done, fail, get s() { return { mode, week, prog: +prog.toFixed(2), lives, score, combo, killed, charge: +charge.toFixed(2), bugs: bugs.length }; }, set(o) { if (o.prog !== undefined) prog = o.prog; if (o.charge !== undefined) charge = o.charge; if (o.lives !== undefined) lives = o.lives; } };
  (document.fonts && document.fonts.load ? document.fonts.load("500 14px 'JetBrains Mono'") : Promise.resolve()).then(() => { if (g.alive && rows.length) metrics(); });
  menu();
});
