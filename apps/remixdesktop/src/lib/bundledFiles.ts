import path from 'path'

/**
 * Maps an app:// url to a file inside of the bundled web build.
 * Returns null for everything that would end up outside of `root`.
 */
export const resolveBundledFile = (root: string, url: string, paths: path.PlatformPath = path): string | null => {
  let pathname: string
  try {
    pathname = decodeURIComponent(new URL(url).pathname)
  } catch {
    return null
  }
  if (pathname.includes('\0')) return null
  if (pathname === '' || pathname.endsWith('/')) pathname += 'index.html'
  const base = paths.resolve(root)
  const file = paths.resolve(base, pathname.replace(/^[/\\]+/, ''))
  return file.startsWith(base + paths.sep) ? file : null
}

const CONTENT_TYPES: Record<string, string> = {
  '.css': 'text/css; charset=utf-8',
  '.eot': 'application/vnd.ms-fontobject',
  '.gif': 'image/gif',
  '.html': 'text/html; charset=utf-8',
  '.ico': 'image/x-icon',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.map': 'application/json; charset=utf-8',
  '.md': 'text/markdown; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.mp3': 'audio/mpeg',
  '.otf': 'font/otf',
  '.png': 'image/png',
  '.sol': 'text/plain; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.ttf': 'font/ttf',
  '.txt': 'text/plain; charset=utf-8',
  '.wasm': 'application/wasm',
  '.wav': 'audio/wav',
  '.webp': 'image/webp',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2'
}

export const contentType = (file: string): string =>
  CONTENT_TYPES[path.extname(file).toLowerCase()] ?? 'application/octet-stream'

/**
 * The web build only allows loopback in the connect-src of its CSP meta tag. CSP has no syntax for
 * the private LAN ranges, so the desktop app opens connect-src and leaves the decision to networkLock.ts.
 */
export const widenConnectSrc = (html: string): string =>
  html.replace(/connect-src [^;"]*/g, 'connect-src \'self\' data: blob: http: https: ws: wss:')
