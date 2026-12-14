import * as WS from 'ws'
import * as http from 'http'
import { WebsocketOpt, ServiceClient } from './types' // eslint-disable-line
import { isLoopbackOrigin } from './utils'
import { createClient } from '@remixproject/plugin-ws'
export default class WebSocket {
  server: http.Server
  wsServer: WS.Server
  port: number
  opt: WebsocketOpt
  getclient: () => ServiceClient

  constructor (port: number, opt: WebsocketOpt, getclient: () => ServiceClient) {
    this.port = port
    this.opt = opt
    this.getclient = getclient
  } //eslint-disable-line

  start (callback?: (ws: WS, client: ServiceClient, error?: Error) => void): void {
    this.server = http.createServer((request, response) => {
      console.log((new Date()) + ' Received request for ' + request.url)
      response.writeHead(404)
      response.end()
    })
    const loopback = '127.0.0.1'
    const listeners = {
      65520: 'remixd',
      65522: 'hardhat',
      65523: 'slither',
      65524: 'truffle',
      65525: 'foundry'
    }

    this.server.on('error', (error: Error) => {
      if (callback)callback(null, null, error)
    })

    this.server.listen(this.port, loopback, () => {
      console.log('\x1b[32m%s\x1b[0m', `[INFO] ${new Date()} ${listeners[this.port]} is listening on ${loopback}:${this.port}`)
    })

    this.wsServer = new WS.Server({
      server: this.server,
      verifyClient: (info, done) => {
        if (!originIsAllowed(info.origin, this)) {
          done(false)
          console.log(`${new Date()} connection from origin  ${info.origin}`)
          return
        }
        done(true)
      }
    })
    this.wsServer.on('connection', (ws, socket) => {
      const client = this.getclient()

      createClient(ws, client as any)
      if (callback) callback(ws as any, client)
    })
  }

  close (): void {
    if (this.wsServer) {
      this.wsServer.close(() => {
        this.server.close()
      })
    }
  }
}

function originIsAllowed (origin: string, self: WebSocket): boolean {
  if (!origin || !isLoopbackOrigin(origin)) return false
  // the first IDE that connects is the only one
  if (!self.opt.remixIdeUrl) self.opt.remixIdeUrl = origin
  return origin === new URL(self.opt.remixIdeUrl).origin
}
