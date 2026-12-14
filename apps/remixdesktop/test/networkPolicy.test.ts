import assert from 'node:assert/strict'
import { describe, it } from 'node:test'
import { BUNDLED_APP_URL, chromiumSwitches, hostResolverRules, isAllowedNavigation, isAllowedPermission, isAllowedRequest, isSameOrigin } from '../src/lib/networkPolicy'

const DEV_URL = 'http://localhost:8080/'

describe('requests', () => {
  const allowed = [
    BUNDLED_APP_URL,
    `${BUNDLED_APP_URL}?opendir=%2Fhome%2Fme`,
    'app://remix-local/assets/js/soljson/list.json',
    'http://localhost:8545',
    'ws://127.0.0.1:8546/',
    'http://127.1:8545',
    'http://[::1]:8545',
    'http://10.0.0.4:8545',
    'https://172.16.0.1/rpc',
    'wss://172.31.255.255/',
    'http://192.168.1.20:8545',
    'http://[fd12:3456::1]:8545',
    'data:image/png;base64,AAAA',
    'blob:app://remix-local/1b0a',
    'devtools://devtools/bundled/devtools_app.html'
  ]
  const blocked = [
    'https://binaries.soliditylang.org/bin/list.json',
    'https://remix.ethereum.org/',
    'wss://mainnet.infura.io/ws',
    'http://1.1.1.1/',
    'http://172.32.0.1/',
    'http://192.169.0.1/',
    'http://169.254.169.254/latest/meta-data',
    'http://0.0.0.0:8545',
    'http://[2606:4700::1111]/',
    'http://134744072/',
    'http://localhost.example.com/',
    'http://localhost@example.com/',
    'http://10.example.com/',
    'http://192.168.1.20.nip.io/',
    'http://node.local:8545',
    'app://other/index.html',
    'app://remix-local.example.com/index.html',
    'file:///etc/passwd',
    'ftp://192.168.1.20/',
    'devtools://devtools/remote/serve_file/@1/inspector.html',
    'chrome-extension://abc/page.html',
    'vscode://file/home',
    'not a url',
    ''
  ]
  for (const url of allowed) it(`allows ${url}`, () => assert.equal(isAllowedRequest(url), true))
  for (const url of blocked) it(`blocks ${url || 'an empty url'}`, () => assert.equal(isAllowedRequest(url), false))
})

describe('navigation', () => {
  it('stays on the page of the app', () => {
    assert.equal(isAllowedNavigation('app://remix-local/index.html#a=b', BUNDLED_APP_URL, true), true)
    assert.equal(isAllowedNavigation('http://localhost:8080/?opendir=x', DEV_URL, true), true)
  })
  it('does not leave the app, not even for a local address', () => {
    for (const url of ['https://example.com/', 'http://localhost:8545/', 'http://192.168.1.20/', 'file:///etc/passwd', 'blob:app://remix-local/1', 'about:blank']) {
      assert.equal(isAllowedNavigation(url, BUNDLED_APP_URL, true), false, url)
    }
    assert.equal(isAllowedNavigation(BUNDLED_APP_URL, DEV_URL, true), false)
  })
  it('lets frames show the app and blobs only', () => {
    assert.equal(isAllowedNavigation('app://remix-local/plugins/solhint/index.html', BUNDLED_APP_URL, false), true)
    assert.equal(isAllowedNavigation('blob:app://remix-local/1', BUNDLED_APP_URL, false), true)
    assert.equal(isAllowedNavigation('about:srcdoc', BUNDLED_APP_URL, false), true)
    assert.equal(isAllowedNavigation('https://example.com/', BUNDLED_APP_URL, false), false)
    assert.equal(isAllowedNavigation('javascript:alert(1)', BUNDLED_APP_URL, false), false)
  })
  it('compares scheme, host and port', () => {
    assert.equal(isSameOrigin('http://localhost:8080/a', 'http://localhost:8080/b'), true)
    assert.equal(isSameOrigin('http://localhost:8081/', 'http://localhost:8080/'), false)
    assert.equal(isSameOrigin('https://localhost:8080/', 'http://localhost:8080/'), false)
    assert.equal(isSameOrigin('nonsense', 'nonsense'), false)
  })
})

describe('host resolver rules', () => {
  // the matching of net/base/host_mapping_rules.cc: exclusions first, then the first pattern that fits
  const rules = hostResolverRules().split(',').map((rule) => rule.trim().split(' '))
  const matches = (host: string, pattern: string) =>
    new RegExp(`^${pattern.split('*').map((part) => part.replace(/[.\\^$+?()[\]{}|]/g, '\\$&')).join('.*')}$`).test(host)
  const resolves = (host: string) =>
    rules.some(([kind, pattern]) => kind === 'EXCLUDE' && matches(host, pattern)) ||
    !rules.some(([kind, pattern]) => kind === 'MAP' && matches(host, pattern))

  it('consists of rules Chromium understands', () => {
    for (const rule of rules) {
      assert.ok((rule[0] === 'MAP' && rule.length === 3 && rule[2] === '~NOTFOUND') || (rule[0] === 'EXCLUDE' && rule.length === 2), rule.join(' '))
    }
  })
  it('keeps localhost and IP literals', () => {
    for (const host of ['localhost', '127.0.0.1', '10.1.2.3', '192.168.1.20', '::1', 'fd12:3456::1']) assert.equal(resolves(host), true, host)
  })
  it('fails for every other hostname', () => {
    for (const host of ['example.com', '10.example.com', '192.168.1.20.nip.io', 'nas', 'localhost.example.com', 'xn--bcher-kva.example', '1-2', '1_2']) {
      assert.equal(resolves(host), false, host)
    }
  })
})

describe('chromium switches and permissions', () => {
  it('sends everything that is not local to a proxy that does not exist', () => {
    const valueOf = (name: string) => chromiumSwitches().find(([key]) => key === name)?.[1]
    assert.equal(valueOf('proxy-server'), 'http://127.0.0.1:9')
    assert.equal(valueOf('proxy-bypass-list'), '10.0.0.0/8;172.16.0.0/12;192.168.0.0/16;fc00::/7')
  })
  it('grants the clipboard only', () => {
    assert.equal(isAllowedPermission('clipboard-read'), true)
    assert.equal(isAllowedPermission('clipboard-sanitized-write'), true)
    for (const permission of ['geolocation', 'media', 'notifications', 'openExternal', 'midi', 'display-capture', 'unknown']) {
      assert.equal(isAllowedPermission(permission), false, permission)
    }
  })
})
