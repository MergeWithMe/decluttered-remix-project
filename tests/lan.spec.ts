import { ChildProcess, spawn } from 'child_process'
import { writeFileSync } from 'fs'
import { AddressInfo } from 'net'
import { expect, test } from './ide'
import { CONTRACT, createArchiveNode } from '../libs/remix-simulator/test/helpers/archive-node'

const LAN_NODE = 'http://192.168.77.20:8545'
const PORT = 8138

let server: ChildProcess

/** Starts the IDE with a list of nodes and waits for the first line it prints */
const serve = async (nodes: string[]): Promise<string> => {
  const file = test.info().outputPath('nodes.json')
  writeFileSync(file, JSON.stringify(nodes))
  server = spawn('node', ['scripts/serve-local.js', '--port', String(PORT), '--nodes', file])
  return new Promise((resolve) => [server.stdout, server.stderr].forEach((stream) => stream?.once('data', (data) => resolve(String(data)))))
}

test.describe.configure({ mode: 'serial' })
test.afterEach(() => { server.kill() })

test('connects to a listed node in the LAN only', async ({ ide, page }) => {
  expect(await serve([LAN_NODE])).toContain(`http://127.0.0.1:${PORT}`)
  const node = createArchiveNode([])
  await new Promise<void>((resolve) => node.listen(0, '127.0.0.1', resolve))
  const { port } = node.address() as AddressInfo
  // no machine in the LAN is needed: requests that pass the policy of the page are answered by a node on loopback
  ide.nodes.push(new URL(LAN_NODE).hostname)
  await page.route(`${LAN_NODE}/**`, async (route) => route.fulfill({ response: await route.fetch({ url: `http://127.0.0.1:${port}` }) }))

  await ide.open(`http://127.0.0.1:${PORT}/`)
  const read = (url: string) => page.evaluate((url) => fetch(url, { method: 'POST', body: '{}' }).then(() => 'open', () => 'blocked'), url)
  expect(await read('http://192.168.77.21:8545')).toBe('blocked')

  await ide.selectFork(LAN_NODE, '7')
  await ide.id('vm-custom-fork-modal-footer-ok-react').click()
  await expect(ide.id('selected-provider-vm-custom-fork')).toBeVisible()
  await expect(async () => {
    await ide.run(`web3Provider.request({ method: 'eth_getCode', params: ['${CONTRACT}', 'latest'] }).then((code) => console.log('code of ' + code.length))`)
    await expect(ide.terminal).toContainText(/code of [1-9]\d+/, { timeout: 5000 })
  }).toPass({ timeout: 30000 })
  node.close()
  node.closeAllConnections()
})

for (const url of ['https://mainnet.infura.io/v3/key', 'http://8.8.8.8:8545', 'http://node.example:8545']) {
  test(`does not start with ${url} in the list`, async () => {
    expect(await serve([LAN_NODE, url])).toContain(`"${url}" is not allowed`)
  })
}
