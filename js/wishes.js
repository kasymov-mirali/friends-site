// ============================================================
// Стена пожеланий для Мирали (на главной, под ёлкой).
// Пожелания хранятся в бесплатной базе Supabase.
// Чтобы включить: впиши ниже адрес проекта и публичный ключ
// (Supabase → Project Settings → API Keys → Publishable key). Он публичный,
// его можно держать на сайте: права задаются правилами в базе.
// ============================================================
(function () {
  var SUPABASE_URL = "https://ymlkrvrlhkyeenxuwlin.supabase.co"; // адрес проекта Supabase
  var SUPABASE_ANON_KEY = "sb_publishable_i5icD1WyYAPyrKF5VkC4pg_DerETSUA"; // публичный ключ (Publishable key)

  var box = document.getElementById("wishes");
  if (!box) return;

  var ready = SUPABASE_URL && SUPABASE_ANON_KEY;
  var API = SUPABASE_URL.replace(/\/$/, "") + "/rest/v1/wishes";
  var HEADERS = { apikey: SUPABASE_ANON_KEY, "Content-Type": "application/json" };
  // Старый ключ anon (JWT) нужно дублировать в Authorization; новый sb_publishable_ — нет
  if (SUPABASE_ANON_KEY.indexOf("sb_") !== 0) HEADERS.Authorization = "Bearer " + SUPABASE_ANON_KEY;

  function esc(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }

  function when(iso) {
    var d = new Date(iso);
    if (isNaN(d)) return "";
    return d.toLocaleDateString("ru-RU", { day: "numeric", month: "long" }) + ", " +
      d.toLocaleTimeString("ru-RU", { hour: "2-digit", minute: "2-digit" });
  }

  box.innerHTML =
    '<h2 class="wishes-title">💌 Пожелание для Мирали</h2>' +
    '<div class="wishes-opt">(не обязательно)</div>' +
    '<p class="wishes-lead">Мирали сделал этот сайт для всех нас. Оставь ему пару тёплых слов на Новый год ✨</p>' +
    '<form class="wish-form" id="wish-form" autocomplete="off">' +
      '<img class="env-fir" src="assets/scene/corner.webp" alt="" loading="lazy" decoding="async">' +
      '<img class="env-fir r" src="assets/scene/corner.webp" alt="" loading="lazy" decoding="async">' +
      '<input name="name" maxlength="40" placeholder="Твоё имя" required>' +
      '<textarea name="text" maxlength="500" rows="3" placeholder="Пожелание для Мирали…" required></textarea>' +
      '<div class="wish-form-row"><span class="wish-count">0 / 500</span>' +
      '<button type="submit">Отправить ✨</button></div>' +
      '<div class="wish-status" aria-live="polite"></div>' +
    "</form>" +
    '<div class="wish-list" id="wish-list"></div>';

  var form = document.getElementById("wish-form");
  var list = document.getElementById("wish-list");
  var status = form.querySelector(".wish-status");
  var counter = form.querySelector(".wish-count");
  var btn = form.querySelector("button");

  form.text.addEventListener("input", function () {
    counter.textContent = form.text.value.length + " / 500";
  });

  // Пока база не подключена — форма неактивна
  if (!ready) {
    form.classList.add("off");
    [form.name, form.text, btn].forEach(function (el) { el.disabled = true; });
    list.innerHTML = '<div class="wish-empty">Стена пожеланий скоро откроется 🎄</div>';
    return;
  }

  function render(items) {
    if (!items.length) {
      list.innerHTML = ""; // пожеланий ещё нет — под конвертом просто ничего не пишем
      return;
    }
    list.innerHTML = items.map(function (w) {
      return '<div class="wish-note"><p>' + esc(w.text) + "</p>" +
        "<b>— " + esc(w.name) + "</b><small>" + when(w.created_at) + "</small></div>";
    }).join("");
  }

  function load() {
    fetch(API + "?select=name,text,created_at&order=created_at.desc&limit=200", { headers: HEADERS })
      .then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); })
      .then(render)
      .catch(function () {
        list.innerHTML = '<div class="wish-empty">Не получилось загрузить пожелания. Обнови страницу чуть позже.</div>';
      });
  }

  form.addEventListener("submit", function (e) {
    e.preventDefault();
    var name = form.name.value.trim();
    var text = form.text.value.trim();
    if (!name || !text) return;

    // Не чаще одного пожелания в 30 секунд с одного устройства
    var last = 0;
    try { last = +localStorage.getItem("wishSent") || 0; } catch (err) {}
    if (Date.now() - last < 30000) {
      status.textContent = "Подожди немного перед следующим пожеланием 🙂";
      return;
    }

    btn.disabled = true;
    status.textContent = "Отправляю…";
    fetch(API, {
      method: "POST",
      headers: Object.assign({ Prefer: "return=minimal" }, HEADERS),
      body: JSON.stringify({ name: name, text: text })
    })
      .then(function (r) {
        if (!r.ok) throw new Error(r.status);
        try { localStorage.setItem("wishSent", String(Date.now())); } catch (err) {}
        form.text.value = "";
        counter.textContent = "0 / 500";
        status.textContent = "Спасибо! Пожелание на стене 💌";
        if (window.fxBurst) {
          var r2 = btn.getBoundingClientRect();
          window.fxBurst(r2.left + r2.width / 2, r2.top);
        }
        load();
      })
      .catch(function () {
        status.textContent = "Не отправилось 😔 Попробуй ещё раз.";
      })
      .then(function () { btn.disabled = false; });
  });

  load();
})();
