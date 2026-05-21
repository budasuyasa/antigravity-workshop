// Adapter sederhana untuk menjalankan Express di Cloudflare Workers
// menggunakan `nodejs_compat` flag.
//
// Idenya: Express butuh Node-style `IncomingMessage` & `ServerResponse`.
// Kita bangun objek "fake" yang cukup mirip agar Express bisa mengeksekusi
// route handlers, lalu kita kumpulkan response dan kembalikan sebagai
// `Response` (Fetch API) ke Worker.
//
// CATATAN: implementasi ini sengaja minimal. Untuk produksi sebenarnya
// pertimbangkan menggunakan package adapter resmi (mis. `@cloudflare/...` /
// `cloudflare-express-adapter`) atau pakai Hono yang native ke Workers.
//
// Untuk pattern lengkap baca skill .agent/skills/express-on-workers/SKILL.md.

import { Readable } from "node:stream";
import { IncomingMessage, ServerResponse } from "node:http";
import { Socket } from "node:net";

export function toReqRes(request) {
  const url = new URL(request.url);

  const socket = new Socket();
  const req = new IncomingMessage(socket);

  req.method = request.method;
  req.url = url.pathname + url.search;
  req.httpVersionMajor = 1;
  req.httpVersionMinor = 1;
  req.httpVersion = "1.1";

  for (const [key, value] of request.headers.entries()) {
    req.headers[key.toLowerCase()] = value;
  }

  // Pipe request body kalau ada.
  if (request.body) {
    const nodeStream = Readable.fromWeb(request.body);
    nodeStream.pipe(req);
  } else {
    req.push(null);
  }

  const res = new ServerResponse(req);
  res._chunks = [];
  const origWrite = res.write.bind(res);
  const origEnd = res.end.bind(res);

  res.write = (chunk, encoding, cb) => {
    if (chunk) res._chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk, encoding));
    return origWrite(chunk, encoding, cb);
  };
  res.end = (chunk, encoding, cb) => {
    if (chunk) res._chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk, encoding));
    res._finished = true;
    return origEnd(chunk, encoding, cb);
  };

  return { req, res };
}

export function toFetchResponse(res) {
  return new Promise((resolve) => {
    const finish = () => {
      const body = Buffer.concat(res._chunks);
      const headers = new Headers();
      for (const [k, v] of Object.entries(res.getHeaders())) {
        if (Array.isArray(v)) v.forEach((x) => headers.append(k, String(x)));
        else if (v !== undefined) headers.set(k, String(v));
      }
      resolve(
        new Response(body.length ? body : null, {
          status: res.statusCode || 200,
          headers,
        })
      );
    };

    if (res._finished) finish();
    else res.on("finish", finish);
  });
}
