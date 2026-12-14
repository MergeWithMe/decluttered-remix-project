import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { execFile } from 'node:child_process'
import fs from 'node:fs'
import http from 'node:http'
import { AddressInfo } from 'node:net'
import path from 'node:path'
import { promisify } from 'node:util'
import { offlineEnv } from '../src/lib/offlineEnv'

// installed apps live in folders such as "/opt/Remix Local"
const guard = path.join(__dirname, 'with space', 'nodeNetworkGuard.js')
fs.cpSync(path.join(__dirname, '..', 'src', 'lib', 'nodeNetworkGuard.js'), guard)

const env = offlineEnv({ ...process.env, NODE_OPTIONS: '--no-warnings' }, guard)

const run = async (script: string) => {
  const { stdout } = await promisify(execFile)(process.execPath, ['-e', script], { env })
  return stdout.trim()
}

describe('environment of the local tools', () => {
  it('keeps the existing environment', () => {
    assert.equal(env.PATH, process.env.PATH)
    assert.ok(env.NODE_OPTIONS!.startsWith('--no-warnings --require "'))
  })
  it('blocks proxies, git transports and npm', () => {
    assert.equal(env.HTTPS_PROXY, 'http://127.0.0.1:9')
    assert.equal(env.https_proxy, 'http://127.0.0.1:9')
    assert.equal(env.GIT_ALLOW_PROTOCOL, 'file')
    assert.equal(env.npm_config_offline, 'true')
  })
  it('stops git before it opens a connection', async () => {
    await assert.rejects(promisify(execFile)('git', ['ls-remote', 'https://127.0.0.1:9/x.git'], { env }), /transport 'https' not allowed/)
  })
})

describe('node network guard', () => {
  for (const [name, script] of [
    ['fetch', 'fetch("https://example.com/").catch((e) => console.log(e.cause.message))'],
    ['https', 'require("https").get("https://example.com/").on("error", (e) => console.log(e.message))'],
    ['http to a public address', 'require("http").get("http://8.8.8.8/").on("error", (e) => console.log(e.message))'],
    ['net.connect', 'require("net").connect(443, "example.com").on("error", (e) => console.log(e.message))'],
    ['socket.connect', 'new (require("net").Socket)().connect(443, "example.com", () => console.log("connected")).on("error", (e) => console.log(e.message))'],
    ['an IPv6 address', 'require("net").connect({ host: "2606:4700::1111", port: 443 }).on("error", (e) => console.log(e.message))'],
    ['a worker', 'new (require("worker_threads").Worker)(`require("net").connect(443, "example.com").on("error", (e) => console.log(e.message))`, { eval: true })']
  ]) {
    it(`blocks ${name}`, async () => assert.match(await run(script), /^Blocked connection to /))
  }

  it('allows local servers', async () => {
    const server = http.createServer((_request, response) => response.end('local node')).listen(0, '127.0.0.1')
    await new Promise((resolve) => server.once('listening', resolve))
    const { port } = server.address() as AddressInfo
    try {
      for (const host of ['127.0.0.1', 'localhost']) {
        assert.equal(await run(`fetch("http://${host}:${port}/").then((r) => r.text()).then(console.log)`), 'local node')
      }
      assert.equal(await run(`require("net").connect(${port}).on("connect", function () { console.log("connected"); this.destroy() })`), 'connected')
    } finally {
      server.close()
    }
  })
})
