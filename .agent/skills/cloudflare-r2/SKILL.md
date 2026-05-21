---
name: cloudflare-r2
description: Pola upload/download file biner ke Cloudflare R2 — `put`, `get`, `head`, `delete`, `list`, signed URLs, metadata. Pakai skill ini ketika menangani upload book cover, member photo, atau asset binary lain yang harus disimpan di R2.
---

# Cloudflare R2 — Object Storage

R2 = S3-compatible storage tanpa egress fee. Cocok untuk asset (gambar, PDF, dll).

## Binding & akses

Binding `env.ASSETS` (lihat `wrangler.toml`). Dari Express: `req.env.ASSETS`.

## Operasi inti

```js
// PUT — simpan object
await env.ASSETS.put(key, body, {
  httpMetadata: { contentType: "image/jpeg" },
  customMetadata: { uploadedBy: memberId, kind: "book-cover" },
});

// GET — ambil object
const obj = await env.ASSETS.get(key);
if (!obj) return new Response("Not Found", { status: 404 });
return new Response(obj.body, {
  headers: { "content-type": obj.httpMetadata?.contentType ?? "application/octet-stream" },
});

// HEAD — cek metadata tanpa download body
const meta = await env.ASSETS.head(key);

// DELETE
await env.ASSETS.delete(key);

// LIST (paginated)
const listing = await env.ASSETS.list({ prefix: "covers/", limit: 50, cursor });
// listing.objects, listing.truncated, listing.cursor
```

## Konvensi naming key (proyek ini)

Gunakan path-style hierarchical keys agar mudah di-LIST:

```
covers/<book_id>.<ext>           # book covers
photos/<member_id>.<ext>          # member photos
borrow-receipts/<borrowing_id>.pdf
```

Selalu sertakan UUID atau ID stabil di key — JANGAN pakai nama file user (XSS / collision / encoding hell).

## Pattern upload via Express

```js
// books.js — POST /books/:id/cover
router.post("/:id/cover", async (req, res) => {
  // `req.body` di Workers = stream / buffer tergantung middleware.
  // Untuk multipart/form-data, parse manual atau pakai busboy.
  const contentType = req.headers["content-type"];
  if (!contentType?.startsWith("image/")) {
    return res.status(400).json({ error: "must be image/*" });
  }

  const ext = contentType.split("/")[1];
  const key = `covers/${req.params.id}.${ext}`;

  // req.body bisa di-pipe langsung ke R2.put (lebih hemat memori).
  await req.env.ASSETS.put(key, req, {
    httpMetadata: { contentType },
  });

  // Simpan referensi key di D1 supaya bisa di-resolve nanti.
  await req.env.DB
    .prepare("UPDATE books SET cover_key = ? WHERE id = ?")
    .bind(key, req.params.id)
    .run();

  res.json({ key });
});
```

## Cara expose asset ke client

Tiga opsi (pilih sesuai kasus):

1. **Public R2 bucket** — aktifkan via dashboard, dapat URL `https://pub-xxx.r2.dev/...`. Cocok untuk gambar publik. Tidak ada access control.
2. **Proxy via Worker** — buat endpoint mis. `GET /covers/:id` yang `env.ASSETS.get(...)` lalu return body. Bisa cek auth dulu.
3. **Presigned URL** — `env.ASSETS.createMultipartUpload` atau `.createPresignedUrl` (kalau bucket dikonfigurasi). Cocok untuk upload langsung dari browser tanpa lewat Worker.

Untuk workshop ini default: **opsi 2 (proxy via Worker)** — paling sederhana dan kontrolnya jelas.

## Limits & gotchas

- Single object PUT max 5 GB. Untuk file besar pakai multipart upload.
- Body bisa berupa `ArrayBuffer`, `string`, `ReadableStream`, atau Node-style `Buffer` (dengan nodejs_compat).
- `LIST` max 1000 objects per call — pakai `cursor` untuk lanjut.
- TIDAK ada auto-CDN seperti S3 + CloudFront — R2 sudah include di edge, langsung cepat.

## CLI utility

```bash
wrangler r2 object put digital-library-assets/test.txt --file=README.md
wrangler r2 object get digital-library-assets/test.txt
wrangler r2 bucket list
```

Docs: https://developers.cloudflare.com/r2/
