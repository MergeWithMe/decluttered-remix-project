import net from 'net'
import { isLocalHost, LOCAL_ONLY_MESSAGE } from '../../../../libs/remix-lib/src/network-policy'

/**
 * Limits the TCP sockets of a Node process to local addresses, http(s) and websockets included.
 * The Chromium rules in networkLock.ts do not cover Node, so this file is loaded twice: first thing
 * in the main process, and through NODE_OPTIONS in tools written for Node, see offlineEnv.ts.
 */

type ConnectOptions = { path?: string, port?: any, host?: string }

const isAllowed = ({ path, host = 'localhost' }: ConnectOptions): boolean =>
  !!path || isLocalHost(net.isIPv6(host) ? `[${host}]` : host)

/** Lets the connection fail like an unknown hostname does, the error then arrives where callers expect it. */
const refuse = (options: ConnectOptions) => ({
  ...options,
  host: 'blocked.invalid',
  lookup: (_hostname: string, _options: any, callback: (error: Error) => void) => {
    process.nextTick(callback, new Error(`Blocked connection to ${options.host}. ${LOCAL_ONLY_MESSAGE}`))
  }
})

const connect = net.Socket.prototype.connect as (...args: any[]) => net.Socket

net.Socket.prototype.connect = function (this: net.Socket, ...args: any[]) {
  const [target, host] = args
  // net.connect() passes an array with the options and the callback
  if (Array.isArray(target)) {
    if (!isAllowed(target[0])) target[0] = refuse(target[0])
    return connect.apply(this, args)
  }
  let options: ConnectOptions = target
  if (typeof target !== 'object') {
    options = isNaN(Number(target)) ? { path: target } : { port: target, host: typeof host === 'string' ? host : undefined }
  }
  if (isAllowed(options)) return connect.apply(this, args)
  return connect.call(this, refuse(options), args.find((arg) => typeof arg === 'function'))
}
