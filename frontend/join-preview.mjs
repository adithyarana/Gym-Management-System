// Optional same-network preview. Only the public form, its assets and registration POST are forwarded.
import { createServer, request } from "node:http";

const address = new URL(process.env.JOIN_BASE_URL);
createServer((req, res) => {
  const path = req.url.split("?")[0];
  const allowed = (req.method === "GET" && (/^\/join\/[a-f0-9-]{36}$/.test(path) ||
    /^\/_next\/static\/[a-zA-Z0-9._%/+-]+$/.test(path))) ||
    (req.method === "POST" && /^\/api\/join\/[a-f0-9-]{36}$/.test(path));
  if (!allowed || path.includes("..") || /%2e|%2f|%5c/i.test(path)) {
    res.writeHead(404).end();
    return;
  }
  const upstream = request({
    hostname:"127.0.0.1", port:Number(process.env.PREVIEW_PORT || 3000), method:req.method, path,
    headers:{"content-type":req.headers["content-type"] ?? "text/plain"}
  }, response => {
    res.writeHead(response.statusCode, {"content-type":response.headers["content-type"] ?? "text/plain","cache-control":"no-store"});
    response.pipe(res);
  });
  upstream.on("error",()=>res.writeHead(502).end());
  req.pipe(upstream);
}).listen(Number(address.port),address.hostname);
