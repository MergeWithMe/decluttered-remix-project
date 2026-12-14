import { expect, test } from './ide'

test('runs a script with ethers, and one with mocha', async ({ ide }) => {
  await ide.open()
  await ide.addFile('scripts/accounts.ts', `import { ethers } from 'ethers'
(async () => {
  const provider = new ethers.providers.Web3Provider(web3Provider)
  const accounts: string[] = await provider.listAccounts()
  console.log('ethers', ethers.version, 'accounts', accounts.length)
})()`)
  await ide.call('scriptRunnerBridge', 'execute', await ide.call('fileManager', 'readFile', 'scripts/accounts.ts'), 'scripts/accounts.ts')
  await expect(ide.terminal).toContainText(/ethers\/5\.\d+\.\d+accounts\d+/)

  await ide.run(`await remix.call('scriptRunnerBridge', 'execute', "const { expect } = require('chai'); describe('Math', () => { it('adds', () => { expect(1 + 1).to.equal(2) }); it('fails', () => { expect(1).to.equal(2) }) })", 'tests/math.test.js')`)
  await expect(ide.terminal).toContainText('Passed: 1, failed: 1')
})

test('deploys with the script of the default workspace', async ({ ide }) => {
  await ide.open()
  await ide.openFile('contracts/1_Storage.sol')
  await ide.compile()
  await expect(ide.id('compiledContracts')).toContainText('Storage')
  await ide.openFile('scripts/deploy_with_ethers.ts')
  await ide.id('compile-action').click()
  await expect(ide.terminal).toContainText(/address:.*0x[0-9a-fA-F]{40}/s)
})
