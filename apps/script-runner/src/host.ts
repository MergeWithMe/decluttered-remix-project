/** Messages sent to the IDE, see apps/remix-ide/src/app/plugins/script-runner-bridge.tsx */
type Listener = (...args: unknown[]) => void
type LogLevel = 'log' | 'info' | 'warn' | 'error'

/** Make a value safe to post: class instances, bigints and functions cannot be cloned */
export const toPlain = (value: unknown): unknown => {
  if (value instanceof Error) return value.stack && value.stack.includes(value.message) ? value.stack : `${value.name}: ${value.message}`
  if (typeof value === 'function' || typeof value === 'symbol' || typeof value === 'bigint') return value.toString()
  if (value === null || typeof value !== 'object') return value
  try {
    return JSON.parse(JSON.stringify(value, (_, item) => typeof item === 'bigint' || typeof item === 'function' ? item.toString() : item))
  } catch (e) {
    return String(value)
  }
}

export class Host {
  private pending = new Map<number, { resolve: (value: unknown) => void, reject: (error: unknown) => void }>()
  private listeners = new Map<string, Listener[]>()
  private lastId = 0

  constructor (private port: MessagePort) {
    port.onmessage = ({ data }) => {
      if (data.type === 'event') return (this.listeners.get(`${data.plugin}:${data.event}`) || []).forEach((listener) => listener(...data.args))
      const request = this.pending.get(data.id)
      this.pending.delete(data.id)
      if (request && 'error' in data) request.reject(data.error)
      else if (request) request.resolve(data.result)
    }
  }

  call (plugin: string, method: string, ...args: unknown[]): Promise<any> {
    const id = ++this.lastId
    return new Promise((resolve, reject) => {
      this.pending.set(id, { resolve, reject })
      this.post({ type: 'call', id, plugin, method, args })
    })
  }

  on (plugin: string, event: string, listener: Listener) {
    const key = `${plugin}:${event}`
    if (!this.listeners.has(key)) this.port.postMessage({ type: 'on', plugin, event })
    this.listeners.set(key, [...(this.listeners.get(key) || []), listener])
  }

  off (plugin: string, event: string) {
    this.listeners.set(`${plugin}:${event}`, [])
  }

  log (level: LogLevel, args: unknown[]) {
    this.port.postMessage({ type: 'log', level, args: args.map(toPlain) })
  }

  done () {
    this.port.postMessage({ type: 'done' })
  }

  private post (message: { args: unknown[] } & Record<string, unknown>) {
    try {
      this.port.postMessage(message)
    } catch (e) {
      this.port.postMessage({ ...message, args: message.args.map(toPlain) })
    }
  }
}
