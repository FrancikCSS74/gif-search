const STORE_KEY = "gif-search-config";

const state = {
  apiKey: "",
  query: "",
  nextOffset: 0,
  loading: false,
  noMore: false,
};

const els = {
  form: document.getElementById("search-form"),
  input: document.getElementById("search-input"),
  searchBtn: document.getElementById("search-btn"),
  trendingBtn: document.getElementById("trending-btn"),
  results: document.getElementById("results"),
  status: document.getElementById("status"),
  sentinel: document.getElementById("sentinel"),
  settings: document.getElementById("settings"),
  openSettings: document.getElementById("open-settings"),
  closeSettings: document.getElementById("close-settings"),
  clearKey: document.getElementById("clear-key"),
  saveSettings: document.getElementById("save-settings"),
  provider: document.getElementById("provider"),
  apiKey: document.getElementById("api-key"),
};

function loadConfig() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORE_KEY) || "{}");
    state.apiKey = saved.apiKey || "";
  } catch {
    state.apiKey = "";
  }
}

function saveConfig() {
  localStorage.setItem(STORE_KEY, JSON.stringify({ apiKey: state.apiKey }));
}

function setStatus(msg) {
  if (msg) {
    els.status.textContent = msg;
    els.status.hidden = false;
  } else {
    els.status.hidden = true;
  }
}

async function giphyFetch(endpoint, params) {
  const url = new URL(`https://api.giphy.com/v1/gifs/${endpoint}`);
  url.searchParams.set("api_key", state.apiKey);
  for (const [k, v] of Object.entries(params)) {
    url.searchParams.set(k, v);
  }
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Giphy respondió ${res.status}`);
  return res.json();
}

function giphyMap(data, offset, hasMore) {
  return {
    items: (data.data || []).map((g) => ({
      id: g.id,
      url: g.images.downsized_medium.url,
      width: +g.images.downsized_medium.width || 200,
      height: +g.images.downsized_medium.height || 200,
      page: g.url,
      alt: g.title || "GIF",
    })),
    nextOffset: offset + (data.data?.length || 0),
    hasMore,
  };
}

async function giphySearch(q, offset) {
  const data = await giphyFetch("search", { q, limit: 24, offset, rating: "pg-13", lang: "es" });
  return giphyMap(data, offset, (data.pagination?.total_count || 0) > offset + 24);
}

async function giphyTrending(offset) {
  const data = await giphyFetch("trending", { limit: 24, offset, rating: "pg-13" });
  return giphyMap(data, offset, offset + 24 < 200);
}

async function fetchPage() {
  return state.query
    ? await giphySearch(state.query, state.nextOffset)
    : await giphyTrending(state.nextOffset);
}

function renderCard(item) {
  const card = document.createElement("a");
  card.className = "card";
  card.href = item.page;
  card.target = "_blank";
  card.rel = "noopener";

  const img = document.createElement("img");
  img.src = item.url;
  img.alt = item.alt;
  img.loading = "lazy";
  img.width = item.width;
  img.height = item.height;
  card.appendChild(img);

  const btn = document.createElement("button");
  btn.type = "button";
  btn.className = "copy";
  btn.textContent = "📋 Copiar enlace";
  btn.addEventListener("click", async (e) => {
    e.preventDefault();
    e.stopPropagation();
    await navigator.clipboard.writeText(item.url);
    btn.textContent = "✅ ¡Copiado!";
    setTimeout(() => (btn.textContent = "📋 Copiar enlace"), 1500);
  });
  card.appendChild(btn);

  return card;
}

async function loadMore(reset = false) {
  if (state.loading || (state.noMore && !reset)) return;

  if (reset) {
    els.results.innerHTML = "";
    state.nextOffset = 0;
    state.noMore = false;
  }

  if (!state.apiKey) {
    setStatus("⚠️ configura tu API key: pulsa ⚙️ config_api.sh abajo y sigue los pasos");
    return;
  }

  state.loading = true;
  els.searchBtn.disabled = true;
  els.trendingBtn.disabled = true;
  if (reset && !els.results.childElementCount) {
    setStatus(state.query ? "🔍 Buscando…" : "🔥 Cargando trending…");
  }

  try {
    const page = await fetchPage();
    setStatus("");
    for (const item of page.items) {
      els.results.appendChild(renderCard(item));
    }
    state.hasMore = page.hasMore;
    state.nextOffset = page.nextOffset;
    if (!page.items.length && reset) {
      setStatus(`Sin resultados para «${state.query}» 😕`);
      state.noMore = true;
    }
    if (!page.hasMore) state.noMore = true;
  } catch (err) {
    if (err.message.includes("403") || err.message.includes("401")) {
      setStatus("❌ La API key no es válida o expiró. Revisa la configuración.");
      els.settings.showModal();
    } else {
      setStatus(`❌ Error: ${err.message}`);
    }
    state.noMore = true;
  } finally {
    state.loading = false;
    els.searchBtn.disabled = false;
    els.trendingBtn.disabled = false;
  }
}

els.form.addEventListener("submit", (e) => {
  e.preventDefault();
  state.query = els.input.value.trim();
  loadMore(true);
});

els.trendingBtn.addEventListener("click", () => {
  els.input.value = "";
  state.query = "";
  loadMore(true);
});

const io = new IntersectionObserver(
  (entries) => {
    if (entries[0].isIntersecting && !state.noMore && els.results.childElementCount) {
      loadMore();
    }
  },
  { rootMargin: "600px" }
);
io.observe(els.sentinel);

els.openSettings.addEventListener("click", () => {
  els.apiKey.value = state.apiKey;
  els.settings.showModal();
});

els.closeSettings.addEventListener("click", () => els.settings.close());

els.clearKey.addEventListener("click", () => {
  state.apiKey = "";
  saveConfig();
  els.apiKey.value = "";
  els.settings.close();
  loadMore(true);
});

els.saveSettings.addEventListener("click", () => {
  state.apiKey = els.apiKey.value.trim();
  saveConfig();
  els.settings.close();
  loadMore(true);
});

loadConfig();
if (!state.apiKey) {
  els.settings.showModal();
}
loadMore(true);

/* ---- Modo oscuro / claro ---- */
const THEME_KEY = "site-theme";
const themeBtn = document.getElementById("theme-toggle");

function applyTheme(theme) {
  document.body.classList.toggle("light", theme === "light");
}

themeBtn.addEventListener("click", () => {
  const next = document.body.classList.contains("light") ? "dark" : "light";
  localStorage.setItem(THEME_KEY, next);
  applyTheme(next);
});

applyTheme(localStorage.getItem(THEME_KEY) || "dark");

/* ---- Fondo: puntos conectados ---- */
const bgCanvas = document.getElementById("bg");
const bgCtx = bgCanvas.getContext("2d");
let bgDots = [];

function resizeBg() {
  bgCanvas.width = window.innerWidth;
  bgCanvas.height = window.innerHeight;
  const count = Math.min(80, Math.floor((window.innerWidth * window.innerHeight) / 22000));
  bgDots = Array.from({ length: count }, () => ({
    x: Math.random() * bgCanvas.width,
    y: Math.random() * bgCanvas.height,
    vx: (Math.random() - 0.5) * 0.4,
    vy: (Math.random() - 0.5) * 0.4,
    r: 1.2 + Math.random() * 1.8,
  }));
}

function drawBg() {
  bgCtx.clearRect(0, 0, bgCanvas.width, bgCanvas.height);
  const light = document.body.classList.contains("light");
  const rgb = light ? "0,0,0" : "0,255,65";
  const LINK_DIST = 120;

  for (const d of bgDots) {
    d.x += d.vx;
    d.y += d.vy;
    if (d.x < 0 || d.x > bgCanvas.width) d.vx *= -1;
    if (d.y < 0 || d.y > bgCanvas.height) d.vy *= -1;
    bgCtx.beginPath();
    bgCtx.arc(d.x, d.y, d.r, 0, Math.PI * 2);
    bgCtx.fillStyle = `rgba(${rgb},0.45)`;
    bgCtx.fill();
  }

  for (let i = 0; i < bgDots.length; i++) {
    for (let j = i + 1; j < bgDots.length; j++) {
      const dx = bgDots[i].x - bgDots[j].x;
      const dy = bgDots[i].y - bgDots[j].y;
      const dist = Math.hypot(dx, dy);
      if (dist < LINK_DIST) {
        bgCtx.beginPath();
        bgCtx.moveTo(bgDots[i].x, bgDots[i].y);
        bgCtx.lineTo(bgDots[j].x, bgDots[j].y);
        bgCtx.strokeStyle = `rgba(${rgb},${(1 - dist / LINK_DIST) * 0.22})`;
        bgCtx.lineWidth = 1;
        bgCtx.stroke();
      }
    }
  }

  requestAnimationFrame(drawBg);
}

resizeBg();
window.addEventListener("resize", resizeBg);
drawBg();
