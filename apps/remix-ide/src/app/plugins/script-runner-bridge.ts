import { Plugin } from '@remixproject/engine'
import * as packageJson from '../../../../../package.json'

const profile = {
  name: 'scriptRunnerBridge',
  displayName: 'Script runner',
  methods: ['execute', 'getConfigurations', 'selectScriptRunner', 'getActiveRunnerLibs'],
  events: ['log', 'info', 'warn', 'error', 'runnerChanged'],
  icon: 'assets/img/solid-gear-circle-play.svg',
  description: 'Run JavaScript and TypeScript files of the workspace.',
  kind: '',
  version: packageJson.version,
  maintainedBy: 'Remix'
}

const configFileName = 'remix.config.json'

// more scripts can still be waiting for transactions or timers, the oldest ones are stopped
const MAX_RUNNING_SCRIPTS = 5

type RunnerLib = { name: string, types: string }
type RunnerConfiguration = { name: string, title: string, dependencies: RunnerLib[] }

// see apps/script-runner/src/main.ts for the packages, and apps/remix-ide/webpack/bundled-packages.js for the types
const sharedLibs = ['bn.js', 'chai', 'viem', 'web3'].map((name) => ({ name, types: name }))
const configurations: RunnerConfiguration[] = [
  { name: 'default', title: 'ethers 5', dependencies: [{ name: 'ethers', types: 'ethers-v5' }, ...sharedLibs]},
  { name: 'ethers6', title: 'ethers 6', dependencies: [{ name: 'ethers', types: 'ethers' }, ...sharedLibs]}
]

/**
 * Runs each script in its own sandboxed iframe (apps/script-runner). The iframe has no access to the IDE except
 * for the message port it gets, which forwards `remix.call` and `remix.on`.
 */
export class ScriptRunnerBridgePlugin extends Plugin {
  activeConfig = configurations[0]
  private frames: HTMLIFrameElement[] = []

  constructor () {
    super(profile)
  }

  async onActivation () {
    const readConfig = () => this.readConfig()
    const onFile = (file: string) => file === configFileName && this.readConfig()
    this.on('filePanel', 'setWorkspace', readConfig)
    this.on('fileManager', 'fileAdded', onFile)
    this.on('fileManager', 'fileSaved', onFile)
    await this.readConfig()
  }

  getConfigurations () {
    return configurations
  }

  getActiveRunnerLibs () {
    return this.activeConfig.dependencies
  }

  async selectScriptRunner ({ name }: { name: string }) {
    const config = configurations.find((config) => config.name === name)
    if (!config) throw new Error(`Unknown script runner ${name}`)
    if (config === this.activeConfig) return
    this.activeConfig = config
    const workspaceConfig = await this.readWorkspaceConfig()
    await this.call('fileManager', 'writeFile', configFileName, JSON.stringify({ ...workspaceConfig, 'script-runner': { defaultConfig: name } }, null, 2))
    this.emit('runnerChanged', config)
  }

  async execute (script: string, filePath?: string) {
    if (filePath) this.call('terminal', 'log', { value: `Running ${filePath} with ${this.activeConfig.title}`, type: 'log' })
    this.emit('statusChanged', { key: 'loading', type: 'info', title: 'running...' })
    try {
      const frame = await this.createFrame()
      await this.run(frame, script, filePath)
    } finally {
      this.emit('statusChanged', { key: 'none' })
    }
  }

  private async createFrame (): Promise<HTMLIFrameElement> {
    while (this.frames.length >= MAX_RUNNING_SCRIPTS) this.frames.shift().remove()
    const frame = document.createElement('iframe')
    frame.style.display = 'none'
    frame.setAttribute('sandbox', 'allow-scripts')
    frame.src = 'plugins/script-runner/index.html'
    const loaded = new Promise((resolve) => frame.addEventListener('load', resolve, { once: true }))
    document.body.appendChild(frame)
    this.frames.push(frame)
    await loaded
    return frame
  }

  private run (frame: HTMLIFrameElement, script: string, filePath?: string): Promise<void> {
    const { port1: port, port2 } = new MessageChannel()
    return new Promise((resolve) => {
      port.onmessage = async ({ data }) => {
        if (data.type === 'done') return resolve()
        if (data.type === 'log') return this.emit(data.level, { data: data.args })
        if (data.type === 'on') return this.on(data.plugin, data.event, (...args: unknown[]) => port.postMessage({ type: 'event', plugin: data.plugin, event: data.event, args }))
        try {
          const result = await this.call(data.plugin, data.method, ...data.args)
          port.postMessage({ type: 'result', id: data.id, result })
        } catch (e) {
          port.postMessage({ type: 'result', id: data.id, error: e?.message || String(e) })
        }
      }
      // the frame has an opaque origin, so there is no origin to name here
      frame.contentWindow.postMessage({ script, filePath, runner: this.activeConfig.name }, '*', [port2])
    })
  }

  private async readConfig () {
    const { 'script-runner': settings } = await this.readWorkspaceConfig()
    this.activeConfig = configurations.find((config) => config.name === settings?.defaultConfig) || configurations[0]
  }

  private async readWorkspaceConfig () {
    try {
      return JSON.parse(await this.call('fileManager', 'readFile', configFileName))
    } catch (e) {
      return {}
    }
  }
}
