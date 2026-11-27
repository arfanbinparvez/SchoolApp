const http = require('http');
const fs = require('fs');
const path = require('path');

const API_PORT = 8080;
const API_HOST = '127.0.0.1';

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.map': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.gif': 'image/gif',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.ttf': 'font/ttf',
  '.txt': 'text/plain; charset=utf-8',
  '.webmanifest': 'application/manifest+json',
  '.pdf': 'application/pdf'
};

function proxyApi(req, res) {
  const target = new URL(req.url, `http://${API_HOST}:${API_PORT}`);

  const headers = { ...req.headers };
  headers.host = `${API_HOST}:${API_PORT}`;
  delete headers['accept-encoding'];
  delete headers.connection;

  const proxyReq = http.request(
    {
      host: API_HOST,
      port: API_PORT,
      method: req.method,
      path: target.pathname + target.search,
      headers
    },
    (proxyRes) => {
      const resHeaders = { ...proxyRes.headers };
      delete resHeaders['transfer-encoding'];
      delete resHeaders.connection;
      res.writeHead(proxyRes.statusCode, resHeaders);
      proxyRes.pipe(res);
    }
  );

  proxyReq.on('error', () => {
    if (!res.headersSent) {
      res.writeHead(502, { 'content-type': 'application/json' });
      res.end(JSON.stringify({ status: 502, message: 'Backend is not reachable' }));
    } else {
      res.end();
    }
  });

  req.pipe(proxyReq);
}

function serveStatic(distDir, req, res) {
  let pathname;
  try {
    pathname = decodeURIComponent(new URL(req.url, 'http://localhost').pathname);
  } catch {
    res.writeHead(400).end('Bad request');
    return;
  }

  const filePath = path.normalize(path.join(distDir, pathname));
  if (!filePath.startsWith(distDir)) {
    res.writeHead(403).end('Forbidden');
    return;
  }

  fs.stat(filePath, (err, stat) => {
    let target = filePath;
    if (err || !stat.isFile()) {
      // SPA fallback: unknown paths without a file extension get index.html
      if (!path.extname(pathname)) {
        target = path.join(distDir, 'index.html');
      } else {
        res.writeHead(404, { 'content-type': 'text/plain' }).end('Not found');
        return;
      }
    }

    fs.readFile(target, (readErr, data) => {
      if (readErr) {
        res.writeHead(500, { 'content-type': 'text/plain' }).end('Server error');
        return;
      }
      const ext = path.extname(target).toLowerCase();
      res.writeHead(200, {
        'content-type': MIME_TYPES[ext] || 'application/octet-stream',
        'cache-control': ext === '.html' ? 'no-cache' : 'public, max-age=31536000, immutable'
      });
      res.end(data);
    });
  });
}

// Returns a promise resolving to { server, port } once listening.
function createAppServer(distDir, preferredPort = 47820) {
  const server = http.createServer((req, res) => {
    const pathname = new URL(req.url, 'http://localhost').pathname;
    if (pathname === '/api' || pathname.startsWith('/api/')) {
      proxyApi(req, res);
    } else if (req.method === 'GET' || req.method === 'HEAD') {
      serveStatic(distDir, req, res);
    } else {
      res.writeHead(405).end('Method not allowed');
    }
  });

  return new Promise((resolve, reject) => {
    let attempts = 0;
    const tryListen = (port) => {
      server.once('error', (err) => {
        if (err.code === 'EADDRINUSE' && attempts < 10) {
          attempts += 1;
          tryListen(port + 1);
        } else {
          reject(err);
        }
      });
      server.listen(port, '127.0.0.1', () => resolve({ server, port: server.address().port }));
    };
    tryListen(preferredPort);
  });
}

module.exports = { createAppServer };
