-- Migration awal: schema digital library.
-- Apply: npm run db:migrate:local   (atau :remote untuk production)

PRAGMA foreign_keys = ON;

-- ---------------------------------------------------------------------------
-- BOOKS
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS books (
  id           TEXT PRIMARY KEY,
  title        TEXT NOT NULL,
  author       TEXT,
  isbn         TEXT,
  stock        INTEGER NOT NULL DEFAULT 1 CHECK (stock >= 0),
  cover_key    TEXT,
  created_at   TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at   TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_books_title  ON books(title);
CREATE INDEX IF NOT EXISTS idx_books_author ON books(author);
CREATE UNIQUE INDEX IF NOT EXISTS uniq_books_isbn ON books(isbn) WHERE isbn IS NOT NULL;

-- ---------------------------------------------------------------------------
-- MEMBERS
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS members (
  id          TEXT PRIMARY KEY,
  full_name   TEXT NOT NULL,
  email       TEXT NOT NULL,
  phone       TEXT,
  photo_key   TEXT,
  joined_at   TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE UNIQUE INDEX IF NOT EXISTS uniq_members_email ON members(email);

-- ---------------------------------------------------------------------------
-- BORROWINGS
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS borrowings (
  id           TEXT PRIMARY KEY,
  book_id      TEXT NOT NULL REFERENCES books(id) ON DELETE RESTRICT,
  member_id    TEXT NOT NULL REFERENCES members(id) ON DELETE RESTRICT,
  borrowed_at  TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  due_date     TEXT NOT NULL,
  returned_at  TEXT,
  status       TEXT NOT NULL DEFAULT 'ACTIVE'
                 CHECK (status IN ('ACTIVE', 'RETURNED', 'OVERDUE'))
);

CREATE INDEX IF NOT EXISTS idx_borrowings_status   ON borrowings(status);
CREATE INDEX IF NOT EXISTS idx_borrowings_member   ON borrowings(member_id);
CREATE INDEX IF NOT EXISTS idx_borrowings_book     ON borrowings(book_id);
CREATE INDEX IF NOT EXISTS idx_borrowings_due_date ON borrowings(due_date);

-- ---------------------------------------------------------------------------
-- FINES
-- Idempotency: UNIQUE(borrowing_id, generated_for_date) — scheduled job aman
-- dijalankan ulang dalam satu hari yang sama.
-- ---------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS fines (
  id                  TEXT PRIMARY KEY,
  borrowing_id        TEXT NOT NULL REFERENCES borrowings(id) ON DELETE CASCADE,
  amount_idr          INTEGER NOT NULL CHECK (amount_idr >= 0),
  days_overdue        INTEGER NOT NULL CHECK (days_overdue >= 0),
  generated_for_date  TEXT NOT NULL,
  generated_at        TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  paid_at             TEXT
);

CREATE UNIQUE INDEX IF NOT EXISTS uniq_fines_borrowing_date
  ON fines(borrowing_id, generated_for_date);
CREATE INDEX IF NOT EXISTS idx_fines_unpaid ON fines(paid_at) WHERE paid_at IS NULL;
