---
name: cloudflare-d1
description: Pola query dan migrasi Cloudflare D1 (SQLite serverless) — `prepare().bind().all()/first()/run()`, batch transactions, migration files. Pakai skill ini ketika menulis query database, membuat migration, atau berdebug error D1 di proyek ini.
---

# Cloudflare D1 — Panduan Praktis

D1 adalah SQLite yang dijalankan di edge. Semua data terstruktur disimpan di sini.

## Binding & akses

Binding `env.DB` (lihat `wrangler.toml`). Di Express, akses via `req.env.DB`.

## Cara query (HANYA prepared statements)

❌ JANGAN: string concatenation untuk parameter.
✅ SELALU: `prepare(sql).bind(...)` lalu pilih method runner.

```js
// SELECT satu row
const book = await env.DB
  .prepare("SELECT * FROM books WHERE id = ?")
  .bind(id)
  .first();

// SELECT banyak row
const { results } = await env.DB
  .prepare("SELECT * FROM books WHERE author LIKE ? LIMIT ?")
  .bind(`%${q}%`, 20)
  .all();

// INSERT / UPDATE / DELETE
const info = await env.DB
  .prepare("INSERT INTO books (id, title, author) VALUES (?, ?, ?)")
  .bind(crypto.randomUUID(), title, author)
  .run();
// info.meta.changes, info.meta.last_row_id (kalau INTEGER PK)
```

## Method runner — pilih yang tepat

| Method | Return | Pakai untuk |
|---|---|---|
| `.first()` | row pertama atau `null` | SELECT yang ekspektasinya satu row |
| `.first("colname")` | nilai kolom tunggal | mis. `SELECT COUNT(*) AS c FROM ...` lalu `.first("c")` |
| `.all()` | `{ results, success, meta }` | SELECT multi-row |
| `.run()` | `{ success, meta }` | INSERT/UPDATE/DELETE tanpa peduli baris |
| `.raw()` | array array | hasil tanpa kolom mapping (rare) |

## Batch (transaction-like)

D1 belum support BEGIN/COMMIT eksplisit di runtime client, tapi `batch()` jalankan beberapa statement secara atomic:

```js
await env.DB.batch([
  env.DB.prepare("UPDATE books SET stock = stock - 1 WHERE id = ?").bind(bookId),
  env.DB.prepare("INSERT INTO borrowings (...) VALUES (...)").bind(...),
]);
```

Kalau satu gagal, semua di-rollback.

## Migrations

File migration ditaruh di `migrations/` (sudah dikonfigurasi di `wrangler.toml`).

Penamaan: `NNNN_deskripsi.sql` urut (mis. `0001_init.sql`, `0002_add_fines_table.sql`). Wrangler menjalankannya berurutan dan tracking lewat tabel `d1_migrations`.

```bash
npm run db:migrate:local   # apply ke local SQLite (.wrangler/state/)
npm run db:migrate:remote  # apply ke D1 production
```

Aturan:
- JANGAN ubah migration yang sudah pernah di-apply ke production. Buat migration baru.
- Tulis SQL yang **idempotent kalau bisa** (`CREATE TABLE IF NOT EXISTS`, dst.) — bantu development lokal.
- Index foreign keys dan kolom yang sering di-WHERE.

## Tipe data SQLite vs domain

- Tidak ada `BOOLEAN` — pakai `INTEGER` (0/1).
- Tidak ada `DATETIME` native — pakai `TEXT` (`ISO 8601`) atau `INTEGER` (epoch). Project ini default ke `TEXT` dengan `DEFAULT CURRENT_TIMESTAMP`.
- Untuk uang/denda di IDR: pakai `INTEGER` (jumlah rupiah, no desimal). Hindari `REAL` untuk uang.

## Pola yang sering dipakai di proyek ini

```js
// Pagination cursor sederhana
const PAGE_SIZE = 20;
const { results } = await env.DB
  .prepare("SELECT * FROM books WHERE id > ? ORDER BY id LIMIT ?")
  .bind(cursor ?? "", PAGE_SIZE)
  .all();
const nextCursor = results.length === PAGE_SIZE ? results.at(-1).id : null;
```

```js
// Upsert
await env.DB
  .prepare(`
    INSERT INTO fines (borrowing_id, amount_idr, days_overdue, generated_at)
    VALUES (?, ?, ?, CURRENT_TIMESTAMP)
    ON CONFLICT(borrowing_id) DO UPDATE SET
      amount_idr = excluded.amount_idr,
      days_overdue = excluded.days_overdue,
      generated_at = excluded.generated_at
  `)
  .bind(borrowingId, amount, days)
  .run();
```

## Debug

```bash
wrangler d1 execute digital-library-db --local --command "SELECT * FROM books LIMIT 5"
wrangler d1 execute digital-library-db --remote --command "..."   # PROD — hati-hati
```

Docs: https://developers.cloudflare.com/d1/
