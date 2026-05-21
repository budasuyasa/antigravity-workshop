---
name: cloudflare-workers
description: Panduan dasar Cloudflare Workers — struktur handler (fetch, scheduled), bindings, runtime constraints, dan cara akses env. Pakai skill ini setiap kali menulis atau memodifikasi kode yang dieksekusi di Cloudflare Worker (file di `src/` proyek ini).
---

# Cloudflare Workers — Panduan Inti

## Mental model

Worker = function yang dipanggil Cloudflare runtime ketika ada request masuk atau cron trigger berjalan. Bukan server long-running seperti Node.js biasa.

- **Tidak ada filesystem** (`fs.readFile` dll. tidak tersedia di runtime Workers, kecuali pakai `nodejs_compat` dengan limitasi).
- **Stateless per-request.** Variabel global bisa di-share antar request di isolate yang sama, tapi jangan diandalkan untuk persistensi — pakai D1 atau R2.
- **CPU time terbatas** (default 30 detik, kebanyakan endpoint <100ms). Jangan jalankan job berat di handler fetch — pakai `scheduled` atau queue.

## Bentuk module worker (ES Modules — pakai ini)

```js
export default {
  async fetch(request, env, ctx) { ... },
  async scheduled(event, env, ctx) { ... },
  async queue(batch, env, ctx) { ... },
};
```

- `request` — Fetch API `Request`. Bukan Node `IncomingMessage`.
- `env` — semua bindings yang dideklarasikan di `wrangler.toml` (D1, R2, KV, secrets, vars).
- `ctx` — context object. Gunakan `ctx.waitUntil(promise)` untuk pekerjaan yang harus selesai SETELAH response dikirim (mis. logging, fan-out).

## Bindings yang ada di proyek ini

Dari `wrangler.toml`:

| Binding | Type | Pakai untuk |
|---|---|---|
| `env.DB` | D1 | Semua data terstruktur (books, members, borrowings, fines) |
| `env.ASSETS` | R2 | File biner: book covers, member photos |
| `env.FINE_PER_DAY_IDR` | string var | Nilai denda per hari |
| `env.LOAN_DURATION_DAYS` | string var | Durasi pinjam default |

Akses dari Express route handler: `req.env.DB`, `req.env.ASSETS` (lihat `src/app.js` — middleware-nya inject `req.env`).

## Compatibility flags

`compatibility_flags = ["nodejs_compat"]` aktif — artinya:
- Bisa pakai `node:stream`, `node:buffer`, `node:http`, dll. (subset).
- Bisa jalanin Express via adapter (lihat skill `express-on-workers`).
- TIDAK semua module Node tersedia — `fs`, `child_process`, `cluster` tetap dilarang.

## Yang sering bikin salah

- ❌ Pakai `process.env.X` — tidak ada di Workers. Ganti `env.X`.
- ❌ Sync I/O (`fs.readFileSync`) — tidak ada. Semua async.
- ❌ Pakai `setTimeout` panjang berharap masih hidup — isolate bisa di-evict.
- ❌ `console.log` saat production tidak otomatis terlihat — pakai `wrangler tail` atau dashboard logs.
- ✅ Kalau perlu nunggu sesuatu setelah respond: `ctx.waitUntil(promise)`.

## Workflow lokal

```bash
npm run dev           # wrangler dev — bisa hit localhost:8787
npm run db:migrate:local
npm run tail          # tail production logs
```

Saat ragu, baca dokumentasi resmi: https://developers.cloudflare.com/workers/
