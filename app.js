const STORE_KEY = "gif-search-config";

const state = {
  provider: "giphy",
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
  saveSettings: document.getElementById("save-settings"),
  provider: document.getElementById("provider"),
  apiKey: document.getElementById("api-key"),
};

function loadConfig() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORE_KEY) || "{}");
    state.provider = saved.provider || "giphy";
    state.apiKey = saved.apiKey || "";
  } catch {
    state.provider = "giphy";
    state.apiKey = "";
  }
}

function saveConfig() {
  localStorage.setItem(
    STORE_KEY,
    JSON.stringify({ provider: state.provider, apiKey: state.apiKey })
  );
}

function hasKey() {
  return state.provider === "giphy" ? !!state.apiKey : true;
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

async function giphySearch(q, offset) {
  const data = await giphyFetch("search", {
    q,
    limit: 24,
    offset,
    rating: "pg-13",
    lang: "es",
  });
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
    hasMore: (data.pagination?.total_count || 0) > offset + 24,
  };
}

async function giphyTrending(offset) {
  const data = await giphyFetch("trending", {
    limit: 24,
    offset,
    rating: "pg-13",
  });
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
    hasMore: offset + 24 < 200,
  };
}

async function tenorFetch(endpoint, params) {
  const url = new URL(`https://tenor.googleapis.com/v2/${endpoint}`);
  url.searchParams.set("key", state.apiKey || "AIzaSyAyimkuYQYF_FXVALexPuGQctUWRURdCYQ");
  url.searchParams.set("client_key", "gif-search-demo");
  for (const [k, v] of Object.entries(params)) {
    url.searchParams.set(k, v);
  }
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Tenor respondió ${res.status}`);
  return res.json();
}

async function tenorSearch(q, pos) {
  const data = await tenorFetch("search", {
    q,
    limit: 24,
    pos: pos || "",
    contentfilter: "medium",
    media_filter: "gif",
    random: "false",
  });
  return tenorNormalize(data);
}

async function tenorTrending(pos) {
  const data = await tenorFetch("featured", {
    limit: 24,
    pos: pos || "",
  });
  return tenorNormalize(data);
}

function tenorNormalize(data) {
  return {
    items: (data.results || []).map((g) => {
      const media = g.media_formats?.gif || g.media_formats?.tinygif || {};
      return {
        id: g.id,
        url: media.url,
        width: media.dims?.[0] || 200,
        height: media.dims?.[1] || 200,
        page: g.itemurl || g.url || "#",
        alt: g.content_description || g.title || "GIF",
      };
    }),
    nextPos: data.next || "",
    hasMore: !!data.next,
  };
}

async function fetchPage() {
  const offset = state.nextOffset;
  if (state.provider === "giphy") {
    const out = state.query
      ? await giphySearch(state.query, offset)
      : await giphyTrending(offset);
    return out;
  }
  const out = state.query
    ? await tenorSearch(state.query, state.nextPos)
    : await tenorTrending(state.nextPos);
  return out;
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
    state.nextPos = "";
    state.noMore = false;
  }

  if (!hasKey()) {
    setStatus("⚠️ Necesitas configurar una API key de Giphy para usar este proveedor. Haz clic en «⚙️ Configurar API key» abajo.");
    els.settings.showModal();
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
    if (state.provider === "giphy") state.nextOffset = page.nextOffset;
    else state.nextPos = page.nextPos;
    if (!page.items.length && reset) {
      setStatus(`Sin resultados para «${state.query}」 😕`);
      state.noMore = true;
    }
    if (!page.hasMore) state.noMore = true;
  } catch (err) {
    setStatus(`❌ Error: ${err.message}`);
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
  els.provider.value = state.provider;
  els.apiKey.value = state.apiKey;
  els.settings.showModal();
});

els.closeSettings.addEventListener("click", () => els.settings.close());

els.saveSettings.addEventListener("click", () => {
  state.provider = els.provider.value;
  state.apiKey = els.apiKey.value.trim();
  saveConfig();
  els.settings.close();
  loadMore(true);
});

loadConfig();
loadMore(true);
