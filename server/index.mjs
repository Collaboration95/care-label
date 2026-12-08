// Production server for Care Label (`npm start`).
// Serves ./dist static build + /api/* proxy via handleApi. Node built-ins only.
import http from 'node:http';
import fs from 'node:fs';
import fsp from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { handleApi } from './api.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const DIST = path.join(ROOT, 'dist');

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
  '.woff': 'font/woff',
  '.txt': 'text/plain; charset=utf-8',
};

/**
 * Load OPENAI_API_KEY from .env.local next to package.json if present and not already set.
 * Never logs key values.
 */
function loadLocalEnv(targetEnv) {
  if (targetEnv.OPENAI_API_KEY) return;
  const envPath = path.join(ROOT, '.env.local');
  if (!fs.existsSync(envPath)) return;
  try {
    const raw = fs.readFileSync(envPath, 'utf8');
    for (const line of raw.split(/\r?\n/)) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith('#')) continue;
      const eq = trimmed.indexOf('=');
      if (eq === -1) continue;
      const key = trimmed.slice(0, eq).trim();
      if (key !== 'OPENAI_API_KEY') continue;
      let val = trimmed.slice(eq + 1).trim();
      if (
        (val.startsWith('"') && val.endsWith('"')) ||
        (val.startsWith("'") && val.endsWith("'"))
      ) {
        val = val.slice(1, -1);
      }
      if (val) targetEnv.OPENAI_API_KEY = val;
      break;
    }
  } catch {
    // Ignore unreadable .env.local
  }
}

function setSecurityHeaders(res) {
  res.setHeader('x-content-type-options', 'nosniff');
  res.setHeader('x-frame-options', 'SAMEORIGIN');
  res.setHeader('referrer-policy', 'no-referrer');
  res.setHeader('permissions-policy', 'camera=(), geolocation=()');
}

async function serveFile(res, filePath, isHead, cacheControl) {
  const ext = path.extname(filePath).toLowerCase();
  const contentType = MIME_TYPES[ext] || 'application/octet-stream';
  const data = await fsp.readFile(filePath);
  res.statusCode = 200;
  res.setHeader('content-type', contentType);
  res.setHeader('cache-control', cacheControl);
  res.setHeader('content-length', String(data.length));
  res.end(isHead ? undefined : data);
}

export function createServer(env = process.env) {
  return http.createServer(async (req, res) => {
    setSecurityHeaders(res);

    try {
      const handled = await handleApi(req, res, env);
      if (handled) return;
    } catch {
      if (!res.headersSent) {
        res.statusCode = 500;
        res.setHeader('content-type', 'application/json; charset=utf-8');
        res.end('{"error":"server"}');
      }
      return;
    }

    const method = (req.method || 'GET').toUpperCase();
    if (method !== 'GET' && method !== 'HEAD') {
      res.statusCode = 405;
      res.setHeader('content-type', 'text/plain; charset=utf-8');
      res.end('Method Not Allowed');
      return;
    }

    let pathname;
    try {
      const url = new URL(req.url || '/', 'http://localhost');
      pathname = decodeURIComponent(url.pathname);
    } catch {
      res.statusCode = 400;
      res.setHeader('content-type', 'text/plain; charset=utf-8');
      res.end('Bad Request');
      return;
    }

    const relPath = pathname === '/' ? '/index.html' : pathname;
    const candidate = path.resolve(DIST, '.' + relPath);
    if (candidate !== DIST && !candidate.startsWith(DIST + path.sep)) {
      res.statusCode = 403;
      res.setHeader('content-type', 'text/plain; charset=utf-8');
      res.end('Forbidden');
      return;
    }

    const isHead = method === 'HEAD';

    try {
      const stat = await fsp.stat(candidate);
      if (stat.isFile()) {
        const cacheControl = pathname.startsWith('/assets/')
          ? 'public, max-age=31536000, immutable'
          : path.extname(candidate).toLowerCase() === '.html'
            ? 'no-cache'
            : 'public, max-age=3600';
        await serveFile(res, candidate, isHead, cacheControl);
        return;
      }
    } catch {
      // Fall through to SPA fallback unless requesting a missing build asset.
    }

    if (pathname.startsWith('/assets/')) {
      res.statusCode = 404;
      res.setHeader('content-type', 'text/plain; charset=utf-8');
      res.end('Not Found');
      return;
    }

    const indexPath = path.join(DIST, 'index.html');
    try {
      await serveFile(res, indexPath, isHead, 'no-cache');
    } catch {
      res.statusCode = 404;
      res.setHeader('content-type', 'text/plain; charset=utf-8');
      res.end('Not Found');
    }
  });
}

const isMain = path.resolve(process.argv[1] || '') === fileURLToPath(import.meta.url);
if (isMain) {
  const env = { ...process.env };
  loadLocalEnv(env);

  const port = Number(env.PORT) || 8787;
  const host = env.HOST || '0.0.0.0';
  const server = createServer(env);

  server.listen(port, host, () => {
    const live = Boolean(env.OPENAI_API_KEY && env.OPENAI_API_KEY.trim());
    console.log(`Care Label server listening on http://${host}:${port} (live: ${live})`);
  });
}
