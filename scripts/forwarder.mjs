// Minimal HTTP forwarder used by smoke.sh when SMOKE_BACKEND_URL is set: listens where
// the frontend's /api proxy expects the backend and relays to the deployed one.
// argv[2] is only a marker so smoke.sh can find this process by command line.
import http from 'node:http';

const target = new URL(process.env.SMOKE_FWD_TARGET);
const port = Number(process.env.SMOKE_FWD_PORT || 3000);

http.createServer((req, res) => {
  const t0 = Date.now();
  const up = http.request(
    { host: target.hostname, port: target.port || 80, method: req.method, path: req.url, headers: { ...req.headers, host: target.host } },
    r => { res.writeHead(r.statusCode, r.headers); r.pipe(res); console.log(`[fwd] ${req.method} ${req.url} -> ${r.statusCode} ${Date.now() - t0}ms`); },
  );
  up.on('error', e => { console.log(`[fwd] ${req.method} ${req.url} error=${e.message}`); res.writeHead(502); res.end(e.message); });
  req.pipe(up);
}).listen(port, () => console.log(`[fwd] listening port=${port} target=${target.origin}`));
