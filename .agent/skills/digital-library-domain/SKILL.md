---
name: digital-library-domain
description: Domain model dan aturan bisnis perpustakaan digital di workshop ini — entitas books, members, borrowings, fines beserta rule pinjam-kembali dan kalkulasi denda. Pakai skill ini saat menulis endpoint, validasi, atau scheduled job yang menyentuh logika peminjaman.
---

# Domain: Perpustakaan Digital

## Entitas inti

### Book
- `id` (UUID, PK)
- `title` (TEXT, required)
- `author` (TEXT)
- `isbn` (TEXT, unique-ish)
- `stock` (INTEGER, default 1) — jumlah eksemplar tersedia untuk dipinjam
- `cover_key` (TEXT, nullable) — R2 key untuk gambar cover (`covers/<book_id>.<ext>`)
- `created_at`, `updated_at`

### Member
- `id` (UUID, PK)
- `full_name` (TEXT, required)
- `email` (TEXT, unique)
- `phone` (TEXT)
- `photo_key` (TEXT, nullable) — R2 key (`photos/<member_id>.<ext>`)
- `joined_at`

### Borrowing
- `id` (UUID, PK)
- `book_id` (FK → books)
- `member_id` (FK → members)
- `borrowed_at` (TIMESTAMP, default now)
- `due_date` (TIMESTAMP) = `borrowed_at + LOAN_DURATION_DAYS`
- `returned_at` (TIMESTAMP, nullable)
- `status` (TEXT) — `ACTIVE` | `RETURNED` | `OVERDUE`

### Fine
- `id` (UUID, PK)
- `borrowing_id` (FK → borrowings)
- `amount_idr` (INTEGER) — total denda (jumlah rupiah)
- `days_overdue` (INTEGER)
- `generated_for_date` (DATE) — tanggal saat job menghitung (untuk idempotency)
- `paid_at` (TIMESTAMP, nullable)
- UNIQUE(`borrowing_id`, `generated_for_date`)

## Aturan bisnis

### Pinjam buku
1. Member valid dan tidak punya denda yang belum dibayar (opsional aturan, sesuaikan).
2. `book.stock > 0`. Decrement stock saat pinjam.
3. Buat row `borrowings` dengan `status='ACTIVE'`, `due_date = now + LOAN_DURATION_DAYS hari`.
4. Pakai D1 `batch()` agar update stock + insert borrowings atomic.

### Pengembalian
1. Set `returned_at = now`, `status = 'RETURNED'`.
2. Increment `book.stock`.
3. Kalau ada `fine` yang terhubung dan belum dibayar → biarkan (tetap harus bayar). Tidak auto-cancel.
4. Atomic via `batch()`.

### Denda (dijalankan oleh scheduled job harian — lihat skill `cloudflare-scheduled`)
1. Untuk setiap `borrowings` dengan `status='ACTIVE'` dan `due_date < now`:
   - `days_overdue = floor((today - due_date).days)`
   - `amount_idr = days_overdue * FINE_PER_DAY_IDR`
2. UPSERT ke tabel `fines` dengan `generated_for_date = today`.
3. Update `borrowing.status = 'OVERDUE'` (kalau belum).
4. Idempotent: UNIQUE constraint `(borrowing_id, generated_for_date)` mencegah double-insert.

## Konstanta dari env

| Var | Default | Pakai untuk |
|---|---|---|
| `FINE_PER_DAY_IDR` | 1000 | nilai denda per hari terlambat |
| `LOAN_DURATION_DAYS` | 7 | durasi pinjam default |

Akses: `req.env.FINE_PER_DAY_IDR` (string — parse `parseInt` saat dipakai untuk arithmetic).

## Convention API endpoint

Disarankan REST sederhana:

```
GET    /books                    list
POST   /books                    create
GET    /books/:id                detail
PATCH  /books/:id                update
DELETE /books/:id                hapus (atau soft-delete)
POST   /books/:id/cover          upload cover -> R2
GET    /books/:id/cover          stream cover dari R2 (proxy)

GET    /members
POST   /members
GET    /members/:id
PATCH  /members/:id
POST   /members/:id/photo
GET    /members/:id/photo

POST   /borrowings               { book_id, member_id } -> create pinjaman
POST   /borrowings/:id/return    tandai dikembalikan
GET    /borrowings               list, filter ?status=ACTIVE|OVERDUE|RETURNED
GET    /members/:id/borrowings   riwayat pinjam per member

GET    /fines                    list
GET    /fines/:id
POST   /fines/:id/pay            tandai sudah dibayar
```

## Validasi minimum

Untuk setiap POST/PATCH:
- Field required tidak boleh kosong atau hanya whitespace.
- Email format valid (`/^[^@]+@[^@]+\.[^@]+$/` cukup untuk workshop).
- `stock` dan `amount_idr` harus integer ≥ 0.
- Saat decrement stock: cek `stock > 0` sebelum batch — kalau race, batch akan tetap konsisten karena WHERE clause.

## Pesan error berbahasa Indonesia (opsional)

Workshop ini berbahasa Indonesia — pesan error untuk user akhir boleh ID:

```json
{ "error": "Stok buku habis" }
{ "error": "Anggota tidak ditemukan" }
{ "error": "Buku sudah pernah dikembalikan" }
```

Pesan log internal (`console.error`) tetap English/teknis agar mudah di-grep.
