import { Profile } from "@remixproject/plugin-utils";
import { ElectronBasePlugin } from "@remixproject/plugin-electron"

import { ElectronBasePluginRemixdClient } from "../lib/remixd"
import * as utils from '../lib/utils'
import { offlineEnv } from '../lib/offlineEnv'
import { existsSync, readdirSync, readFileSync, unlinkSync } from 'fs'
import { execFile, spawn } from 'child_process'
import { promisify } from 'util'

const execFileAsync = promisify(execFile)

export interface OutputStandard {
  description: string
  title: string
  confidence: string
  severity: string
  sourceMap: any
  category?: string
  reference?: string
  example?: any
  [key: string]: any
}

const profile: Profile = {
  name: 'slither',
  displayName: 'electron slither',
  description: 'electron slither',
}

export class SlitherPlugin extends ElectronBasePlugin {
  clients: any[]
  constructor() {
    super(profile, clientProfile, SlitherPluginClient)
    this.methods = [...super.methods]
  }
}

const clientProfile: Profile = {
  name: 'slither',
  displayName: 'electron slither',
  description: 'electron slither',
  methods: ['analyse']
}

class SlitherPluginClient extends ElectronBasePluginRemixdClient {

  mapNpmDepsDir(list) {
    const remixNpmDepsPath = utils.absolutePath('.deps/npm', this.currentSharedFolder)
    const localNpmDepsPath = utils.absolutePath('node_modules', this.currentSharedFolder)
    const npmDepsExists = existsSync(remixNpmDepsPath)
    const nodeModulesExists = existsSync(localNpmDepsPath)
    let isLocalDep = false
    let isRemixDep = false
    let allowPathString = ''
    let remapString = ''

    for (const e of list) {
      const importPath = e.replace(/import ['"]/g, '').trim()
      const packageName = importPath.split('/')[0]
      if (nodeModulesExists && readdirSync(localNpmDepsPath).includes(packageName)) {
        isLocalDep = true
        remapString += `${packageName}=./node_modules/${packageName} `
      } else if (npmDepsExists && readdirSync(remixNpmDepsPath).includes(packageName)) {
        isRemixDep = true
        remapString += `${packageName}=./.deps/npm/${packageName} `
      }
    }
    if (isLocalDep) allowPathString += './node_modules,'
    if (isRemixDep) allowPathString += './.deps/npm,'

    return { remapString, allowPathString }
  }

  transform(detectors: Record<string, any>[]): OutputStandard[] {
    const standardReport: OutputStandard[] = []
    for (const e of detectors) {
      const obj = {} as OutputStandard
      obj.description = e.description
      obj.title = e.check
      obj.confidence = e.confidence
      obj.severity = e.impact
      obj.sourceMap = e.elements.map((element) => {
        delete element.source_mapping.filename_used
        delete element.source_mapping.filename_absolute
        return element
      })
      standardReport.push(obj)
    }
    return standardReport
  }

  private async run(command: string, args: string[]): Promise<string> {
    const { stdout } = await execFileAsync(command, args, { cwd: this.currentSharedFolder, env: offlineEnv() })
    return stdout
  }

  /** Slither compiles with the installed `solc`, which has to be the version selected in the compiler tab. */
  private async selectSolc(currentVersion: string): Promise<void> {
    // Get compiler version with commit id e.g: 0.8.2+commit.661d110
    const versionString: string = currentVersion.substring(0, currentVersion.indexOf('+commit') + 16)
    this.log(`[Slither Analysis]: Compiler version is ${versionString}`)
    // Get compiler version without commit id e.g: 0.8.2
    const version: string = versionString.substring(0, versionString.indexOf('+commit'))

    const installed = await this.run('solc', ['--version']).catch(() => '')
    if (installed.includes(versionString)) {
      this.log('[Slither Analysis]: Compiler version is same as installed solc version')
      return
    }
    this.log('[Slither Analysis]: Compiler version is different from installed solc version')
    // one version per line, the active one is followed by a remark
    const selectable = await this.run('solc-select', ['versions']).catch(() => '')
    if (!selectable.split('\n').some((line) => line.trim().split(' ')[0] === version)) {
      throw new Error(`Slither needs a native solc ${version}, which is not installed. Remix Local does not download compilers. Install it yourself (for example with "solc-select install ${version}") or select an installed version in the Solidity compiler.`)
    }
    this.log(`[Slither Analysis]: Setting ${version} as current solc version using solc-select`)
    await this.run('solc-select', ['use', version])
  }

  async analyse(filePath: string, compilerConfig: Record<string, any>) {
    try {
      return await this.runSlither(filePath, compilerConfig)
    } catch (err) {
      this.error(`[Slither Analysis]: ${err.message}`)
      throw err
    }
  }

  private async runSlither(filePath: string, compilerConfig: Record<string, any>) {
    const { currentVersion, optimize, evmVersion } = compilerConfig
    if (currentVersion && currentVersion.includes('+commit')) await this.selectSolc(currentVersion)

    // Allow paths and set solc remapping for import URLs
    const fileContent = readFileSync(utils.absolutePath(filePath, this.currentSharedFolder), 'utf8')
    const importsArr = fileContent.match(/import ['"][^.|..](.+?)['"];/g)
    const remaps = importsArr?.length ? this.mapNpmDepsDir(importsArr).remapString.trim() : ''
    const solcArgs = [optimize ? '--optimize' : '', evmVersion ? `--evm-version ${evmVersion}` : ''].filter(Boolean).join(' ')

    const outputFile = 'remix-slither-report.json'
    const outputFilePath = utils.absolutePath(outputFile, this.currentSharedFolder)
    try {
      // We don't keep the previous analysis
      if (existsSync(outputFilePath)) unlinkSync(outputFilePath)
    } catch (e) {
      this.error('unable to remove the output file')
      this.error(e.message)
    }

    this.log('[Slither Analysis]: Running Slither...')
    const args = [filePath]
    // the value starts with a dash, as a separate argument it would be taken for an option
    if (solcArgs) args.push(`--solc-args=${solcArgs}`)
    if (remaps) args.push(`--solc-remaps=${remaps}`)
    args.push('--json', outputFile)
    await new Promise<void>((resolve, reject) => {
      // `stdio: 'ignore'` as the analysis of a contract with NPM imports, which is exported in 'stderr',
      // gets too big and hangs the process. We process analysis from the report file only
      const child = spawn('slither', args, { cwd: this.currentSharedFolder, env: offlineEnv(), stdio: 'ignore' })
      child.on('error', (err: NodeJS.ErrnoException) => {
        reject(err.code === 'ENOENT' ? new Error('Slither is not installed: the command "slither" was not found. Remix Local does not install it.') : err)
      })
      child.on('close', () => resolve())
    })

    if (!existsSync(outputFilePath)) {
      throw new Error('Error in generating Slither Analysis Report. Make sure Slither is properly installed.')
    }
    const report = JSON.parse(readFileSync(outputFilePath, 'utf8'))
    if (!report.success) throw new Error(`Error in running Slither Analysis. ${report.error}`)
    const detectors = report.results?.detectors
    if (!detectors?.length) return { status: true, count: 0 }
    return { status: true, count: detectors.length, data: this.transform(detectors) }
  }
}
