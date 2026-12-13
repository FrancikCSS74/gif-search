const state = {
  query: "",
  page: 1,
  loading: false,
  noMore: false,
};

const descriptionCache = new Map();

const els = {
  form: document.getElementById("search-form"),
  input: document.getElementById("search-input"),
  searchBtn: document.getElementById("search-btn"),
  results: document.getElementById("results"),
  status: document.getElementById("status"),
  sentinel: document.getElementById("sentinel"),
  detail: document.getElementById("detail"),
  closeDetail: document.getElementById("close-detail"),
  dCover: document.getElementById("d-cover"),
  dTitle: document.getElementById("d-title"),
  dAuthors: document.getElementById("d-authors"),
  dMeta: document.getElementById("d-meta"),
  dRating: document.getElementById("d-rating"),
  dDesc: document.getElementById("d-desc"),
  dCategories: document.getElementById("d-categories"),
  dLink: document.getElementById("d-link"),
};

const PAGE_SIZE = 20;

function setStatus(msg) {
  if (msg) {
    els.status.textContent = msg;
    els.status.hidden = false;
  } else {
    els.status.hidden = true;
  }
}

async function fetchBooks(q, page) {
  const url = new URL("https://openlibrary.org/search.json");
  url.searchParams.set("q", q);
  url.searchParams.set("page", page);
  url.searchParams.set("limit", PAGE_SIZE);
  url.searchParams.set(
    "fields",
    "key,title,subtitle,author_name,first_publish_year,publisher,number_of_pages_median,cover_i,edition_count,ratings_average,ratings_count,subject"
  );
  const res = await fetch(url);
  if (!res.ok) throw new Error(`OpenLibrary respondió ${res.status}`);
  return res.json();
}

function normalizeDoc(doc) {
  return {
    key: doc.key || "",
    title: doc.title || "Sin título",
    subtitle: doc.subtitle || "",
    authors: doc.author_name || [],
    year: doc.first_publish_year || 0,
    publishers: (doc.publisher || []).slice(0, 3),
    pages: doc.number_of_pages_median || 0,
    editions: doc.edition_count || 0,
    rating: doc.ratings_average || 0,
    ratingsCount: doc.ratings_count || 0,
    cover: doc.cover_i
      ? `https://covers.openlibrary.org/b/id/${doc.cover_i}-M.jpg`
      : "",
    coverLarge: doc.cover_i
      ? `https://covers.openlibrary.org/b/id/${doc.cover_i}-L.jpg`
      : "",
    subjects: (doc.subject || []).slice(0, 8),
  };
}

async function fetchDescription(key) {
  if (descriptionCache.has(key)) return descriptionCache.get(key);
  const res = await fetch(`https://openlibrary.org${key}.json`);
  if (!res.ok) throw new Error("No se pudo cargar la descripción");
  const data = await res.json();
  let desc = "";
  if (typeof data.description === "string") desc = data.description;
  else if (data.description?.value) desc = data.description.value;
  else if (typeof data.first_sentence === "string") desc = data.first_sentence;
  else if (data.first_sentence?.value) desc = data.first_sentence.value;
  descriptionCache.set(key, desc);
  return desc;
}

function renderCard(book) {
  const card = document.createElement("button");
  card.type = "button";
  card.className = "card";

  if (book.cover) {
    const img = document.createElement("img");
    img.src = book.cover;
    img.alt = `Portada de ${book.title}`;
    img.loading = "lazy";
    card.appendChild(img);
  }

  const info = document.createElement("div");
  info.className = "info";

  const title = document.createElement("p");
  title.className = "t";
  title.textContent = `> ${book.title}${book.subtitle ? ": " + book.subtitle : ""}`;
  info.appendChild(title);

  if (book.authors.length) {
    const authors = document.createElement("p");
    authors.className = "a";
    authors.textContent = book.authors.slice(0, 3).join(", ");
    info.appendChild(authors);
  }

  if (book.year) {
    const year = document.createElement("p");
    year.className = "y";
    year.textContent = book.year;
    info.appendChild(year);
  }

  const more = document.createElement("p");
  more.className = "more";
  more.textContent = "[+] ver detalles";
  info.appendChild(more);

  card.appendChild(info);
  card.addEventListener("click", () => openDetail(book));
  return card;
}

function setTextField(el, text, prefix) {
  if (text) {
    el.textContent = prefix ? `${prefix}${text}` : text;
    el.hidden = false;
  } else {
    el.textContent = "";
    el.hidden = true;
  }
}

function stars(rating) {
  const rounded = Math.round(rating);
  return `${"★".repeat(rounded)}${"☆".repeat(5 - rounded)}`;
}

async function openDetail(book) {
  els.dTitle.textContent = book.title + (book.subtitle ? `: ${book.subtitle}` : "");
  setTextField(els.dAuthors, book.authors.join(", "), "autor/es: ");

  const metaBits = [];
  if (book.publishers.length) metaBits.push(`editorial: ${book.publishers[0]}`);
  if (book.year) metaBits.push(`primera publicación: ${book.year}`);
  if (book.pages) metaBits.push(`${book.pages} páginas`);
  if (book.editions) metaBits.push(`${book.editions} ediciones`);
  setTextField(els.dMeta, metaBits.join(" · "));

  els.dRating.textContent = book.rating
    ? `${stars(book.rating)} ${book.rating.toFixed(1)}/5 (${book.ratingsCount} valoraciones)`
    : "";

  els.dDesc.textContent = "cargando descripción…";
  els.dDesc.hidden = false;
  setTextField(
    els.dCategories,
    book.subjects.length ? book.subjects.join(" · ") : "",
    "temas: "
  );

  if (book.key) {
    els.dLink.href = `https://openlibrary.org${book.key}`;
    els.dLink.hidden = false;
  } else {
    els.dLink.hidden = true;
  }

  els.detail.showModal();

  try {
    const desc = await fetchDescription(book.key);
    setTextField(els.dDesc, desc);
  } catch {
    setTextField(els.dDesc, "No hay descripción disponible para este libro.");
  }
}

els.closeDetail.addEventListener("click", () => els.detail.close());
els.detail.addEventListener("click", (e) => {
  if (e.target === els.detail) els.detail.close();
});

async function loadMore(reset = false) {
  if (state.loading || (state.noMore && !reset)) return;

  if (reset) {
    els.results.innerHTML = "";
    state.page = 1;
    state.noMore = false;
  }

  if (!state.query) {
    setStatus("escribe un título, autor o tema y pulsa > buscar");
    return;
  }

  state.loading = true;
  els.searchBtn.disabled = true;
  if (reset && !els.results.childElementCount) setStatus("buscando…");

  try {
    const data = await fetchBooks(state.query, state.page);
    const items = (data.docs || []).map(normalizeDoc);
    setStatus("");
    for (const book of items) {
      els.results.appendChild(renderCard(book));
    }
    state.page += 1;
    if (!items.length && reset) {
      setStatus(`sin resultados para «${state.query}» 😕`);
      state.noMore = true;
    }
    if (state.page * PAGE_SIZE >= (data.numFound || 0)) state.noMore = true;
  } catch (err) {
    setStatus(`❌ error: ${err.message}`);
    state.noMore = true;
  } finally {
    state.loading = false;
    els.searchBtn.disabled = false;
  }
}

els.form.addEventListener("submit", (e) => {
  e.preventDefault();
  state.query = els.input.value.trim();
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

applyTheme(localStorage.getItem(THEME_KEY) || "light");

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
  const rgb = light ? "70,50,30" : "217,164,65";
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
