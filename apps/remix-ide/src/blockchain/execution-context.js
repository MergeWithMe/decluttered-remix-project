'use strict'
import { ethers, toNumber } from 'ethers'
import { execution } from '@remix-project/remix-lib'
import EventManager from '../lib/events'
import { bytesToHex } from '@ethereumjs/util'

let provider = new ethers.AbstractProvider()

/*
  trigger contextChanged, web3EndpointChanged
*/
export class ExecutionContext {
  constructor () {
    this.event = new EventManager()
    this.executionContext = 'vm-osaka'
    this.lastBlock = null
    this.blockGasLimitDefault = 4300000
    this.blockGasLimit = this.blockGasLimitDefault
    this.currentFork = 'osaka'
    this.mainNetGenesisHash = '0xd4e56740f876aef8c010b86a40d5f56745a118d0906a34e69aec8c0db1cb8fa3'
    this.customNetWorks = {}
    this.blocks = {}
    this.latestBlockNumber = 0
    this.txs = {}
    this.customWeb3 = {} // mapping between a context name and a web3.js instance
    this.isConnected = false
  }

  init (config) {
    this.executionContext = 'vm-osaka'
    this.event.trigger('contextChanged', [this.executionContext])
  }

  getProvider () {
    return this.executionContext
  }

  getProviderObject () {
    return this.customNetWorks[this.executionContext]
  }

  getCurrentFork () {
    return this.currentFork
  }

  isVM () {
    return this.executionContext.startsWith('vm')
  }

  setWeb3 (context, web3) {
    this.customWeb3[context] = web3
  }

  web3 () {
    if (this.customWeb3[this.executionContext]) return this.customWeb3[this.executionContext]
    return provider
  }

  async detectNetwork () {
    if (this.isVM()) {
      return { id: '-', name: 'VM' }
    } else {
      if (!provider) {
        throw new Error('No provider set')
      }
      const network = await provider.getNetwork()
      const id = parseInt(network.chainId)
      let name = 'Custom'
      if (id === 1) name = 'Main'
      else if (id === 11155111) name = 'Sepolia'

      if (id === 1) {
        try {
          const block = await provider.getBlock(0)

          if (block && block.hash !== this.mainNetGenesisHash) name = 'Custom'
        } catch (error) {
          console.error('unable to read the genesis block', error)
        }
      }
      return { id: id.toString(), name, lastBlock: this.lastBlock, currentFork: this.currentFork }
    }
  }

  async removeProvider (name) {
    if (name && this.customNetWorks[name]) {
      if (this.executionContext === name) await this.setContext('vm-osaka')
      delete this.customNetWorks[name]
      this.event.trigger('removeProvider', [name])
    }
  }

  addProvider (network) {
    if (network && network.name && !this.customNetWorks[network.name]) {
      this.customNetWorks[network.name] = network
    }
  }

  getAllProviders () {
    return this.customNetWorks
  }

  internalWeb3 () {
    return provider
  }

  async setContext (context) {
    await this.executionContextChange({ context })
  }

  discardPreviousConnectionAttempt () {
    this.abortController && this.abortController.abort()
  }

  _withAbort(promise, signal) {
    return new Promise((resolve, reject) => {
      signal.throwIfAborted(); // already aborted before we start
      signal.addEventListener("abort", () => reject(signal.reason), { once: true });
      promise.then(resolve).catch(reject);
    })
  }

  async executionContextChange (value) {
    const context = value.context
    if (this.customNetWorks[context]) {
      this.isConnected = false
      var network = this.customNetWorks[context]
      this.abortController = new AbortController();
      await this._withAbort(network.init(), this.abortController.signal)
      this.abortController = null
      this.currentFork = network.config.fork
      provider = new ethers.BrowserProvider(network.provider, 'any')
      this.executionContext = context
      this.isConnected = await this._updateChainContext()
      this.event.trigger('contextChanged', [context])
    }
  }

  currentblockGasLimit () {
    return this.blockGasLimit
  }

  stopListenOnLastBlock () {
    if (this.listenOnLastBlockId) clearInterval(this.listenOnLastBlockId)
    this.listenOnLastBlockId = null
  }

  async _updateChainContext () {
    if (!this.isVM()) {
      try {
        const block = await provider.getBlock('latest')
        // we can't use the blockGasLimit cause the next blocks could have a lower limit : https://github.com/ethereum/remix/issues/506
        this.blockGasLimit = (block && block.gasLimit) ? Math.floor(toNumber(block.gasLimit) - (5 * toNumber(block.gasLimit) / 1024)) : toNumber(this.blockGasLimitDefault)
        this.lastBlock = block
        try {
          this.currentFork = execution.forkAt((await provider.getNetwork()).chainId, block.number)
        } catch (e) {
          this.currentFork = 'osaka'
          console.log(`unable to detect fork, defaulting to ${this.currentFork}..`)
          console.error(e)
        }
      } catch (e) {
        console.error(e)
        this.blockGasLimit = this.blockGasLimitDefault
        return false
      }
    }
    return true
  }

  listenOnLastBlock () {
    this.listenOnLastBlockId = setInterval(() => {
      this._updateChainContext()
    }, 15000)
  }

  async getStateDetails() {
    const stateDb = await this.web3().remix.getStateDb()
    const blocksData = await this.web3().remix.getBlocksData()
    const state = {
      db: Object.fromEntries(stateDb.db._database),
      blocks: blocksData.blocks,
      latestBlockNumber: blocksData.latestBlockNumber,
      baseBlockNumber: blocksData.baseBlockNumber
    }
    const stringifyed = JSON.stringify(state, (key, value) => {
      if (key === 'db') {
        return value
      } else if (key === 'blocks') {
        return value.map(block => bytesToHex(block))
      } else if (key === '') {
        return value       
      }
      if (typeof value === 'string') {
        return value.startsWith('0x') ? value : '0x' + value
      } else if (typeof value === 'number') {
        return '0x' + value.toString(16)
      } else {
        return bytesToHex(value)
      }      
    }, '\t')

    return stringifyed
  }
}
