import type { Host } from './host'

type Payload = { method: string, params?: unknown[], id?: number, jsonrpc?: string }
type Callback = (error: unknown, response?: unknown) => void

/** EIP-1193 and legacy provider on top of the environment selected in the IDE */
export const createProvider = (host: Host) => {
  let lastId = 0

  const send = async ({ method, params = [], id }: Payload) => {
    try {
      return await host.call('web3Provider', 'sendAsync', { jsonrpc: '2.0', id: id ?? ++lastId, method, params })
    } catch (e) {
      throw e instanceof Error ? e : new Error(typeof e === 'string' ? e : JSON.stringify(e))
    }
  }

  const sendAsync = (payload: Payload, callback: Callback) => {
    send(payload).then((response) => callback(null, response), callback)
  }

  return {
    request: async (payload: Payload) => (await send(payload)).result,
    sendAsync,
    send: (payload: Payload | string, callback?: Callback | unknown[]) => {
      if (typeof payload === 'string') return send({ method: payload, params: callback as unknown[] }).then(({ result }) => result)
      return typeof callback === 'function' ? sendAsync(payload, callback) : send(payload)
    },
    on: () => undefined,
    removeListener: () => undefined
  }
}

export type Provider = ReturnType<typeof createProvider>
