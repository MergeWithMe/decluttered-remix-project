'use strict'
import { toNumber, ethers } from 'ethers'
import { assertLocalUrl } from '@remix-project/remix-lib'

export function loadWeb3 (url = 'http://localhost:8545') {
  const provider = new ethers.JsonRpcProvider(assertLocalUrl(url))
  extendProvider(provider)
  return provider
}

export function extendProvider (provider) { // Provider should be ethers.js provider

  if (!provider.debug) provider.debug = {}

  provider.debug.preimage = (key, cb) => {
    provider.send('debug_preimage', [key])
      .then(result => cb(null, result))
      .catch(error => cb(error))
  }

  provider.debug.traceTransaction = (txHash, options, cb) => {
    provider.send('debug_traceTransaction', [txHash, options])
      .then(result => cb(null, result))
      .catch(error => cb(error))
  }

  provider.debug.storageRangeAt = (txBlockHash, txIndex, address, start, maxSize, cb) => {
    provider.send('debug_storageRangeAt', [txBlockHash, toNumber(txIndex), address, start, maxSize])
      .then(result => cb(null, result))
      .catch(error => cb(error))
  }
}
