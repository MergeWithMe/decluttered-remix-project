/* global describe, before, after, it */
import { Provider } from '../src/index'
import * as assert from 'assert'
import { Server } from 'http'
import { AddressInfo } from 'net'
import { BrowserProvider } from 'ethers'
import { bytesToBigInt, bytesToHex, createAddressFromString, hexToBytes } from '@ethereumjs/util'
import { BALANCE, CODE, CONTRACT, LATEST_BLOCK, NONCE, createArchiveNode, word } from './helpers/archive-node'

describe('Fork of a local archive node', () => {
  let server: Server
  let nodeUrl: string
  const requests: any[] = []

  before((done) => {
    server = createArchiveNode(requests).listen(0, '127.0.0.1', () => {
      nodeUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}`
      done()
    })
  })

  after(() => {
    server.close()
    server.closeAllConnections()
  })

  const fork = async (blockNumber: number | 'latest') => {
    const provider = new Provider({ fork: 'osaka', nodeUrl, blockNumber } as any)
    await provider.init()
    const ethersProvider = new BrowserProvider(provider as any)
    const [from] = await ethersProvider.send('eth_accounts', [])
    return {
      ethersProvider,
      stateManager: provider.vmContext.vm().stateManager,
      read: async () => Number(await ethersProvider.send('eth_call', [{ from, to: CONTRACT, data: '0x' }, 'latest'])),
      write: (value: number) => ethersProvider.send('eth_sendTransaction', [{ from, to: CONTRACT, data: word(value), gas: '0x30000' }])
    }
  }

  it('should read the state of the given block', async () => {
    const { read } = await fork(7)
    assert.equal(await read(), 7)
    assert.ok(requests.filter(({ method }) => method === 'eth_getStorageAt').every(({ params }) => Number(params[2]) === 7))
  })

  it('should read the state of the latest block', async () => {
    const { read } = await fork('latest')
    assert.equal(await read(), LATEST_BLOCK)
  })

  it('should keep changes in the fork, also when a value becomes zero', async () => {
    const { read, write } = await fork(7)
    await write(42)
    assert.equal(await read(), 42)
    await write(0)
    assert.equal(await read(), 0)
  })

  it('should load balance, nonce and code of an account', async () => {
    const { ethersProvider } = await fork(7)
    assert.equal(await ethersProvider.send('eth_getBalance', [CONTRACT, 'latest']), Number(BALANCE))
    assert.equal(await ethersProvider.send('eth_getTransactionCount', [CONTRACT, 'latest']), Number(NONCE))
    assert.equal(await ethersProvider.send('eth_getCode', [CONTRACT, 'latest']), CODE)
    assert.equal(await ethersProvider.send('eth_getStorageAt', [CONTRACT, '0x0', 'latest']), '0x07')
  })

  describe('state manager', () => {
    const address = createAddressFromString(CONTRACT)
    const slot = hexToBytes(word(0) as any)
    const other = hexToBytes(word(1) as any)
    const value = async (stateManager, key = slot) => Number(bytesToBigInt(await stateManager.getStorage(address, key)))

    it('should restore the value of the node when a change is reverted', async () => {
      const { stateManager } = await fork(7)
      await stateManager.checkpoint()
      await stateManager.putStorage(address, slot, new Uint8Array(0))
      assert.equal(await value(stateManager), 0)
      await stateManager.revert()
      assert.equal(await value(stateManager), 7)
    })

    it('should keep changes in a copy and in the state root', async () => {
      const { stateManager } = await fork(7)
      const before = await stateManager.getStateRoot()
      await stateManager.putStorage(address, slot, new Uint8Array(0))
      const after = await stateManager.getStateRoot()
      assert.equal(await value(stateManager.shallowCopy()), 0)
      await stateManager.setStateRoot(before)
      assert.equal(await value(stateManager), 7)
      await stateManager.setStateRoot(after)
      assert.equal(await value(stateManager), 0)
    })

    it('should not bring back a deleted account', async () => {
      const { stateManager } = await fork(7)
      await stateManager.deleteAccount(address)
      const account = await stateManager.getAccount(address)
      assert.ok(!account || account.isEmpty())
      assert.equal((await stateManager.getCode(address)).length, 0)
      assert.equal(await value(stateManager), 0)
    })

    it('should start with empty storage when a contract is created again', async () => {
      const { stateManager } = await fork(7)
      await stateManager.clearStorage(address)
      assert.equal(await value(stateManager), 0)
      await stateManager.putStorage(address, other, Uint8Array.of(5))
      assert.equal(await value(stateManager.shallowCopy(), other), 5)
      assert.equal(await value(stateManager.shallowCopy()), 0)
    })

    it('should dump the slots known so far', async () => {
      const { stateManager } = await fork(7)
      await value(stateManager)
      await stateManager.putStorage(address, other, Uint8Array.of(5))
      const dump: any[] = Object.values(await stateManager.dumpStorage(address))
      assert.deepEqual(dump.map(({ key, value }) => [key, value]).sort(), [[bytesToHex(slot), '0x07'], [bytesToHex(other), '0x05']])
    })
  })

  it('should explain that a pruned block needs an archive node', async () => {
    await assert.rejects(fork(1), /has no state for block 1\. Forking a past block needs an archive node\. missing trie node/)
  })

  it('should only accept local nodes', async () => {
    for (const url of ['https://mainnet.infura.io/v3/key', 'http://8.8.8.8:8545', 'http://node.example:8545']) {
      await assert.rejects(async () => {
        await new Provider({ fork: 'osaka', nodeUrl: url, blockNumber: 'latest' } as any).init()
      }, /Blocked connection/)
    }
  })
})
