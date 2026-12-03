# Mirage source

- `src/`: app source (core.js, free.js, views*.js, data.js, style.css, scenes.js, assign.json)
- `build_free.py`: builds the free app into the repo root (`../index.html`, `../sw.js`, `../manifest.webmanifest`). Faces and flower photos stay in `../img/a` and `../img/s`.
- `build.py`: builds the Claude artifact version (needs `img/p` from the original workspace; optional).
- `../worker/worker.js`: the Cloudflare Worker (mirage-api). Bindings: Workers AI `AI`, KV `KV`. Secrets: MIRAGE_KEY, GEMINI_KEY, GROQ_KEY, TAVILY_KEY, optional HORDE_KEY. Crons: `*/10 * * * *`, `5 0 * * *`, `35 0 * * *`.
- The app talks to the Worker URL set in `src/free.js` (`const API`), or `?api=` in the page URL.

Rebuild: `python3 source/build_free.py`
