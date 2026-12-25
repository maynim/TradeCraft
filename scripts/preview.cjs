const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');

const base = '/TradeCraft/';
const file = path.resolve(__dirname, '../docs/index.html');
const server = http.createServer((req, res) => {
  const route = req.url.split('?')[0];
  if (route === '/' || route === base.slice(0, -1)) {
    res.writeHead(302, { Location: base }).end();
    return;
  }
  if (![base, base + 'index.html'].includes(route)) {
    res.writeHead(404).end();
    return;
  }
  fs.readFile(file, (err, body) => {
    if (err) {
      res.writeHead(500).end('Run npm run build first.');
      return;
    }
    res.writeHead(200, {
      'Content-Type': 'text/html; charset=utf-8',
      'Cache-Control': 'no-store'
    }).end(body);
  });
});

server.listen(8755, '127.0.0.1', () => {
  console.log('http://127.0.0.1:8755' + base);
});
