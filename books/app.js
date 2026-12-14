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

/* ---- Titulo estilo nota de secuestro (letras recortadas) ---- */
const RANSOM_FONTS = [
  "Georgia, serif",
  "'Times New Roman', serif",
  "'Special Elite', 'Courier Prime', monospace",
  "'Courier Prime', 'Courier New', monospace",
  "Impact, sans-serif",
  "cursive",
];
const RANSOM_COLORS = [
  "#3b2f1e", "#6b5a3e", "#8b4513", "#a0522d",
  "#5b2ab8", "#7e3ff2", "#b5651d", "#1e5a8a",
  "#8a4fe8", "#2e6b34",
];
const RANSOM_ACCENT = ["#5b2ab8", "#7e3ff2", "#8a4fe8", "#a0522d", "#b5651d"];

function ransomizeTextNode(node, colors) {
  const frag = document.createDocumentFragment();
  for (const ch of node.textContent) {
    if (ch === " ") {
      frag.appendChild(document.createTextNode(" "));
      continue;
    }
    const s = document.createElement("span");
    s.className = "ransom";
    s.textContent = ch;
    s.style.fontFamily = RANSOM_FONTS[Math.floor(Math.random() * RANSOM_FONTS.length)];
    s.style.color = colors[Math.floor(Math.random() * colors.length)];
    const size = 0.75 + Math.random() * 0.55;
    s.style.fontSize = `${size}em`;
    s.style.transform = `rotate(${(Math.random() - 0.5) * 16}deg) translateY(${(Math.random() - 0.5) * 8}px)`;
    s.style.display = "inline-block";
    frag.appendChild(s);
  }
  return frag;
}

(function makeRansomTitle() {
  const h1 = document.querySelector("h1");
  if (!h1) return;
  for (const node of [...h1.childNodes]) {
    if (node.nodeType === Node.TEXT_NODE) {
      h1.replaceChild(ransomizeTextNode(node, RANSOM_COLORS), node);
    } else if (node.classList?.contains("accent")) {
      const frag = ransomizeTextNode(node, RANSOM_ACCENT);
      node.textContent = "";
      node.appendChild(frag);
    }
  }
})();

/* ---- Fondo: libros encantados (estilo Minecraft) cayendo ---- */
const bgCanvas = document.getElementById("bg");
const bgCtx = bgCanvas.getContext("2d");
const BOOK_TINTS = ["#8a4fe8", "#7e3ff2", "#a06ef0", "#6a35d0", "#9a5cf5"];
let books = [];

function newBook(startAnywhere) {
  return {
    x: Math.random() * bgCanvas.width,
    y: startAnywhere ? Math.random() * bgCanvas.height : -60,
    size: 22 + Math.random() * 26,
    vy: 0.4 + Math.random() * 0.8,
    vx: (Math.random() - 0.5) * 0.6,
    rot: Math.random() * Math.PI * 2,
    vrot: (Math.random() - 0.5) * 0.02,
    sway: Math.random() * Math.PI * 2,
    tw: Math.random() * Math.PI * 2,
    tint: BOOK_TINTS[Math.floor(Math.random() * BOOK_TINTS.length)],
    alpha: 0.25 + Math.random() * 0.2,
  };
}

const bookSprite = new Image();
bookSprite.src = "enchanted-book.png";

function drawEnchantedBook(b) {
  const w = b.size * 1.7;
  const h = w * (bookSprite.height / bookSprite.width);

  bgCtx.globalAlpha = b.displayAlpha ?? b.alpha;
  if (bookSprite.complete && bookSprite.naturalWidth) {
    bgCtx.drawImage(bookSprite, -w / 2, -h / 2, w, h);
  }

  // destellos magicos que titilan alrededor del libro
  const px = Math.max(2, Math.round(b.size / 10));
  const tw = (Math.sin(b.tw) + 1) / 2;
  bgCtx.fillStyle = "#9ff3ff";
  const s1 = px + tw * px;
  bgCtx.fillRect(-w / 2 - px, -h / 2, s1, Math.max(1, px / 2));
  bgCtx.fillRect(-w / 2 - px + s1 / 2 - Math.max(1, px / 4), -h / 2 - s1 / 2, Math.max(1, px / 2), s1);
  bgCtx.fillStyle = "#ffffff";
  const s2 = px + (1 - tw) * px;
  bgCtx.fillRect(w / 2, h / 2 - px, s2, Math.max(1, px / 2));
  bgCtx.fillRect(w / 2 + s2 / 2 - Math.max(1, px / 4), h / 2 - px - s2 / 2, Math.max(1, px / 2), s2);
}

function resizeBg() {
  bgCanvas.width = window.innerWidth;
  bgCanvas.height = window.innerHeight;
  const count = Math.max(18, Math.min(42, Math.floor(bgCanvas.width / 34)));
  books = Array.from({ length: count }, () => newBook(true));
}

function drawBg() {
  bgCtx.clearRect(0, 0, bgCanvas.width, bgCanvas.height);

  for (const b of books) {
    b.y += b.vy;
    b.x += b.vx + Math.sin(b.sway) * 0.3;
    b.rot += b.vrot;
    b.sway += 0.01;
    b.tw += 0.06;

    if (b.y > bgCanvas.height + 80 || b.x < -100 || b.x > bgCanvas.width + 100) {
      Object.assign(b, newBook(false));
    }

    // fundido de entrada al aparecer y de salida al irse (sin saltos)
    const fadeIn = Math.min(1, (b.y + 60) / 90);
    const fadeOut = Math.min(1, (bgCanvas.height + 80 - b.y) / 100);
    b.displayAlpha = b.alpha * Math.max(0, fadeIn) * Math.max(0, fadeOut);

    bgCtx.save();
    bgCtx.translate(b.x, b.y);
    bgCtx.rotate(b.rot);
    drawEnchantedBook(b);
    bgCtx.restore();
  }

  bgCtx.globalAlpha = 1;
  requestAnimationFrame(drawBg);
}

resizeBg();
window.addEventListener("resize", resizeBg);
drawBg();
