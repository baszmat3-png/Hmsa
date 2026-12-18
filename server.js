const http = require('http');
const fs = require('fs');
const path = require('path');
const types = {'.html':'text/html; charset=utf-8','.css':'text/css; charset=utf-8','.js':'text/javascript; charset=utf-8','.png':'image/png','.jpg':'image/jpeg','.svg':'image/svg+xml','.ico':'image/x-icon','.json':'application/json'};
http.createServer((req, res) => {
  let p = decodeURIComponent(req.url.split('?')[0]);
  if (p === '/') p = '/index.html';
  const f = path.join(__dirname, path.normalize(p).replace(/^(\.\.[\/\\])+/, ''));
  if (!f.startsWith(__dirname)) { res.writeHead(403); return res.end(); }
  fs.readFile(f, (e, d) => {
    if (e) { res.writeHead(404); return res.end('Not found'); }
    res.writeHead(200, {'Content-Type': types[path.extname(f)] || 'application/octet-stream','Permissions-Policy':'microphone=(self), camera=(self), geolocation=(self), notifications=(self), clipboard-write=(self), fullscreen=(self), autoplay=(self)','Cache-Control':'no-cache'});
    res.end(d);
  });
}).listen(process.env.PORT || 3000, '0.0.0.0');
