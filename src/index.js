// Entry point Cloudflare Worker.
//
// Worker memiliki dua handler:
//   - fetch     : menangani HTTP requests (di-forward ke Express app)
//   - scheduled : dipanggil otomatis oleh Cron Trigger (lihat wrangler.toml)
//
// Bindings yang tersedia di `env`:
//   env.DB              -> D1 Database
//   env.ASSETS          -> R2 Bucket
//   env.FINE_PER_DAY_IDR
//   env.LOAN_DURATION_DAYS
//
// Untuk pattern detail lihat skill:
//   .agent/skills/express-on-workers/SKILL.md
//   .agent/skills/cloudflare-scheduled/SKILL.md

import { createApp } from "./app.js";
import { runDailyFineJob } from "./scheduled/fines.js";

export default {
  async fetch(request, env, ctx) {
    const app = createApp({ env, ctx });
    return app.fetch(request);
  },

  async scheduled(event, env, ctx) {
    // event.cron = cron expression yang trigger handler ini.
    // event.scheduledTime = epoch ms saat dijadwalkan.
    ctx.waitUntil(runDailyFineJob({ env, event }));
  },
};
