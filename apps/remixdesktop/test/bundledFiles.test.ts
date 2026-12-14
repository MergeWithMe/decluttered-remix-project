import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import fs from 'node:fs'
import path from 'node:path'
import { contentType, resolveBundledFile, widenConnectSrc } from '../src/lib/bundledFiles'

const ROOT = '/opt/Remix Local/resources/app.asar/build/remix-ide'
const resolve = (url: string) => resolveBundledFile(ROOT, url, path.posix)

describe('app:// paths', () => {
  it('maps urls to files of the web build', () => {
    assert.equal(resolve('app://remix-local/index.html?opendir=%2Fhome#x'), `${ROOT}/index.html`)
    assert.equal(resolve('app://remix-local/assets/js/soljson/soljson-v0.8.34%2Bcommit.80d5c536.js'), `${ROOT}/assets/js/soljson/soljson-v0.8.34+commit.80d5c536.js`)
    assert.equal(resolve('app://remix-local/a%20b.json'), `${ROOT}/a b.json`)
  })
  it('serves the index of a directory', () => {
    assert.equal(resolve('app://remix-local'), `${ROOT}/index.html`)
    assert.equal(resolve('app://remix-local/'), `${ROOT}/index.html`)
    assert.equal(resolve('app://remix-local/plugins/solhint/'), `${ROOT}/plugins/solhint/index.html`)
  })
  it('never leaves the web build', () => {
    const inside = (file: string | null) => file === null || file.startsWith(`${ROOT}/`)
    for (const url of [
      'app://remix-local/../../../../etc/passwd',
      'app://remix-local/%2e%2e/%2e%2e/main.js',
      'app://remix-local/..%2f..%2fmain.js',
      'app://remix-local/assets/..%2f..%2f..%2fmain.js',
      'app://remix-local//etc/passwd',
      'app://remix-local/%2fetc/passwd'
    ]) assert.ok(inside(resolve(url)), url)
    assert.equal(resolve('app://remix-local/..%2fmain.js'), null)
    assert.equal(resolve('app://remix-local/..%2fremix-ide-other/x.js'), null)
    assert.equal(resolve('app://remix-local/..%2fremix-ide'), null)
  })
  it('rejects broken urls', () => {
    assert.equal(resolve('app://remix-local/%E0%A4%A'), null)
    assert.equal(resolve('app://remix-local/index.html%00.png'), null)
    assert.equal(resolve('nonsense'), null)
  })
  it('handles Windows separators and drive letters', () => {
    const root = 'C:\\Program Files\\Remix Local\\build\\remix-ide'
    const win = (url: string) => resolveBundledFile(root, url, path.win32)
    assert.equal(win('app://remix-local/assets/js/a.js'), `${root}\\assets\\js\\a.js`)
    for (const url of ['app://remix-local/..%5cmain.js', 'app://remix-local/C:%5cWindows%5cwin.ini', 'app://remix-local/D:/x', 'app://remix-local/%5c%5cserver%5cshare%5cx']) {
      const file = win(url)
      assert.ok(file === null || file.startsWith(`${root}\\`), `${url} -> ${file}`)
    }
    assert.equal(win('app://remix-local/C:%5cWindows%5cwin.ini'), null)
  })
})

describe('served content', () => {
  it('knows the types browsers are strict about', () => {
    assert.match(contentType('a/main.js'), /^text\/javascript/)
    assert.match(contentType('INDEX.HTML'), /^text\/html/)
    assert.match(contentType('a.css'), /^text\/css/)
    assert.equal(contentType('a.wasm'), 'application/wasm')
    assert.equal(contentType('a.unknown'), 'application/octet-stream')
  })
  it('opens connect-src of the real index.html and nothing else', () => {
    const html = fs.readFileSync(path.join(__dirname, '..', '..', '..', 'remix-ide', 'src', 'index.html'), 'utf8')
    const csp = (text: string) => /http-equiv="Content-Security-Policy" content="([^"]*)"/.exec(text)![1].split(';').map((part) => part.trim())
    const before = csp(html)
    const after = csp(widenConnectSrc(html))
    assert.deepEqual(after.filter((part) => !part.startsWith('connect-src')), before.filter((part) => !part.startsWith('connect-src')))
    assert.deepEqual(after.filter((part) => part.startsWith('connect-src')), ['connect-src \'self\' data: blob: http: https: ws: wss:'])
  })
})
