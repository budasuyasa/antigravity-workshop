---
name: express-on-workers
description: Pola menjalankan Express.js di atas Cloudflare Workers (via `nodejs_compat`) di proyek ini — struktur app factory, akses bindings dari route, batas yang harus dihindari, dan adapter Request ↔ Node http. Pakai skill ini saat membuat / memodifikasi route Express, middleware, atau menjelaskan kenapa Express bisa jalan di Worker.
---

# Express.js di atas Cloudflare Workers

## Kenapa pakai Express di sini

Workshop ini sengaja pakai Express agar peserta yang familiar dengan Node.js langsung nyambung. Cloudflare Workers native-nya bukan Express — mereka pakai Fetch API. Kita "jembatani" lewat `nodejs_compat` + adapter kecil.

Untuk produksi serius di Workers, pertimbangkan **Hono** (lebih ringan, native Fetch API). Tapi untuk demo & pembelajaran, Express oke.

## Struktur di proyek ini

```
src/
  index.js              # entry point Worker (fetch + scheduled)
  app.js                # Express factory (createApp({env, ctx}))
  lib/express-adapter.js  # konversi Request <-> Node http
  routes/               # router Express per resource
  middleware/           # middleware reusable
```

`src/index.js` memanggil `createApp({ env, ctx })` setiap request, lalu pakai `.fetch(request)` yang mengembalikan `Response` (Fetch API).

## Pattern menulis route baru

```js
// src/routes/books.js
import express from "express";

export function booksRouter() {
  const router = express.Router();

  // List
  router.get("/", async (req, res) => {
    const { results } = await req.env.DB
      .prepare("SELECT * FROM books ORDER BY created_at DESC LIMIT 50")
      .all();
    res.json({ data: results });
  });

  // Detail
  router.get("/:id", async (req, res) => {
    const row = await req.env.DB
      .prepare("SELECT * FROM books WHERE id = ?")
      .bind(req.params.id)
      .first();
    if (!row) return res.status(404).json({ error: "book not found" });
    res.json({ data: row });
  });

  // Create
  router.post("/", async (req, res) => {
    const { title, author, isbn } = req.body ?? {};
    if (!title) return res.status(400).json({ error: "title required" });
    const id = crypto.randomUUID();
    await req.env.DB
      .prepare("INSERT INTO books (id, title, author, isbn) VALUES (?, ?, ?, ?)")
      .bind(id, title, author ?? null, isbn ?? null)
      .run();
    res.status(201).json({ data: { id } });
  });

  return router;
}
```

Lalu daftarkan di `src/app.js`:

```js
import { booksRouter } from "./routes/books.js";
app.use("/books", booksRouter());
```

## Akses bindings di handler

Sudah di-inject di middleware `src/app.js`:

- `req.env.DB`      → D1
- `req.env.ASSETS`  → R2
- `req.env.FINE_PER_DAY_IDR`, dst.
- `req.ctx`         → `ctx.waitUntil(...)` untuk async fire-and-forget

## Yang TIDAK bekerja seperti Express biasa

- ❌ `app.listen(...)` — tidak dipanggil. Worker runtime yang menerima request.
- ❌ Long-polling / SSE yang menjaga koneksi puluhan menit — Workers punya batas. Untuk streaming, pakai `ReadableStream` di response.
- ❌ Filesystem (`__dirname`, `fs.*`) — tidak ada.
- ❌ `process.env` — pakai `req.env.*` (dari binding).
- ❌ Native node modules dengan binding C (mis. `sharp`, `bcrypt`) — tidak akan compile. Pakai pure-JS alternative atau Wasm.

## Multipart upload (book cover, member photo)

Express body parsers biasa (`multer`) bisa jalan dengan `nodejs_compat`, tapi pendekatan paling stabil di Workers adalah parse stream langsung. Lihat skill `cloudflare-r2` untuk pola `req` di-pipe ke `env.ASSETS.put(...)`.

## Error handling

```js
// src/app.js — paling bawah, setelah semua routes:
app.use((err, req, res, _next) => {
  console.error("[error]", err);
  res.status(err.status ?? 500).json({ error: err.message ?? "internal" });
});
```

Throw `Error` dengan `.status` property untuk 4xx terkontrol.

## Cold start & instansiasi

`createApp({ env, ctx })` dipanggil tiap request — bila perlu cache koneksi atau object berat, taruh di module-level di `app.js` (di-share antar request di isolate yang sama). Hati-hati: jangan simpan data sensitif user di module-level.
