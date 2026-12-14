#!/usr/bin/env node
/*
 * Serves the production build on loopback, without any dependency:
 *
 *   yarn start [--port 8080] [--nodes local-nodes.json]
 *
 * The page may only connect to itself and to loopback. A browser policy cannot express address ranges, so nodes
 * in the LAN have to be listed in local-nodes.json in the root of the repository, see local-nodes.example.json.
 * Every entry has to be a private address, anything else stops the server.
 */
const fs = require('fs')
const http = require('http')
const path = require('path')

require('ts-node').register({ transpileOnly: true, compilerOptions: { module: 'commonjs' } })
const { isLocalUrl, isLocalHost, LOCAL_ONLY_MESSAGE } = require('../libs/remix-lib/src/network-policy.ts')

const ROOT = path.join(__dirname, '../dist/apps/remix-ide')
const NODES_FILE = path.join(__dirname, '../local-nodes.json')

const TYPES = {
  '.css': 'text/css; charset=utf-8',
  '.html': 'text/html; charset=utf-8',
  '.ico': 'image/x-icon',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.mp3': 'audio/mpeg',
  '.png': 'image/png',
  '.sol': 'text/plain; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.ttf': 'font/ttf',
  '.wasm': 'application/wasm',
  '.webp': 'image/webp',
  '.woff': 'font/woff',
  '.woff2': 'font/woff2'
}

const readNodes = (file) => {
  const nodes = JSON.parse(fs.readFileSync(file, 'utf8'))
  if (!Array.isArray(nodes)) throw new Error(`${file} has to contain a list of URLs`)
  for (const node of nodes) {
    if (!isLocalUrl(node)) throw new Error(`${file}: "${node}" is not allowed. ${LOCAL_ONLY_MESSAGE}`)
  }
  return nodes.map((node) => new URL(node).origin)
}

/** The policy is part of every page (see apps/remix-ide/src/index.html); a second one could only restrict it further */
const addNodes = (html, nodes) => html.toString().replace(/(http-equiv="Content-Security-Policy"[^>]*connect-src )/, (match) => match + nodes.map((node) => `${node} `).join(''))

const createServer = (root, nodes) => http.createServer((request, response) => {
  const send = (status, body = '', headers = {}) => response.writeHead(status, { 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'no-referrer', 'X-DNS-Prefetch-Control': 'off', ...headers }).end(request.method === 'HEAD' ? undefined : body)
  if (!['GET', 'HEAD'].includes(request.method)) return send(405)

  // a foreign name pointing to loopback (DNS rebinding) gets nothing
  let file
  try {
    const url = new URL(request.url, `http://${request.headers.host}`)
    if (!isLocalHost(url.hostname)) return send(403)
    const pathname = decodeURIComponent(url.pathname)
    if (pathname.includes('\0')) return send(400)
    file = path.join(root, pathname)
  } catch (e) {
    return send(400)
  }
  if (file !== root && !file.startsWith(root + path.sep)) return send(403)
  if (file.endsWith(path.sep) || file === root) file = path.join(file, 'index.html')
  fs.readFile(file, (error, content) => {
    if (error) return send(404, 'Not found')
    const extension = path.extname(file)
    const hashed = /\.[0-9a-f]{16,}\.js$/.test(file)
    send(200, extension === '.html' ? addNodes(content, nodes) : content, {
      'Content-Type': TYPES[extension] || 'application/octet-stream',
      'Cache-Control': hashed ? 'max-age=31536000, immutable' : 'no-cache'
    })
  })
})

const main = () => {
  const option = (name) => process.argv.includes(name) ? process.argv[process.argv.indexOf(name) + 1] : undefined
  const port = Number(option('--port') || 8080)
  const nodesFile = option('--nodes') || (fs.existsSync(NODES_FILE) && NODES_FILE)
  if (!fs.existsSync(path.join(ROOT, 'index.html'))) throw new Error('There is no build yet. Run "yarn build:production" first.')
  const nodes = nodesFile ? readNodes(nodesFile) : []
  createServer(ROOT, nodes).listen(port, '127.0.0.1', () => {
    console.log(`Remix Local: http://127.0.0.1:${port}`)
    if (nodes.length) console.log(`Nodes in the LAN: ${nodes.join(', ')}`)
  }).on('error', (error) => {
    console.error(error.message)
    process.exit(1)
  })
}

if (require.main === module) {
  try {
    main()
  } catch (error) {
    console.error(error.message)
    process.exit(1)
  }
}
