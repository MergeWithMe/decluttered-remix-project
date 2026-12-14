import { _electron, ElectronApplication, expect, test } from '@playwright/test'
import { execFileSync } from 'child_process'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'fs'
import { AddressInfo } from 'net'
import { networkInterfaces, tmpdir } from 'os'
import { join, resolve } from 'path'
import { Ide } from './ide'
import { isLocalHost } from '../libs/remix-lib/src/network-policy'
import { BALANCE, CONTRACT, createArchiveNode, word } from '../libs/remix-simulator/test/helpers/archive-node'

/**
 * The desktop app: yarn build:desktop && yarn --cwd apps/remixdesktop build
 * Needs a display. Skipped without one, or without a build.
 * DESKTOP_APP=apps/remixdesktop/release/... tests the AppImage or the executable of a packaged app instead.
 */
const APP = join(__dirname, '../apps/remixdesktop')
const PACKAGED = process.env.DESKTOP_APP && resolve(process.env.DESKTOP_APP)
const ready = (PACKAGED || existsSync(join(APP, 'build/remix-ide/index.html'))) && !!(process.env.DISPLAY || process.env.WAYLAND_DISPLAY)
test.skip(!ready, 'no desktop build or no display')
test.describe.configure({ mode: 'default' }) // one window at a time: covered ones are not drawn

let app: ElectronApplication
let ide: Ide
let folder: string
let project: string
const output: string[] = []

test.beforeEach(async () => {
  folder = mkdtempSync(join(tmpdir(), 'remix-desktop-')) // not in here, git would find this repository
  project = join(folder, 'project')
  mkdirSync(join(project, 'contracts'), { recursive: true })
  writeFileSync(join(project, 'contracts/Token.sol'), `// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import {ERC20} from "@openzeppelin/contracts/token/ERC20/ERC20.sol";

contract Token is ERC20("Token", "TKN") {
    constructor() {
        _mint(msg.sender, 1000);
    }
}
`)
  app = await _electron.launch({
    executablePath: PACKAGED || join(APP, 'node_modules/electron/dist/electron'),
    args: [...(process.env.WAYLAND_DISPLAY ? ['--ozone-platform=wayland'] : []), `--user-data-dir=${join(folder, 'data')}`, `--log-net-log=${join(folder, 'network.json')}`, ...(PACKAGED ? [] : [APP])],
    env: { ...process.env, NODE_ENV: 'production', XDG_DATA_HOME: join(folder, 'share') } // not the application menu of the user
  })
  output.length = 0
  for (const stream of [app.process().stdout, app.process().stderr]) stream?.on('data', (data) => output.push(String(data)))
  const page = await app.firstWindow()
  ide = new Ide(page)
  await ide.id('apploaded').waitFor({ state: 'attached' })
  await page.goto(`app://remix-local/index.html?opendir=${encodeURIComponent(project)}`)
  await ide.id('apploaded').waitFor({ state: 'attached' })
  await ide.id('compilerloaded').waitFor({ state: 'attached' })
  await ide.id('toggleBottomPanelIcon').click()
})

test.afterEach(async () => {
  if (test.info().status !== test.info().expectedStatus) console.log(output.filter((line) => !line.includes('Fontconfig')).join(''), ide.errors)
  await app.close()
  rmSync(folder, { recursive: true, force: true })
})

test('works on a folder of the disk', async () => {
  await ide.openFile('contracts/Token.sol')
  await ide.compile()
  await expect(ide.id('compiledContracts')).toContainText('Token')
  await ide.deploy('Token')
  await ide.id('udappDeployedContractsTab').click()
  await expect(ide.id('deployedContractItem-0')).toContainText('TOKEN', { ignoreCase: true })
  await ide.call('fileManager', 'writeFile', 'notes.txt', 'written by the IDE')
  expect(readFileSync(join(project, 'notes.txt'), 'utf8')).toBe('written by the IDE')
})

test('does not even try to reach anything on its own', async () => {
  await ide.page.waitForTimeout(5000)
  await app.close() // completes the log
  const log = readFileSync(join(folder, 'network.json'), 'utf8')
  expect(log.match(/"(https?|wss?):\/\/[^"]+"/g)).toBeNull()
  const { constants: { logEventTypes }, events } = JSON.parse(log)
  const connections = [logEventTypes.TCP_CONNECT, logEventTypes.UDP_CONNECT]
  expect(connections).toEqual([expect.any(Number), expect.any(Number)])
  expect(events.filter((event: { type: number }) => connections.includes(event.type))).toEqual([])
})

test('forks a local node and reaches nothing else', async () => {
  const requests: { method: string, params: any[] }[] = []
  const node = createArchiveNode(requests)
  // the address of this computer in the LAN if it has one, the browser tests cover loopback
  const addresses = Object.values(networkInterfaces()).flat().filter((entry) => entry?.family === 'IPv4' && !entry.internal && isLocalHost(entry.address))
  const host = addresses[0]?.address || '127.0.0.1'
  test.info().annotations.push({ type: 'node', description: host })
  await new Promise<void>((resolve) => node.listen(0, host, resolve))
  await ide.selectFork(`http://${host}:${(node.address() as AddressInfo).port}`, '7')
  await ide.id('vm-custom-fork-modal-footer-ok-react').click()
  await expect(ide.id('selected-provider-vm-custom-fork')).toBeVisible()
  await expect(async () => {
    await ide.run([
      "const [from] = await web3Provider.request({ method: 'eth_accounts', params: [] })",
      `const slot = await web3Provider.request({ method: 'eth_call', params: [{ from, to: '${CONTRACT}', data: '0x' }, 'latest'] })`,
      `const balance = await web3Provider.request({ method: 'eth_getBalance', params: ['${CONTRACT}', 'latest'] })`,
      "console.log('slot ' + slot + ' balance ' + Number(balance))"
    ].join('; '))
    await expect(ide.terminal).toContainText(`slot ${word(7)} balance ${Number(BALANCE)}`, { timeout: 5000 })
  }).toPass({ timeout: 30000 })
  node.close()
  node.closeAllConnections()

  // below the page: the sessions and sockets of the main process
  const outcome = await app.evaluate(async ({ net, session }) => {
    const failed = (action: Promise<unknown>) => action.then(() => 'open', (error: Error) => error.message)
    return {
      electron: await failed(net.fetch('http://93.184.215.14/')),
      name: await failed(session.defaultSession.resolveHost('example.com')),
      node: await failed(fetch('http://93.184.215.14/').catch((error) => { throw error.cause || error }))
    }
  })
  expect(outcome.electron).toContain('ERR_BLOCKED_BY_CLIENT')
  expect(outcome.name).toContain('ERR_NAME_NOT_RESOLVED')
  expect(outcome.node).toContain('Blocked connection')
})

test('searches the folder, commits it and opens a shell in it', async () => {
  const { page } = ide
  await ide.showPanel('search')
  await page.locator('#search_input').fill('_mint')
  await expect(page.locator('#side-panel')).toContainText('Token.sol')

  await ide.showPanel('dgit')
  await ide.id('github-panel').click()
  await ide.id('gitubUsername').fill('Alice')
  await ide.id('githubEmail').fill('alice@example.com')
  await ide.id('saveGitHubCredentials').click()
  await ide.id('initgit-btn').click()
  await ide.id('sourcecontrol-panel').click()
  await ide.id('sourcecontrol-add-all').click()
  await ide.id('commitMessage').fill('first commit')
  await ide.id('commitButton').click()
  await ide.id('commits-panel').click()
  await expect(ide.id('commits-current-branch-main')).toContainText('first commit')
  expect(String(execFileSync('git', ['log', '--format=%an: %s'], { cwd: project }))).toContain('Alice: first commit')

  await ide.id('tabXTerm').click()
  await page.locator('.xterm').click()
  await page.keyboard.type('env > env.txt; echo $((6*7)) > answer.txt\n')
  await expect(() => expect(readFileSync(join(project, 'answer.txt'), 'utf8')).toBe('42\n')).toPass({ timeout: 10000 })
  expect(readFileSync(join(project, 'env.txt'), 'utf8')).not.toMatch(/^(APPDIR|ARGV0)=/m)
})

test('adds the AppImage to the application menu', async () => {
  test.skip(!PACKAGED?.endsWith('.AppImage'), 'not an AppImage')
  const entry = readFileSync(join(folder, 'share/applications/remix-local-appimage.desktop'), 'utf8')
  expect(entry).toContain(`\nTryExec=${PACKAGED}\nExec="${PACKAGED}" %U\n`)
  expect(existsSync(entry.match(/^Icon=(.*)$/m)![1])).toBe(true)
})
