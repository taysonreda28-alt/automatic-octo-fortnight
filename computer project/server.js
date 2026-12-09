// سيرفر بدون أي مكتبات خارجية. متغير البيئة SECRET هو كلمة سر الجهاز.
const http = require('http'), fs = require('fs'), path = require('path');
const KEY = process.env.SECRET || '';
const PORT = process.env.PORT || 3000;
const page = fs.readFileSync(path.join(__dirname, 'index.html'));
let hist = [];
const clients = new Set();

http.createServer((req, res) => {
  const u = req.url.split('?')[0];

  if (req.method === 'GET' && u === '/stream') {
    res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache', Connection: 'keep-alive' });
    res.write('data: ' + JSON.stringify({ h: hist }) + '\n\n');
    clients.add(res);
    req.on('close', () => clients.delete(res));
    return;
  }

  if (req.method === 'POST' && u === '/push') {
    if (!KEY || req.headers['x-key'] !== KEY) { res.writeHead(401).end(); return; }
    let b = '';
    req.on('data', c => { b += c; if (b.length > 1e5) req.destroy(); });
    req.on('end', () => {
      try {
        const v = JSON.parse(b).v.filter(Number.isFinite).slice(-200);
        hist = hist.concat(v).slice(-600);
        const m = 'data: ' + JSON.stringify({ v }) + '\n\n';
        clients.forEach(c => c.write(m));
        res.writeHead(204).end();
      } catch { res.writeHead(400).end(); }
    });
    return;
  }

  res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
  res.end(page);
}).listen(PORT, () => console.log('running on ' + PORT));

setInterval(() => clients.forEach(c => c.write(': ping\n\n')), 20000);
