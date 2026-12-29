// Production server: serves the built SPA from dist/ and proxies /api/* to the
// impCentral API. The API rejects any request carrying an Origin header
// (PX300), and browsers always send one on POST, so the proxy strips Origin and
// Referer, the same way the Vite dev proxy does.
import { createReadStream } from 'node:fs'
import { stat } from 'node:fs/promises'
import http from 'node:http'
import https from 'node:https'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const PORT = Number(process.env.PORT ?? 3000)
const API_HOST = 'api.electricimp.com'
const DIST = path.join(path.dirname(fileURLToPath(import.meta.url)), 'dist')

const STRIP_REQUEST_HEADERS = ['host', 'origin', 'referer', 'connection', 'keep-alive']

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2',
  '.txt': 'text/plain; charset=utf-8',
}

function proxy(req, res) {
  const headers = { ...req.headers }
  for (const h of STRIP_REQUEST_HEADERS) delete headers[h]

  const upstream = https.request(
    {
      host: API_HOST,
      method: req.method,
      path: req.url.replace(/^\/api/, '') || '/',
      headers: { ...headers, host: API_HOST },
    },
    (up) => {
      res.writeHead(up.statusCode ?? 502, up.headers)
      // flushHeaders so SSE (/logstream) starts streaming immediately
      res.flushHeaders()
      up.pipe(res)
    },
  )
  upstream.on('error', (err) => {
    console.error('proxy error:', err.message)
    if (!res.headersSent) res.writeHead(502, { 'content-type': 'text/plain' })
    res.end('Bad gateway')
  })
  // Tear down the upstream connection when the browser goes away (e.g. closed log stream)
  res.on('close', () => upstream.destroy())
  req.pipe(upstream)
}

async function fileAt(urlPath) {
  let decoded
  try {
    decoded = decodeURIComponent(urlPath)
  } catch {
    return null
  }
  const filePath = path.join(DIST, path.normalize(decoded))
  if (!filePath.startsWith(DIST + path.sep)) return null
  try {
    const s = await stat(filePath)
    return s.isFile() ? filePath : null
  } catch {
    return null
  }
}

function sendFile(res, filePath, cacheControl) {
  res.writeHead(200, {
    'content-type': MIME[path.extname(filePath)] ?? 'application/octet-stream',
    'cache-control': cacheControl,
  })
  createReadStream(filePath).pipe(res)
}

async function serveStatic(req, res) {
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    res.writeHead(405).end()
    return
  }
  const urlPath = new URL(req.url, 'http://x').pathname
  const filePath = await fileAt(urlPath)
  if (filePath) {
    // Vite emits content-hashed filenames under /assets
    const immutable = urlPath.startsWith('/assets/')
    sendFile(res, filePath, immutable ? 'public, max-age=31536000, immutable' : 'no-cache')
    return
  }
  // SPA fallback for client-side routes
  sendFile(res, path.join(DIST, 'index.html'), 'no-cache')
}

http
  .createServer((req, res) => {
    if (req.url === '/api' || req.url.startsWith('/api/')) proxy(req, res)
    else serveStatic(req, res)
  })
  .listen(PORT, () => console.log(`listening on :${PORT}`))
