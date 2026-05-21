---
name: cloudflare-scheduled
description: Cara menulis dan mendebug Cloudflare Worker `scheduled()` handler dengan Cron Triggers — cron syntax, idempotency, batas durasi, ctx.waitUntil. Pakai skill ini saat membuat atau mengubah job berkala (mis. generate denda harian, cleanup, reminder).
---

# Cloudflare Scheduled Workers (Cron Triggers)

## Apa itu

Worker bisa dijadwalkan jalan otomatis oleh Cloudflare (mirip cron). Cron expression ditaruh di `wrangler.toml`:

```toml
[triggers]
crons = ["5 0 * * *"]   # setiap hari 00:05 UTC
```

Lalu handler `scheduled` di worker dipanggil:

```js
export default {
  async scheduled(event, env, ctx) {
    // event.cron — string cron yang trigger handler ini
    // event.scheduledTime — epoch ms
    ctx.waitUntil(doWork(env));
  },
};
```

## Cron syntax

5 field standar: `<menit> <jam> <hari-bulan> <bulan> <hari-minggu>` (UTC).

| Expression | Arti |
|---|---|
| `*/5 * * * *` | tiap 5 menit |
| `0 * * * *` | tiap jam pas |
| `5 0 * * *` | setiap hari 00:05 UTC |
| `0 0 * * 0` | setiap Minggu jam 00:00 UTC |
| `0 0 1 * *` | tanggal 1 setiap bulan |

**Catatan WIB:** Workers cron pakai UTC. WIB = UTC+7. Kalau mau "tiap hari jam 07:00 WIB", tulis `0 0 * * *` (00:00 UTC = 07:00 WIB).

Multi-cron: list di `crons = [...]`. Bedakan via `event.cron` di handler.

## Constraints

- **Max CPU time per invocation**: 30 detik (Workers Standard). Untuk job lama, pecah jadi batch + queue ulang.
- **Tidak ada retry otomatis** kalau handler throw. Tangkap error, log, atau push ke queue untuk retry.
- **`ctx.waitUntil(promise)` wajib** kalau handler-mu return sebelum kerja selesai — kalau tidak, isolate bisa di-kill dan promise di-cancel.
- **Tidak ada response ke client** — `scheduled` tidak punya request/response. Logging hanya via `console.*` + `wrangler tail`.

## Idempotency — wajib dipikirkan

Cron bisa kepanggil dua kali untuk waktu yang sama (jarang, tapi mungkin saat retry / redeploy boundary). Job harus bisa dijalankan ulang tanpa efek samping berlipat.

Pola untuk job "generate denda":

```js
// SALAH: insert duplikat kalau dipanggil dua kali
await env.DB.prepare("INSERT INTO fines (...) VALUES (...)").bind(...).run();

// BENAR: UPSERT, gunakan unique key (borrowing_id + tanggal hari ini)
await env.DB.prepare(`
  INSERT INTO fines (borrowing_id, amount_idr, generated_for_date, generated_at)
  VALUES (?, ?, DATE('now'), CURRENT_TIMESTAMP)
  ON CONFLICT(borrowing_id, generated_for_date) DO NOTHING
`).bind(borrowingId, amount).run();
```

## Pola loop besar (batched)

Untuk job yang nyentuh banyak row:

```js
async function runDailyFineJob({ env }) {
  const BATCH = 100;
  let cursor = "";
  while (true) {
    const { results } = await env.DB.prepare(
      "SELECT id, due_date FROM borrowings WHERE status='ACTIVE' AND due_date < CURRENT_TIMESTAMP AND id > ? ORDER BY id LIMIT ?"
    ).bind(cursor, BATCH).all();

    if (!results.length) break;
    for (const row of results) await generateFineFor(env, row);
    cursor = results.at(-1).id;
    if (results.length < BATCH) break;
  }
}
```

## Cara test lokal

Wrangler bisa trigger scheduled event manual:

```bash
npm run dev     # di terminal 1
# di terminal 2:
curl "http://localhost:8787/__scheduled?cron=5+0+*+*+*"
```

URL `__scheduled` cuma jalan saat `wrangler dev`, bukan di production.

## Cara lihat output di production

```bash
npm run tail
```

Atau dashboard → Workers → tab "Logs".

Docs: https://developers.cloudflare.com/workers/configuration/cron-triggers/
