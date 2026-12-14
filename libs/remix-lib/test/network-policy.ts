'use strict'
import tape from 'tape'
import { assertLocalUrl, isLocalUrl } from '../src/network-policy'

const allowed = [
  'http://localhost:8545',
  'http://127.0.0.1:8545',
  'ws://127.8.9.1:8546',
  'http://[::1]:8545',
  'http://[fd12:3456::1]:8545',
  'https://10.0.0.5',
  'http://172.16.0.1:8545',
  'http://172.31.255.255:8545',
  'http://192.168.1.20:8545/rpc',
  // other spellings of 127.0.0.1
  'http://2130706433:8545',
  'http://0x7f.1:8545'
]

const blocked = [
  '',
  'localhost:8545',
  'http://mainnet.infura.io/v3/key',
  'https://1.1.1.1',
  'http://172.15.0.1:8545',
  'http://172.32.0.1:8545',
  'http://192.169.0.1',
  'http://169.254.169.254',
  'http://0.0.0.0:8545',
  'http://100.64.0.1',
  'http://[2001:db8::1]:8545',
  'http://[::ffff:8.8.8.8]:8545',
  // names that only look local
  'http://localhost.example.com:8545',
  'http://127.0.0.1.nip.io:8545',
  'http://10.example.com',
  'http://node.local:8545',
  'http://localhost@example.com',
  'file:///etc/passwd',
  'ftp://127.0.0.1'
]

tape('network policy', (t) => {
  for (const url of allowed) t.ok(isLocalUrl(url), `allows ${url}`)
  for (const url of blocked) t.notOk(isLocalUrl(url), `blocks ${url || 'an empty url'}`)
  t.equal(assertLocalUrl('http://127.0.0.1:8545'), 'http://127.0.0.1:8545', 'returns the url unchanged')
  t.throws(() => assertLocalUrl('https://eth.llamarpc.com'), /Only local nodes are allowed/, 'throws for a remote url')
  t.end()
})
