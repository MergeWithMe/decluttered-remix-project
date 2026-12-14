'use strict'
import { RemixdClient as sharedFolder } from './services/remixdClient'
import { HardhatClient } from './services/hardhatClient'
import { TruffleClient } from './services/truffleClient'
import { SlitherClient } from './services/slitherClient'
import Websocket from './websocket'
import * as utils from './utils'

module.exports = {
  Websocket,
  utils,
  services: {
    sharedFolder,
    HardhatClient,
    TruffleClient,
    SlitherClient
  }
}
