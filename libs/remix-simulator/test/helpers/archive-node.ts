import { createServer, Server } from 'http'

export const CONTRACT = '0x00000000000000000000000000000000000000c0'
// without calldata it returns slot 0, otherwise it stores the calldata in slot 0
export const CODE = '0x36600f57600054600052602060' + '00f35b60003560005500'
export const BALANCE = '0x2a'
export const NONCE = '0x9'
export const LATEST_BLOCK = 100
const OLDEST_BLOCK = 5

export const word = (value: number) => '0x' + value.toString(16).padStart(64, '0')

type Request = { method: string, params: any[] }

/** Answers like an archive node of a chain with one contract; its slot 0 holds the block number */
export const createArchiveNode = (requests: Request[] = []): Server => createServer((request, response) => {
  let body = ''
  request.on('data', (chunk) => { body += chunk })
  request.on('end', () => {
    const answer = ({ id, method, params }) => {
      requests.push({ method, params })
      const address = params?.[0]
      const block = Number(params?.[method === 'eth_getStorageAt' ? 2 : 1])
      if (block < OLDEST_BLOCK) return { id, jsonrpc: '2.0', error: { code: -32000, message: 'missing trie node' } }
      const results = {
        web3_clientVersion: () => 'fake-archive-node',
        net_version: () => '31337',
        eth_accounts: () => [],
        eth_chainId: () => '0x7a69',
        eth_blockNumber: () => '0x' + LATEST_BLOCK.toString(16),
        eth_getBalance: () => address === CONTRACT ? BALANCE : '0x0',
        eth_getTransactionCount: () => address === CONTRACT ? NONCE : '0x0',
        eth_getCode: () => address === CONTRACT ? CODE : '0x',
        eth_getStorageAt: () => address === CONTRACT && Number(params[1]) === 0 ? word(block) : word(0)
      }
      if (!results[method]) return { id, jsonrpc: '2.0', error: { code: -32601, message: `${method} is not supported` } }
      return { id, jsonrpc: '2.0', result: results[method]() }
    }
    response.setHeader('access-control-allow-origin', '*')
    response.setHeader('access-control-allow-headers', 'content-type')
    if (request.method === 'OPTIONS') return response.end()
    const payload = JSON.parse(body)
    response.setHeader('content-type', 'application/json')
    response.end(JSON.stringify(Array.isArray(payload) ? payload.map(answer) : answer(payload)))
  })
})
