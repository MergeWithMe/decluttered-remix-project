import './storage' // has to stay first
import assert from 'assert'
import BN from 'bn.js'
import * as chai from 'chai'
import * as ethers5 from 'ethers-v5'
import * as ethers6 from 'ethers'
import * as viem from 'viem'
import * as viemAccounts from 'viem/accounts'
import * as viemChains from 'viem/chains'
import * as web3 from 'web3'
import { createHardhat } from './hardhat'
import { Host, toPlain } from './host'
import { Loader } from './loader'
import { setupMocha } from './mocha'
import { createProvider } from './provider'

type Job = { script: string, filePath?: string, runner: 'default' | 'ethers6' }

const run = async (port: MessagePort, { script, filePath, runner }: Job) => {
  const host = new Host(port)
  const ethersPackage = runner === 'ethers6' ? ethers6 : ethers5
  const web3Provider = createProvider(host)
  const hardhat = createHardhat(host, ethersPackage.ethers, web3Provider)

  for (const level of ['log', 'info', 'warn', 'error'] as const) console[level] = (...args: unknown[]) => host.log(level, args)
  window.addEventListener('error', (event) => host.log('error', [event.error || event.message]))
  window.addEventListener('unhandledrejection', (event) => host.log('error', [event.reason]))

  Object.assign(window, {
    remix: host,
    web3Provider,
    provider: web3Provider,
    ethereum: web3Provider,
    ethers: ethersPackage.ethers,
    web3: new web3.Web3(web3Provider as any),
    hre: hardhat,
    chai,
    expect: chai.expect
  })

  const loader = new Loader(host, {
    assert,
    'bn.js': BN,
    chai,
    ethers: ethersPackage,
    hardhat,
    viem,
    'viem/accounts': viemAccounts,
    'viem/chains': viemChains,
    web3
  })

  try {
    if (filePath) {
      const runTests = setupMocha(host)
      await loader.run(script, filePath)
      await runTests()
    } else {
      const result = await loader.evaluate(script)
      if (result !== undefined) host.log('log', [result])
    }
  } catch (e) {
    host.log('error', [toPlain(e)])
  }
  host.done()
}

// some packages post messages to their own window, the job is the one from the IDE
const onMessage = (event: MessageEvent) => {
  if (event.source !== window.parent || !event.ports.length) return
  window.removeEventListener('message', onMessage)
  run(event.ports[0], event.data)
}
window.addEventListener('message', onMessage)
