// Express application factory.
//
// `createApp({ env, ctx })` mengembalikan object dengan method `.fetch(request)`
// yang kompatibel dengan Cloudflare Worker fetch handler.
//
// Pattern: kita inject `env` ke setiap request via middleware sehingga
// route handlers bisa akses `req.env.DB`, `req.env.ASSETS`, dll.

import express from "express";

export function createApp({ env, ctx }) {
  const app = express();

  app.use(express.json({ limit: "1mb" }));

  // Inject bindings ke setiap request.
  app.use((req, _res, next) => {
    req.env = env;
    req.ctx = ctx;
    next();
  });

  // Healthcheck — endpoint contoh. Hapus / ganti sesuai kebutuhan.
  app.get("/health", (req, res) => {
    res.json({
      status: "ok",
      time: new Date().toISOString(),
      bindings: {
        db: Boolean(req.env?.DB),
        assets: Boolean(req.env?.ASSETS),
      },
    });
  });

  // TODO (workshop): mount routes di sini.
  //   app.use("/books", booksRouter);
  //   app.use("/members", membersRouter);
  //   app.use("/borrowings", borrowingsRouter);
  //   app.use("/fines", finesRouter);

  // 404 fallback.
  app.use((_req, res) => {
    res.status(404).json({ error: "Not Found" });
  });

  // Adapter: Express butuh Node http req/res. Kita convert Worker `Request`
  // ke Node-style dengan `nodejs_compat`. Lihat skill express-on-workers.
  return {
    async fetch(request) {
      const { toReqRes, toFetchResponse } = await import("./lib/express-adapter.js");
      const { req, res } = toReqRes(request);
      app(req, res);
      return toFetchResponse(res);
    },
  };
}
