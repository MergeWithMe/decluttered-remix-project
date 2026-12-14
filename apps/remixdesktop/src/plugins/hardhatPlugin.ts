import { Profile } from "@remixproject/plugin-utils";
import { ElectronBasePlugin } from "@remixproject/plugin-electron"
import chokidar from 'chokidar'
import { ElectronBasePluginRemixdClient } from "../lib/remixd"
import fs from 'fs'
import * as utils from '../lib/utils'

import { basename, dirname, join } from "path";

const profile: Profile = {
    name: 'hardhat',
    displayName: 'electron hardhat',
    description: 'electron hardhat',
}

export class HardhatPlugin extends ElectronBasePlugin {
    clients: any[]
    constructor() {
        super(profile, clientProfile, HardhatPluginClient)
        this.methods = [...super.methods]
    }

    async closeClient(webContentsId: number): Promise<boolean> {
        const client = this.clients.find((c) => c.webContentsId === webContentsId)
        await super.closeClient(webContentsId)
        if (client && client.watcher) await client.watcher.close()
        return true
    }
}

const clientProfile: Profile = {
    name: 'hardhat',
    displayName: 'electron hardhat',
    description: 'electron hardhat',
    methods: ['sync', 'compile']
}

const isWindows = process.platform === 'win32'

/** The Hardhat that is installed in the project, npx would offer to download one. */
const findHardhat = (folder: string): string | null => {
    const bin = join(folder, 'node_modules', '.bin', isWindows ? 'hardhat.cmd' : 'hardhat')
    if (fs.existsSync(bin)) return bin
    const parent = dirname(folder)
    return parent === folder ? null : findHardhat(parent)
}

class HardhatPluginClient extends ElectronBasePluginRemixdClient {
    watcher: chokidar.FSWatcher
    warnlog: boolean
    buildPath: string
    cachePath: string
    logTimeout: NodeJS.Timeout
    processingTimeout: NodeJS.Timeout

    async onActivation(): Promise<void> {
        this.on('fs' as any, 'workingDirChanged', async (path: string) => {
            this.currentSharedFolder = path
            this.startListening()
        })
        this.currentSharedFolder = await this.call('fs' as any, 'getWorkingDir')
        if(this.currentSharedFolder) this.startListening()
    }

    startListening() {
      this.buildPath = utils.absolutePath('artifacts/contracts', this.currentSharedFolder)
      this.cachePath = utils.absolutePath('cache', this.currentSharedFolder)
      this.on('fileManager', 'currentFileChanged', async (currentFile: string) => {
          this.emitContract(basename(currentFile))
      })
      this.listenOnHardhatCompilation()
    }

    listenOnHardhatCompilation() {
        try {
          if (this.watcher) this.watcher.close()
          this.watcher = chokidar.watch(this.cachePath, { depth: 0, ignorePermissionErrors: true, ignoreInitial: true })
          this.watcher.on('change', async () => {
              const currentFile = await this.call('fileManager', 'getCurrentFile')
              this.emitContract(basename(currentFile))
          })
          this.watcher.on('add', async () => {
              const currentFile = await this.call('fileManager', 'getCurrentFile')
              this.emitContract(basename(currentFile))
          })
        } catch (e) {
          console.log('listenOnHardhatCompilation', e)
        }
      }
    
    async compile() {
      const missing = 'Hardhat is not installed in this project. Remix Local does not download packages, install the project dependencies yourself first.'
      const hardhat = this.currentSharedFolder && findHardhat(this.currentSharedFolder)
      if (!hardhat) throw new Error(missing)
      const failed = 'hardhat compile failed. Missing compiler versions are not downloaded, install them yourself if the output above asks for one.'
      // .cmd files only start in a shell
      await this.runTool(isWindows ? `"${hardhat}"` : hardhat, ['compile'], { missing, failed }, isWindows)
      await this.sync()
    }

    private async emitContract(file: string) {
      const contractFilePath = join(this.buildPath, file)
      if (!fs.existsSync(contractFilePath)) return     
      const stat = await fs.promises.stat(contractFilePath)
      if (!stat.isDirectory()) return
      const files = await fs.promises.readdir(contractFilePath)
      const compilationResult = {
        input: {},
        output: {
          contracts: {},
          sources: {}
        },
        solcVersion: null,
        target: null
      }
      for (const file of files) {
        if (file.endsWith('.dbg.json')) { // "artifacts/contracts/Greeter.sol/Greeter.dbg.json"
          const stdFile = file.replace('.dbg.json', '.json')
          const contentStd = await fs.promises.readFile(join(contractFilePath, stdFile), { encoding: 'utf-8' })
          const contentDbg = await fs.promises.readFile(join(contractFilePath, file), { encoding: 'utf-8' })
          const jsonDbg = JSON.parse(contentDbg)
          const jsonStd = JSON.parse(contentStd)
          compilationResult.target = jsonStd.sourceName

          const path = join(contractFilePath, jsonDbg.buildInfo)
          const content = await fs.promises.readFile(path, { encoding: 'utf-8' })
          await this.feedContractArtifactFile(content, compilationResult)
        }
        if (compilationResult.target) {
          // we are only interested in the contracts that are in the target of the compilation
          compilationResult.output = {
            ...compilationResult.output,
            contracts: { [compilationResult.target]: compilationResult.output.contracts[compilationResult.target] }
          }
          this.emit('compilationFinished', compilationResult.target, { sources: compilationResult.input }, 'soljson', compilationResult.output, compilationResult.solcVersion)
        }
      }
    }    
      
    async sync() {
      console.log('syncing Hardhet with Remix...')
      const currentFile = await this.call('fileManager', 'getCurrentFile')
      this.emitContract(basename(currentFile))
    }

    async feedContractArtifactFile(artifactContent, compilationResultPart) {
      const contentJSON = JSON.parse(artifactContent)
      compilationResultPart.solcVersion = contentJSON.solcVersion
      for (const file in contentJSON.input.sources) {
        const source = contentJSON.input.sources[file]
        const absPath = join(this.currentSharedFolder, file)
        if (fs.existsSync(absPath)) { // if not that is a lib
          const contentOnDisk = await fs.promises.readFile(absPath, { encoding: 'utf-8' })
          if (contentOnDisk === source.content) {
            compilationResultPart.input[file] = source
            compilationResultPart.output['sources'][file] = contentJSON.output.sources[file]
            compilationResultPart.output['contracts'][file] = contentJSON.output.contracts[file]
            if (contentJSON.output.errors && contentJSON.output.errors.length) {
              compilationResultPart.output['errors'] = contentJSON.output.errors.filter(error => error.sourceLocation.file === file)
            }
          }
        }
      }
    }
}
