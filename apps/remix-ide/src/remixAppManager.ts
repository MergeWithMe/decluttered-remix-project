import { Plugin, PluginManager } from '@remixproject/engine'
import { EventEmitter } from 'events'
import { QueryParams } from '@remix-project/remix-lib'
import { IframePlugin } from '@remixproject/engine-web'
import { Registry } from '@remix-project/remix-lib'
import type { AppLifecycle } from '@remix-project/remix-lib'
import { RemixNavigator } from './types'
import { Profile } from '@remixproject/plugin-utils'

function isRemixAppManagerDebugEnabled(): boolean {
  try {
    return localStorage.getItem('remix-app-manager-debug') === 'true'
  } catch {
    return false
  }
}

function logRemixAppManager(...args: any[]): void {
  if (isRemixAppManagerDebugEnabled()) console.log(...args)
}

function errorRemixAppManager(...args: any[]): void {
  if (isRemixAppManagerDebugEnabled()) console.error(...args)
}

// requiredModule removes the plugin from the plugin manager list on UI
let requiredModules = [
  // services + layout views + system views
  'manager',
  'config',
  'compilerArtefacts',
  'compilerMetadata',
  'compilerloader',
  'editor',
  'offsetToLineColumnConverter',
  'network',
  'theme',
  'locale',
  'fileManager',
  'contentImport',
  'blockchain',
  'web3Provider',
  'scriptRunnerBridge',
  'mainPanel',
  'hiddenPanel',
  'sidePanel',
  'menuicons',
  'filePanel',
  'terminal',
  'bottomBar',
  'statusBar',
  'settings',
  'tabs',
  'udapp',
  'dgitApi',
  'solidity',
  'solidity-logic',
  'layout',
  'notification',
  'permissionhandler',
  'storage',
  'link-libraries',
  'deploy-libraries',
  'openzeppelin-proxy',
  'hardhat-provider',
  'ganache-provider',
  'foundry-provider',
  'basic-http-provider',
  'vm-custom-fork',
  'vm-paris',
  'vm-london',
  'vm-berlin',
  'vm-shanghai',
  'compileAndRun',
  'search',
  'recorder',
  'fileDecorator',
  'codeParser',
  'codeFormatter',
  'solidityumlgen',
  'compilationDetails',
  'contractflattener',
  'solidity-script',
  'home',
  'doc-viewer',
  'remix-templates',
  'solhint',
  'dgit',
  'rightSidePanel',
  'pluginStateLogger',
  'environmentExplorer',
  'topbar',
  'templateexplorermodal',
  'indexedDbCache',
  'udappEnv',
  'udappDeploy',
  'udappDeployedContracts',
  'udappTransactions',
  'txRunner',
  'lifecycle',
]

// dependentModules shouldn't be manually activated (e.g hardhat is activated by remixd)
const dependentModules = ['foundry', 'hardhat', 'truffle', 'slither']

// the only iframe plugins: built from apps/ and served from the same origin
const bundledPlugins = ['doc-gen', 'doc-viewer', 'solhint']

const sensitiveCalls = {
  fileManager: ['writeFile', 'copyFile', 'rename', 'copyDir'],
  contentImport: ['resolveAndSave'],
  web3Provider: ['sendAsync']
}

const isVM = (name) => {
  return name.startsWith('vm')
}

export function isNative(name) {

  // nativePlugin allows to bypass the permission request
  const nativePlugins = [
    'debugger',
    'remixd',
    'menuicons',
    'solidity',
    'solidity-logic',
    'solidityStaticAnalysis',
    'solhint',
    'solidityUnitTesting',
    'layout',
    'statusBar',
    'topbar',
    'notification',
    'hardhat-provider',
    'ganache-provider',
    'foundry-provider',
    'basic-http-provider',
    'tabs',
    'rightSidePanel',
    'doc-gen',
    'doc-viewer',
    'compilationDetails',
    'environmentExplorer',
    'templateexplorermodal',
    'udappEnv',
    'udappDeploy',
    'udappDeployedContracts',
    'udappTransactions',
    'txRunner',
    'lifecycle',
  ]
  return nativePlugins.includes(name) || requiredModules.includes(name) || isVM(name)
}

/**
 * Checks if plugin caller 'from' is allowed to activate plugin 'to'
 * The caller can have 'canActivate' as an optional property in the plugin profile.
 * This is an array containing the 'name' property of the plugin it wants to call.
 * canActivate = ['plugin1-to-call','plugin2-to-call',....]
 * or the plugin is allowed by default because it is native
 *
 * @param {any, any}
 * @returns {boolean}
 */
export function canActivate(from, to) {
  return isNative(from.name) || (to && from && from.canActivate && from.canActivate.includes(to.name))
}

class BaseRemixAppManager extends PluginManager {
  canDeactivate(from: Profile): Promise<boolean>;
  canDeactivate(from: Profile, to: Profile): Promise<boolean>;
  canDeactivate(from: Profile, to?: Profile): Promise<boolean> {
    return this.canDeactivatePlugin(from, to)
  }
}

export class RemixAppManager extends BaseRemixAppManager {
  actives = []
  event: EventEmitter
  pluginLoader: PluginLoader
  constructor() {
    super()
    this.event = new EventEmitter()
    this.pluginLoader = new PluginLoader()
    if (Registry.getInstance().get('platform').api.isDesktop()) {
      requiredModules = [...requiredModules, 'fs', 'electronTemplates', 'isogit', 'remix-templates', 'electronconfig', 'xterm', 'ripgrep', 'slither']
    }
  }

  async canActivatePlugin (from, to) {
    return canActivate(from, to)
  }

  async canDeactivatePlugin (from, to) {
    if (this.isRequired(to.name)) return false
    return isNative(from.name)
  }

  async canDeactivate (from: Profile<any>, to?: Profile<any>): Promise<boolean> {
    return this.canDeactivatePlugin(from, to)
  }

  async deactivatePlugin(name) {
    const profile = await this.getProfile(name)
    const [to, from] = [profile, await this.getProfile(this.requestFrom)]
    if (this.canDeactivatePlugin(from, to)) {
      if (profile.methods.includes('deactivate')) {
        try {
          await this.call(name, 'deactivate')
        } catch (e) {
          logRemixAppManager(e)
        }
      }
      await this.toggleActive(name)
    } else {
      logRemixAppManager('cannot deactivate', name)
    }
  }

  async canCall(from, to, method, message) {
    const isSensitiveCall = sensitiveCalls[to] && sensitiveCalls[to].includes(method)
    // Make sure the caller of this methods is the target plugin
    if (to !== this.currentRequest.from) {
      return false
    }
    // skipping native plugins' requests
    if (isNative(from)) {
      return true
    }

    // ask the user for permission
    return await this.call('permissionhandler', 'askPermission', this.profiles[from], this.profiles[to], method, message, isSensitiveCall)
  }

  onPluginActivated(plugin) {
    this.pluginLoader.set(
      plugin,
      this.actives.filter((plugin) => !this.isDependent(plugin))
    )
    this.event.emit('activate', plugin)
    this.emit('activate', plugin)
    // Forward to lifecycle state machine
    try {
      const lifecycle = Registry.getInstance().get('lifecycle')
      if (lifecycle?.api) {
        (lifecycle.api as AppLifecycle).send({ type: 'PLUGIN_ACTIVATED', name: plugin.name })
      }
    } catch (e) {
      // lifecycle not yet registered — safe to ignore during early boot
    }
  }

  getAll() {
    return Object.keys(this.profiles).map((p) => {
      return this.profiles[p]
    })
  }

  getIds() {
    return Object.keys(this.profiles)
  }

  onPluginDeactivated(plugin) {
    this.pluginLoader.set(
      plugin,
      this.actives.filter((plugin) => !this.isDependent(plugin))
    )
    this.event.emit('deactivate', plugin)
    // Forward to lifecycle state machine
    try {
      const lifecycle = Registry.getInstance().get('lifecycle')
      if (lifecycle?.api) {
        (lifecycle.api as AppLifecycle).send({ type: 'PLUGIN_DEACTIVATED', name: plugin.name })
      }
    } catch (e) {
      // lifecycle not yet registered — safe to ignore
    }
  }

  isDependent(name: string): boolean {
    return dependentModules.includes(name)
  }

  isRequired(name: string): boolean {
    // excluding internal use plugins
    return requiredModules.includes(name) || isVM(name)
  }

  async bundledIframePlugins(): Promise<IframePlugin[]> {
    const plugins: IframePlugin[] = []
    for (const plugin of bundledPlugins) {
      try {
        const response = await fetch(`plugins/${plugin}/profile.json`)
        const profile = await response.json()
        profile.url = `plugins/${plugin}/index.html`
        plugins.push(new IframePlugin(profile))
      } catch (e) {
        errorRemixAppManager(`bundled plugin ${plugin} is missing`, e)
      }
    }
    return plugins
  }

  async registerContextMenuItems() {
    await this.call('filePanel', 'registerContextMenuItem', {
      id: 'contractflattener',
      name: 'flattenAContract',
      label: 'Flatten',
      type: [],
      extension: ['.sol'],
      path: [],
      pattern: [],
      sticky: true,
      group: 5,
    })
    await this.call('filePanel', 'registerContextMenuItem', {
      id: 'solidityumlgen',
      name: 'generateCustomAction',
      label: 'Generate UML',
      type: [],
      extension: ['.sol'],
      path: [],
      pattern: [],
      sticky: true,
      group: 7,
    })
    await this.call('filePanel', 'registerContextMenuItem', {
      id: 'doc-gen',
      name: 'generateDocsCustomAction',
      label: 'Generate Docs',
      type: [],
      extension: ['.sol'],
      path: [],
      pattern: [],
      sticky: true,
      group: 7,
    })
    if (Registry.getInstance().get('platform').api.isDesktop()) {
      await this.call('filePanel', 'registerContextMenuItem', {
        id: 'fs',
        name: 'revealInExplorer',
        label: (navigator as RemixNavigator).userAgentData.platform.indexOf('mac') > -1 ? 'Reveal in Finder' : 'Reveal in Explorer',
        type: ['folder', 'file'],
        extension: [],
        path: [],
        pattern: [],
        sticky: true,
        group: 8,
      })
      await this.call('filePanel', 'registerContextMenuItem', {
        id: 'fs',
        name: 'openInVSCode',
        label: 'Open in VSCode',
        type: ['folder', 'file'],
        extension: [],
        path: [],
        pattern: [],
        sticky: true,
        group: 8,
      })
    }
  }
}

/** @class Reference loaders.
 *  A loader is a get,set based object which load a workspace from a defined sources.
 *  (localStorage, queryParams)
 **/
class PluginLoader {
  loaders: any
  current: any
  donotAutoReload: string[]
  get currentLoader() {
    return this.loaders[this.current]
  }

  constructor() {
    const queryParams = new QueryParams()
    // some plugins should not be activated at page load.
    this.donotAutoReload = [
      'remixd',
      'environmentExplorer',
      'compilationDetails',
      'solidityumlgen',
      'doc-viewer',
    ]
    this.loaders = {}
    this.loaders.localStorage = {
      set: (plugin, actives) => {
        const saved = actives.filter((name) => !this.donotAutoReload.includes(name))
        localStorage.setItem('workspace', JSON.stringify(saved))
      },
      get: () => {
        return JSON.parse(localStorage.getItem('workspace'))
      },
    }

    this.loaders.queryParams = {
      set: () => {
        /* Do nothing. */
      },
      get: () => {
        const getContents = queryParams.get()
        if (!(getContents as any).activate) return []
        return (getContents as any).activate.split(',')
      },
    }

    this.current = (queryParams.get() as any).activate ? 'queryParams' : 'localStorage'
  }

  set(plugin, actives) {
    this.currentLoader.set(plugin, actives)
  }

  get() {
    return this.currentLoader.get()
  }
}
