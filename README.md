# 🎬 Buscador de GIFs

Mini aplicación web para buscar GIFs al instante, construida con HTML + CSS + JavaScript puro (sin frameworks ni build).

## Características

- 🔍 Búsqueda por texto con resultados en cascada (masonry)
- 🔥 Botón de GIFs en tendencia
- ♾️ Scroll infinito (carga automática al llegar al final)
- 📋 Copiar el enlace de un GIF con un clic
- ⚙️ Usa la **API de Giphy**

## Cómo usarla

Opción 1 — abrir directamente: abre `index.html` con tu navegador.

Opción 2 — con servidor local (recomendado):

```bash
cd gif-search
python3 -m http.server 8000
```

Luego abre http://localhost:8000

## Obtener una API key

La web necesita una **API key de Giphy** (gratuita):

1. Regístrate en [Giphy Developers](https://developers.giphy.com/) y crea una app (tipo «API»).
2. Copia tu **API Key** y pégala en «⚙️ Configurar API key».
3. La clave se guarda solo en el `localStorage` de tu navegador.

## Estructura

| Archivo      | Descripción                              |
| ------------ | ---------------------------------------- |
| `index.html` | Estructura de la página                  |
| `style.css`  | Estilos (tema oscuro, responsive)        |
| `app.js`     | Lógica de búsqueda, API y renderizado    |

## Notas

- Las claves se almacenan únicamente en tu navegador; no hay backend.
- El filtro de contenido está por defecto en `pg-13`.
