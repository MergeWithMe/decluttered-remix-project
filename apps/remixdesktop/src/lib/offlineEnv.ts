import path from 'path'
import { DEAD_PROXY } from './networkPolicy'
import { systemEnv } from './systemEnv'

// a Node outside of Electron cannot read files inside of app.asar, the package has a copy next to it (electron-builder.json)
const guardFile = path.join(__dirname.includes('app.asar') ? process.resourcesPath : path.join(__dirname, 'lib'), 'nodeNetworkGuard.js')

/**
 * Environment for the local tools the IDE starts (git, forge, hardhat, slither, solc-select).
 * They bring their own network code, which the Chromium rules do not reach. This makes their
 * attempts to download a compiler, a package or a submodule fail instead of going out.
 */
export const offlineEnv = (env: NodeJS.ProcessEnv = process.env, guard = guardFile): NodeJS.ProcessEnv => {
  const result = systemEnv(env)
  for (const name of ['HTTP_PROXY', 'HTTPS_PROXY', 'ALL_PROXY']) {
    result[name] = DEAD_PROXY
    result[name.toLowerCase()] = DEAD_PROXY
  }
  result.NO_PROXY = result.no_proxy = 'localhost,127.0.0.1,::1'
  // git clone, fetch and submodules, which `forge build` also uses to install missing libraries
  result.GIT_ALLOW_PROTOCOL = 'file'
  result.npm_config_offline = 'true'
  result.NODE_OPTIONS = [env.NODE_OPTIONS, `--require ${JSON.stringify(guard)}`].filter(Boolean).join(' ')
  return result
}
