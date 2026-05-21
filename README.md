# Digital Library API — Workshop Vibe Coding dengan Antigravity

Workshop **2–3 jam** untuk mendemonstrasikan _vibe coding_ menggunakan [Google Antigravity](https://antigravity.google) — kita membangun REST API perpustakaan digital fullstack di atas Cloudflare stack, dari nol sampai deploy.

## Apa yang kita bangun

REST API untuk sistem perpustakaan digital sederhana:

- 📚 **Books** — CRUD buku + upload cover image
- 👤 **Members** — CRUD anggota + upload foto profil
- 🔄 **Borrowings** — pinjam & kembalikan buku
- 💸 **Fines** — denda harian auto-generate via scheduler

## Tech stack

| Layer | Tools |
|---|---|
| Runtime | Cloudflare Workers (`nodejs_compat`) |
| Web framework | Express.js |
| Database | Cloudflare D1 (SQLite serverless) |
| Object storage | Cloudflare R2 |
| Cron jobs | Cloudflare Scheduled Workers |
| Deployment | Wrangler CLI |
| IDE | Google Antigravity (dengan skills) |

## Struktur repo

```
.
├── .agent/skills/              ← Skill files yang dibaca Antigravity
│   ├── cloudflare-workers/
│   ├── cloudflare-d1/
│   ├── cloudflare-r2/
│   ├── cloudflare-scheduled/
│   ├── express-on-workers/
│   └── digital-library-domain/
├── migrations/
│   └── 0001_init.sql           ← schema awal
├── src/
│   ├── index.js                ← entry Worker (fetch + scheduled)
│   ├── app.js                  ← Express factory
│   ├── lib/express-adapter.js
│   ├── routes/                 ← (kosong — kita isi saat workshop)
│   ├── middleware/
│   └── scheduled/fines.js
├── wrangler.toml               ← config Cloudflare
├── package.json
├── setup.md                    ← ⬅ MULAI DARI SINI
└── README.md
```

## Quickstart

1. Ikuti **[`setup.md`](./setup.md)** lengkap untuk install tooling dan setup akun Cloudflare.
2. Jalankan dev server: `npm run dev`
3. Buka [http://localhost:8787/health](http://localhost:8787/health) — pastikan `db: true, assets: true`.
4. Mulai vibe coding di Antigravity.

## Agenda workshop (2–3 jam)

| Durasi | Sesi |
|---|---|
| 15' | Intro: vibe coding, Antigravity, dan Cloudflare stack |
| 15' | Verifikasi setup (`setup.md`) |
| 30' | Sesi 1: Books CRUD + R2 cover upload (live coding dengan Antigravity) |
| 25' | Sesi 2: Members CRUD + photo upload |
| 30' | Sesi 3: Borrowings — logic pinjam & kembalikan (D1 batch transactions) |
| 25' | Sesi 4: Scheduled job denda harian + test cron lokal |
| 15' | Deploy ke production + Q&A |

## Filosofi vibe coding di workshop ini

Kita TIDAK menulis semua kode dari awal. Sebagai gantinya:

1. **Skill files di `.agent/skills/`** sudah berisi panduan praktis Antigravity untuk memahami stack ini (cara query D1, upload R2, batas Workers, dll.).
2. Peserta **memberi instruksi natural language** ke Antigravity, agent menulis kode sesuai konvensi yang ada di skill.
3. Peserta **mereview, mengiterasi, dan memvalidasi** — bukan disable brain, tapi membentuk pola "engineer + AI" yang efektif.

Goalnya: pulang dengan **REST API yang sungguh-sungguh terdeploy** _dan_ **mental model** kapan AI bisa diandalkan, kapan harus didorong, kapan harus dihentikan.

## Resource lanjutan

- [Cloudflare Workers docs](https://developers.cloudflare.com/workers/)
- [Cloudflare D1 docs](https://developers.cloudflare.com/d1/)
- [Cloudflare R2 docs](https://developers.cloudflare.com/r2/)
- [Antigravity docs](https://antigravity.google/docs)
- [Express.js docs](https://expressjs.com)

## Lisensi

MIT — silakan fork, modifikasi, dan jalankan workshop versi Anda sendiri.
