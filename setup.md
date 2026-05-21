# Setup Workshop — Vibe Coding Digital Library

Panduan lengkap menyiapkan environment sebelum workshop dimulai. Total estimasi waktu: **15–25 menit** (tergantung kecepatan internet & verifikasi email Cloudflare).

> Tip: kerjakan langkah-langkah ini **sebelum** workshop dimulai supaya kita bisa langsung masuk ke vibe coding tanpa kebuang waktu di setup.

---

## 1. Prasyarat sistem

Pastikan sudah terinstall:

| Tool | Versi minimum | Cek versi |
|---|---|---|
| Node.js | 20.x | `node --version` |
| npm | 10.x (ikut Node 20) | `npm --version` |
| Git | 2.x | `git --version` |
| Browser (Chrome/Edge/Firefox) | terbaru | — |

Belum punya Node.js 20? Disarankan pakai [nvm](https://github.com/nvm-sh/nvm):

```bash
curl -o- https://raw.githubusercontent.com/nvm-sh/nvm/v0.40.1/install.sh | bash
# restart terminal lalu:
nvm install 20
nvm use 20
```

---

## 2. Daftar akun Cloudflare (gratis)

Cloudflare punya **free tier yang sangat generous** untuk workshop ini — tidak perlu kartu kredit untuk demo dasar.

### Langkah-langkah

1. Buka [https://dash.cloudflare.com/sign-up](https://dash.cloudflare.com/sign-up).
2. Daftar pakai email aktif. Verifikasi via email confirmation yang dikirim Cloudflare.
3. Setelah login pertama kali, Cloudflare akan menawarkan onboarding tambahkan domain — **SKIP saja** (klik "I'm not ready" atau langsung ke dashboard). Kita tidak butuh domain untuk workshop ini; Worker akan jalan di subdomain gratis `*.workers.dev`.
4. Di dashboard, **catat Account ID** Anda. Bisa dilihat di sidebar kanan halaman "Workers & Pages" overview, atau di URL: `https://dash.cloudflare.com/<ACCOUNT_ID>/...`.

### Aktifkan Workers free plan

1. Di sidebar kiri pilih **Workers & Pages**.
2. Klik **Get started** kalau diminta. Pilih plan **Free** (100,000 request/hari, lebih dari cukup untuk workshop).
3. Saat ditanya "workers.dev subdomain" — pilih nama yang unik (mis. `nama-anda-workshop`). Subdomain ini permanen — pilih yang nyaman.

### Aktifkan R2 (object storage)

R2 free tier: **10 GB storage + 1 juta operasi class A / bulan** — lebih dari cukup.

1. Sidebar kiri → **R2 Object Storage**.
2. Klik **Purchase R2** → pilih **Free Plan** → setuju ke terms.
3. Cloudflare akan minta **billing info** (alamat saja, tidak ambil kartu untuk free tier). Isi sesuai data Anda.

> Catatan: Cloudflare meminta info billing meskipun gratis, sebagai bentuk verifikasi. Tidak akan ada charge selama tidak melewati free tier.

### D1 (database) — otomatis aktif

D1 free tier (5 GB storage + 5 juta read/hari) **tidak butuh aktivasi terpisah** — langsung bisa dipakai begitu Workers aktif.

---

## 3. Install Antigravity IDE

Workshop ini pakai [Google Antigravity](https://antigravity.google) — IDE agentic dari Google yang mendukung skill files.

1. Download dari [https://antigravity.google](https://antigravity.google) sesuai OS Anda (macOS, Windows, atau Linux).
2. Install seperti aplikasi biasa.
3. Buka Antigravity, sign in dengan Google account.
4. Verifikasi akses ke model agentic (Antigravity akan walk through-nya saat first run).

> Skill files di proyek ini ada di `.agent/skills/` — Antigravity otomatis mendeteksinya saat workspace dibuka.

---

## 4. Clone boilerplate workshop

```bash
git clone <REPO_URL_BOILERPLATE> digital-library-api
cd digital-library-api
npm install
```

Verifikasi semua dependencies terinstall tanpa error.

---

## 5. Install Wrangler CLI & login

Wrangler adalah CLI resmi Cloudflare untuk deploy & manage Workers. Sudah included di `devDependencies`, tapi untuk command lebih cepat install global juga:

```bash
npm install -g wrangler
wrangler --version
```

Login ke Cloudflare:

```bash
wrangler login
```

Akan terbuka browser, izinkan akses Wrangler ke akun Anda. Setelah berhasil, balik ke terminal.

Verifikasi:

```bash
wrangler whoami
```

Output harus menunjukkan email dan account ID Anda.

---

## 6. Buat D1 database

```bash
npm run db:create
```

Output kira-kira:

```
✅ Successfully created DB 'digital-library-db'
[[d1_databases]]
binding = "DB"
database_name = "digital-library-db"
database_id = "xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx"
```

**Penting:** salin nilai `database_id` di atas dan **paste ke `wrangler.toml`** menggantikan `REPLACE_WITH_YOUR_DATABASE_ID`.

Lalu jalankan migration awal ke local SQLite:

```bash
npm run db:migrate:local
```

---

## 7. Buat R2 bucket

```bash
npm run r2:create
```

Output:

```
Creating bucket 'digital-library-assets'...
✅ Created bucket 'digital-library-assets'
```

Tidak perlu salin apa-apa — nama bucket sudah dikonfigurasi di `wrangler.toml`.

---

## 8. Test dev server

```bash
npm run dev
```

Server jalan di `http://localhost:8787`. Buka browser atau curl:

```bash
curl http://localhost:8787/health
```

Expected response:

```json
{
  "status": "ok",
  "time": "2026-05-21T...",
  "bindings": { "db": true, "assets": true }
}
```

Kalau `db` atau `assets` `false` — berarti binding belum ke-load. Pastikan langkah 6 & 7 sudah selesai dan `wrangler.toml` sudah benar.

Tekan **Ctrl+C** untuk berhenti.

---

## 9. (Opsional) Test scheduled trigger lokal

```bash
npm run dev    # terminal 1
```

Di terminal 2:

```bash
curl "http://localhost:8787/__scheduled?cron=5+0+*+*+*"
```

Lihat di terminal 1 — harusnya muncul log dari `runDailyFineJob`.

---

## 10. (Opsional) Deploy ke production

Cukup sekali untuk verifikasi koneksi:

```bash
npm run db:migrate:remote   # apply migration ke D1 production
npm run deploy
```

Output akhir akan memberi URL `https://digital-library-api.<subdomain>.workers.dev`. Buka di browser dan tambahkan `/health` di akhir untuk verifikasi.

Untuk monitoring real-time log:

```bash
npm run tail
```

---

## Checklist sebelum workshop

- [ ] Node 20 dan npm bekerja.
- [ ] Antigravity IDE terinstall dan signed-in.
- [ ] Akun Cloudflare aktif, Workers + R2 sudah enabled.
- [ ] Repo boilerplate sudah ke-clone dan `npm install` sukses.
- [ ] `wrangler whoami` jalan.
- [ ] `database_id` sudah ditulis di `wrangler.toml`.
- [ ] `npm run dev` jalan dan `/health` return `db: true, assets: true`.

Kalau semua checklist hijau — siap masuk ke workshop. Selamat ngoding!

---

## Troubleshooting umum

**`wrangler login` redirect ke browser tapi callback gagal.**
Coba `wrangler login --browser=false` lalu copy paste URL manual.

**`npm run db:migrate:local` error "no such file or directory: migrations/".**
Pastikan Anda menjalankan command dari root proyek (folder yang punya `wrangler.toml`).

**`/health` return `db: false`.**
`database_id` belum diisi di `wrangler.toml`. Cek output `npm run db:create` lagi atau jalankan `wrangler d1 list`.

**R2 minta "Purchase Plan" dan blokir.**
Anda belum aktifkan R2 free tier. Balik ke langkah 2 → "Aktifkan R2".

**Antigravity tidak detect skill files.**
Pastikan folder `.agent/skills/<nama>/SKILL.md` ada dan punya frontmatter `name` + `description`. Restart Antigravity workspace.
