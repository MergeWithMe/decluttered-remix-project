import { AddressInfo } from 'net'
import { expect, test } from './ide'
import { BALANCE, CONTRACT, createArchiveNode, word } from '../libs/remix-simulator/test/helpers/archive-node'

const requests: { method: string, params: any[] }[] = []
const server = createArchiveNode(requests)
let nodeUrl: string

test.beforeAll(async () => {
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve))
  nodeUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}`
})

test.afterAll(() => {
  server.close()
  server.closeAllConnections()
})

test('starts without contacting anything but itself', async ({ ide }) => {
  await ide.open()
  await ide.page.waitForTimeout(3000)
  expect(ide.otherRequests).toEqual([])
  expect(ide.errors).toEqual([])
})

test('blocks connections, navigation and WebRTC to external addresses', async ({ ide, page }) => {
  await ide.open()
  const outcome = await page.evaluate(async () => {
    const failed = (action: () => Promise<unknown>) => action().then(() => 'open', () => 'blocked')
    const link = Object.assign(document.createElement('a'), { href: 'https://example.com/', target: '_blank' })
    document.body.append(link)
    link.click()
    return {
      fetch: await failed(() => fetch('https://example.com/')),
      image: await failed(() => new Promise((resolve, reject) => Object.assign(new Image(), { onload: resolve, onerror: reject, src: 'https://example.com/a.png' }))),
      script: await failed(() => new Promise((resolve, reject) => document.head.append(Object.assign(document.createElement('script'), { onload: resolve, onerror: reject, src: 'https://example.com/a.js' })))),
      socket: await failed(() => new Promise((resolve, reject) => Object.assign(new WebSocket('wss://example.com/'), { onopen: resolve, onerror: reject }))),
      beacon: navigator.sendBeacon('https://example.com/', 'x'),
      popup: window.open('https://example.com/'),
      webrtc: typeof window.RTCPeerConnection
    }
  })
  expect(outcome).toMatchObject({ fetch: 'blocked', image: 'blocked', script: 'blocked', socket: 'blocked', popup: null, webrtc: 'undefined' })
  expect(page.context().pages()).toHaveLength(1)
  await expect(page.locator('#network-guard-notice')).toContainText('https://example.com/')
})

test('forks a block of a local archive node', async ({ ide }) => {
  await ide.open()
  await ide.selectFork(nodeUrl, '7')
  await ide.id('vm-custom-fork-modal-footer-ok-react').click()
  await expect(ide.id('selected-provider-vm-custom-fork')).toBeVisible()

  // the VM starts again for the fork, calls that come too early are rejected
  await expect(async () => {
    await ide.run([
      "const [from] = await web3Provider.request({ method: 'eth_accounts', params: [] })",
      `const slot = await web3Provider.request({ method: 'eth_call', params: [{ from, to: '${CONTRACT}', data: '0x' }, 'latest'] })`,
      `const balance = await web3Provider.request({ method: 'eth_getBalance', params: ['${CONTRACT}', 'latest'] })`,
      "console.log('slot ' + slot + ' balance ' + Number(balance))"
    ].join('; '))
    await expect(ide.terminal).toContainText(`slot ${word(7)} balance ${Number(BALANCE)}`, { timeout: 5000 })
  }).toPass({ timeout: 30000 })
  expect(requests.filter(({ method }) => method === 'eth_getStorageAt').map(({ params }) => Number(params[2]))).toContain(7)
})

test('explains that a past block needs an archive node', async ({ ide, page }) => {
  await ide.open()
  await ide.selectFork(nodeUrl, '2')
  await ide.id('vm-custom-fork-modal-footer-ok-react').click()
  await expect(page.locator('.modal-content:visible')).toContainText('has no state for block 2. Forking a past block needs an archive node.')
  await expect(ide.id('selected-provider-vm-osaka')).toBeAttached()
})

for (const url of ['https://mainnet.infura.io/v3/key', 'http://8.8.8.8:8545', 'http://node.example:8545', 'http://127.0.0.1.example.com']) {
  test(`refuses to fork from ${url}`, async ({ ide, page }) => {
    await ide.open()
    await ide.selectFork(url, 'latest')
    await expect(page.locator('.modal-content:visible')).toContainText('Only local nodes are allowed')
    await expect(ide.id('vm-custom-fork-modal-footer-ok-react')).toBeDisabled()
  })
}
