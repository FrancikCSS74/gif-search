# 🎬 Buscador de GIFs

Mini aplicación web para buscar GIFs al instante, construida con HTML + CSS + JavaScript puro (sin frameworks ni build).

## Características

- 🔍 Búsqueda por texto con resultados en cascada (masonry)
- 🔥 Botón de GIFs en tendencia
- ♾️ Scroll infinito (carga automática al llegar al final)
- 📋 Copiar el enlace de un GIF con un clic
- ⚙️ Soporta **Giphy** o **Tenor** como proveedor

## Cómo usarla

Opción 1 — abrir directamente: abre `index.html` con tu navegador.

Opción 2 — con servidor local (recomendado):

```bash
cd gif-search
python3 -m http.server 8000
```

Luego abre http://localhost:8000

## Obtener una API key

La API de Tenor (modo demo) funciona sin clave. Para usar **Giphy**:

1. Regístrate en [Giphy Developers](https://developers.giphy.com/) y crea una app.
2. Copia tu **API Key** y pégala en «⚙️ Configurar API key».
3. La clave se guarda solo en el `localStorage` de tu navegador.

Para usar **Tenor**, crea un proyecto en [Google Cloud](https://console.cloud.google.com/), habilita la Tenor API y genera una clave; también se guarda localmente.

## Estructura

| Archivo      | Descripción                              |
| ------------ | ---------------------------------------- |
| `index.html` | Estructura de la página                  |
| `style.css`  | Estilos (tema oscuro, responsive)        |
| `app.js`     | Lógica de búsqueda, API y renderizado    |

## Notas

- Las claves se almacenan únicamente en tu navegador; no hay backend.
- El filtro de contenido está por defecto en `pg-13` (Giphy) / `medium` (Tenor).
