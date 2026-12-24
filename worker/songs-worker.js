// ============================================================
// Посредник для песен «Чихнят» (Cloudflare Worker).
//
// Сайт присылает сюда песню, а посредник сам сохраняет её в репозиторий
// на GitHub: файл — в friends/<имя>/music/, запись — в список
// friends/<имя>/music/uploads.json. Через ~минуту GitHub Pages обновляется,
// и песню слышат все, на любом устройстве.
//
// Защита (без кодов и паролей):
//  - принимаются только аудиофайлы: проверяется содержимое, а не название;
//  - до 15 МБ на песню;
//  - не больше 10 песен в час с одного интернета на одну страницу;
//  - удалить песню может только тот, кто её добавил: при загрузке браузер
//    получает секретный ключ, а в репозитории хранится только его отпечаток.
//
// Секрет (Cloudflare → Worker → Settings → Variables and Secrets):
//   GITHUB_TOKEN — токен GitHub с доступом только к репозиторию friends-site
//   (Contents: Read and write). В этом файле секретов нет.
// ============================================================

const REPO = "kasymov-mirali/friends-site";
const BRANCH = "main";
const SITE = "https://kasymov-mirali.github.io"; // откуда разрешены запросы
const MAX_BYTES = 15 * 1024 * 1024;               // до 15 МБ на песню
const MIN_BYTES = 20 * 1024;                      // меньше — это точно не песня
const PER_HOUR = 10;                              // песен в час с одного интернета на страницу
const MAX_PER_PAGE = 80;                          // всего загруженных песен на странице
const FILE_RE = /^music\/u-[0-9]{8}-[0-9a-f]{6}\.(mp3|m4a|aac|ogg|flac|wav)$/;

export default {
  async fetch(req, env) {
    const cors = corsHeaders(req);
    if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: cors });
    const path = new URL(req.url).pathname;
    try {
      if (req.method === "POST" && path === "/upload") return json(await upload(req, env), 200, cors);
      if (req.method === "POST" && path === "/delete") return json(await remove(req, env), 200, cors);
      if (path === "/") return json({ ok: true, hello: "Чихнята: песни" }, 200, cors);
      return json({ ok: false, error: "Нет такого адреса" }, 404, cors);
    } catch (e) {
      // понятная ошибка для человека — как есть, остальное — в журнал Cloudflare
      if (!e.userMessage) console.log(e && e.stack ? e.stack : String(e));
      return json(
        { ok: false, error: e.userMessage || "Что-то пошло не так, попробуй ещё раз" },
        e.userMessage ? e.status : 502,
        cors
      );
    }
  }
};

// ---------- Загрузить песню ----------
async function upload(req, env) {
  checkOrigin(req);
  const form = await req.formData().catch(() => fail("Не получилось прочитать запрос", 400));
  const slug = String(form.get("slug") || "");
  checkSlug(slug);

  const file = form.get("file");
  if (!file || typeof file === "string") fail("Файл не пришёл", 400);
  if (file.size > MAX_BYTES) fail("Файл больше 15 МБ — выбери песню поменьше", 413);
  if (file.size < MIN_BYTES) fail("Файл слишком маленький — это точно песня?", 400);
  const bytes = new Uint8Array(await file.arrayBuffer());
  const ext = sniff(bytes);
  if (!ext) fail("Это не похоже на песню (подходят mp3, m4a, ogg, flac, wav)", 415);

  const title = clean(form.get("title"), 80) || "Без названия";
  const artist = clean(form.get("artist"), 60);

  const gh = github(env);
  await gh.get(`friends/${slug}/data.js`).catch((e) => {
    if (e.status === 404) fail("Такой страницы нет", 404);
    throw e;
  });

  // кто загружает: отпечаток адреса (сам адрес нигде не хранится)
  const ip = req.headers.get("CF-Connecting-IP") || "?";
  const salt = await sha256("salt|" + env.GITHUB_TOKEN);
  const who = (await sha256(ip + "|" + salt)).slice(0, 16);

  const listPath = `friends/${slug}/music/uploads.json`;
  const { list } = await readList(gh, listPath);
  const hourAgo = Date.now() - 3600e3;
  if (list.filter((s) => s.who === who && Date.parse(s.added) > hourAgo).length >= PER_HOUR)
    fail("Слишком много песен подряд — передохни часок 🙂", 429);
  if (list.length >= MAX_PER_PAGE) fail("На этой странице уже очень много песен", 409);

  // сам файл
  const name = `u-${new Date().toISOString().slice(0, 10).replace(/-/g, "")}-${randHex(3)}.${ext}`;
  const filePath = `friends/${slug}/music/${name}`;
  const put = await gh.put(filePath, toB64(bytes), `Песня для ${slug}: ${artist ? artist + " — " : ""}${title} (с сайта)`);

  // запись в плейлист
  const key = randHex(16);
  const entry = {
    file: "music/" + name,
    title,
    artist,
    added: new Date().toISOString(),
    who,
    kh: await sha256(key), // отпечаток ключа для удаления
    sha: put.content.sha
  };
  try {
    await updateList(gh, listPath, (l) => (l.push(entry), l), `Плейлист ${slug}: + ${title}`);
  } catch (e) {
    // список не обновился — убираем файл, чтобы не висел без дела
    await gh.del(filePath, put.content.sha, `Откат: ${title}`).catch(() => {});
    throw e;
  }
  return { ok: true, file: entry.file, title, artist, deleteKey: key };
}

// ---------- Удалить песню (только своим ключом) ----------
async function remove(req, env) {
  checkOrigin(req);
  const body = await req.json().catch(() => ({}));
  const slug = String(body.slug || "");
  const file = String(body.file || "");
  const key = String(body.key || "");
  checkSlug(slug);
  if (!FILE_RE.test(file)) fail("Непонятная песня", 400);

  const gh = github(env);
  const listPath = `friends/${slug}/music/uploads.json`;
  const { list } = await readList(gh, listPath);
  const e = list.find((s) => s.file === file);
  if (!e) fail("Этой песни уже нет", 404);
  if (!key || (await sha256(key)) !== e.kh) fail("Удалить песню может только тот, кто её добавил", 403);

  await gh.del(`friends/${slug}/${file}`, e.sha, `Удалена песня ${slug}: ${e.title} (с сайта)`).catch((err) => {
    if (err.status !== 404) throw err;
  });
  await updateList(gh, listPath, (l) => l.filter((s) => s.file !== file), `Плейлист ${slug}: − ${e.title}`);
  return { ok: true };
}

// ---------- GitHub ----------
function github(env) {
  if (!env.GITHUB_TOKEN) fail("Посредник не настроен: нет GITHUB_TOKEN", 500);
  const base = `https://api.github.com/repos/${REPO}/contents/`;
  const headers = {
    Authorization: `Bearer ${env.GITHUB_TOKEN}`,
    Accept: "application/vnd.github+json",
    "User-Agent": "chihnyata-songs",
    "X-GitHub-Api-Version": "2022-11-28"
  };
  async function call(method, path, body) {
    const url = base + path.split("/").map(encodeURIComponent).join("/") + (method === "GET" ? `?ref=${BRANCH}` : "");
    const r = await fetch(url, { method, headers, body: body ? JSON.stringify(body) : undefined });
    const data = await r.json().catch(() => null);
    if (!r.ok) {
      const e = new Error(`GitHub ${method} ${path}: ${r.status} ${data && data.message}`);
      e.status = r.status;
      throw e;
    }
    return data;
  }
  return {
    get: (p) => call("GET", p),
    put: (p, b64, message, sha) => call("PUT", p, Object.assign({ message, content: b64, branch: BRANCH }, sha ? { sha } : {})),
    del: (p, sha, message) => call("DELETE", p, { message, sha, branch: BRANCH })
  };
}

async function readList(gh, path) {
  try {
    const d = await gh.get(path);
    const list = JSON.parse(fromB64(d.content));
    return { list: Array.isArray(list) ? list : [], sha: d.sha };
  } catch (e) {
    if (e.status === 404) return { list: [], sha: null };
    throw e;
  }
}

// Поменять список; если кто-то успел поменять его одновременно — перечитать и повторить
async function updateList(gh, path, change, message) {
  for (let i = 0; i < 4; i++) {
    const { list, sha } = await readList(gh, path);
    const text = JSON.stringify(change(list), null, 2) + "\n";
    try {
      return await gh.put(path, toB64(new TextEncoder().encode(text)), message, sha);
    } catch (e) {
      if (e.status !== 409 && e.status !== 422) throw e;
    }
  }
  fail("Сайт сейчас занят, попробуй ещё раз", 503);
}

// ---------- Проверки ----------
function checkSlug(slug) {
  if (!/^[a-z0-9-]{2,24}$/.test(slug)) fail("Непонятная страница", 400);
}

// Что за файл — по первым байтам, а не по названию
function sniff(b) {
  const at = (o, s) => [...s].every((c, i) => b[o + i] === c.charCodeAt(0));
  if (at(0, "ID3")) return "mp3";
  if (b[0] === 0xff && (b[1] & 0xe0) === 0xe0) return (b[1] & 0x06) === 0 ? "aac" : "mp3"; // кадр AAC или MP3
  if (at(4, "ftyp")) return "m4a";
  if (at(0, "OggS")) return "ogg";
  if (at(0, "fLaC")) return "flac";
  if (at(0, "RIFF") && at(8, "WAVE")) return "wav";
  return null;
}

function originOk(o) {
  return o === SITE || /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(o || "");
}
function checkOrigin(req) {
  if (!originOk(req.headers.get("Origin"))) fail("Запросы принимаются только с сайта Чихнят", 403);
}
function corsHeaders(req) {
  const o = req.headers.get("Origin");
  return {
    "Access-Control-Allow-Origin": originOk(o) ? o : SITE,
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type",
    "Access-Control-Max-Age": "86400",
    Vary: "Origin"
  };
}

// ---------- Мелочи ----------
function fail(message, status) {
  const e = new Error(message);
  e.userMessage = message;
  e.status = status || 400;
  throw e;
}
function json(data, status, headers) {
  return new Response(JSON.stringify(data), {
    status,
    headers: Object.assign({ "Content-Type": "application/json; charset=utf-8" }, headers)
  });
}
function clean(v, n) {
  return String(v || "").replace(/[\u0000-\u001f\u007f<>]/g, "").replace(/\s+/g, " ").trim().slice(0, n);
}
function randHex(n) {
  return [...crypto.getRandomValues(new Uint8Array(n))].map((x) => x.toString(16).padStart(2, "0")).join("");
}
async function sha256(s) {
  const d = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s));
  return [...new Uint8Array(d)].map((x) => x.toString(16).padStart(2, "0")).join("");
}
function toB64(u8) {
  if (typeof u8.toBase64 === "function") return u8.toBase64(); // быстрый встроенный способ
  let s = "";
  for (let i = 0; i < u8.length; i += 0x8000) s += String.fromCharCode.apply(null, u8.subarray(i, i + 0x8000));
  return btoa(s);
}
function fromB64(b64) {
  const bin = atob(String(b64 || "").replace(/\s/g, ""));
  const u8 = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i);
  return new TextDecoder().decode(u8);
}
