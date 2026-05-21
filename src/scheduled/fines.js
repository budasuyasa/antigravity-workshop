// Scheduled job: generate denda harian untuk peminjaman yang overdue.
//
// Di-trigger oleh cron yang didefinisikan di wrangler.toml (`[triggers] crons`).
// Pattern detail ada di skill .agent/skills/cloudflare-scheduled/SKILL.md.
//
// TODO (workshop):
//   1. Query semua borrowings dengan status='ACTIVE' dan due_date < now.
//   2. Hitung selisih hari × env.FINE_PER_DAY_IDR.
//   3. Insert / update tabel fines.
//   4. (Opsional) log ke `console` — bisa dilihat via `wrangler tail`.

export async function runDailyFineJob({ env, event }) {
  console.log(`[fines] cron fired at ${new Date(event.scheduledTime).toISOString()}`);

  // Contoh placeholder. Implementasi sesungguhnya akan dibuat
  // bareng peserta di workshop pakai Antigravity.
  const { results } = await env.DB.prepare(
    `SELECT COUNT(*) AS overdue
     FROM borrowings
     WHERE status = 'ACTIVE' AND due_date < CURRENT_TIMESTAMP`
  ).all();

  console.log(`[fines] overdue borrowings: ${results?.[0]?.overdue ?? 0}`);
}
