// A real HTTPS server that Chrome reaches under made-up and real names, so that
// headers, compression, redirects, cookies and the cache are the browser's own.
// Nothing is routed by the test tool and nothing leaves the machine.
import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { createServer } from "node:https";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { crc32, deflateSync, gzipSync } from "node:zlib";

/** A PNG of one colour with exactly `bytes` bytes. The filling is an ordinary text chunk. */
export function image(width, height, [r, g, b] = [200, 30, 60], bytes = 0) {
  const chunk = (type, data) => {
    const body = Buffer.concat([Buffer.from(type), data]);
    const out = Buffer.alloc(body.length + 8);
    out.writeUInt32BE(data.length, 0);
    body.copy(out, 4);
    out.writeUInt32BE(crc32(body), body.length + 4);
    return out;
  };
  const head = Buffer.alloc(13);
  head.writeUInt32BE(width, 0);
  head.writeUInt32BE(height, 4);
  head.set([8, 2, 0, 0, 0], 8);
  const row = Buffer.concat([Buffer.from([0]), Buffer.concat(Array(width).fill(Buffer.from([r, g, b])))]);
  const parts = [Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk("IHDR", head), chunk("IDAT", deflateSync(Buffer.concat(Array(height).fill(row)))), chunk("IEND", Buffer.alloc(0))];
  const size = parts.reduce((n, p) => n + p.length, 0);
  if (bytes) {
    const rest = bytes - size - 12;
    if (rest < 2) throw new Error("PNG je větší než " + bytes);
    parts.splice(2, 0, chunk("tEXt", Buffer.concat([Buffer.from("x\0"), Buffer.alloc(rest - 2, 97)])));
  }
  const out = Buffer.concat(parts);
  if (bytes && out.length !== bytes) throw new Error("velikost PNG");
  return out;
}

/** `answer(request)` returns { status, headers, body, gzip, delay } or null for 404. */
export async function serve(answer) {
  const dir = mkdtempSync(join(tmpdir(), "axo-cert-"));
  execFileSync("openssl", ["req", "-x509", "-newkey", "rsa:2048", "-nodes", "-days", "2", "-subj", "/CN=axo-test", "-keyout", join(dir, "k"), "-out", join(dir, "c")], { stdio: "ignore" });
  const tls = { key: readFileSync(join(dir, "k")), cert: readFileSync(join(dir, "c")) };
  rmSync(dir, { recursive: true });
  const seen = [];
  const server = createServer(tls, async (request, response) => {
    const host = request.headers.host.replace(/:\d+$/, "");
    const url = new URL(request.url, "https://" + host);
    seen.push({ host, path: url.pathname, search: url.search, method: request.method, headers: request.headers, time: Date.now() });
    const a = await answer({ host, url, path: url.pathname, headers: request.headers });
    if (!a) return response.writeHead(404).end("Nenalezeno");
    if (a.delay) await new Promise((r) => setTimeout(r, a.delay));
    let body = Buffer.from(a.body ?? "");
    const headers = { "content-type": "text/html; charset=utf-8", "cache-control": "max-age=60", ...a.headers };
    if (a.gzip) {
      body = gzipSync(body);
      headers["content-encoding"] = "gzip";
    }
    headers["content-length"] = body.length;
    response.writeHead(a.status ?? 200, headers).end(body);
  });
  await new Promise((done) => server.listen(0, "127.0.0.1", done));
  return { port: server.address().port, seen, close: () => (server.closeAllConnections(), new Promise((done) => server.close(done))) };
}
/** Arguments of Chrome that lead every name to the server. */
export const lead = (port) => [`--host-resolver-rules=MAP * 127.0.0.1:${port}`, "--ignore-certificate-errors", "--no-proxy-server"];
