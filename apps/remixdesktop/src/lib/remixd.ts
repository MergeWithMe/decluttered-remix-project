import { ElectronBasePluginClient } from '@remixproject/plugin-electron'
import { Profile } from '@remixproject/plugin-utils'
import { spawn } from 'child_process'
import { offlineEnv } from './offlineEnv'

export class ElectronBasePluginRemixdClient extends ElectronBasePluginClient {
  log: (...message: any) => void
  error: (...message: any) => void

  currentSharedFolder: string = ''
  constructor(webContentsId: number, profile: Profile) {
    super(webContentsId, profile)
    this.log = (...message: any) => {
      for (const m of message) {
        this.call('terminal', 'log', {
          type: 'log',
          value: m
        })
      }
    }
    this.error = (...message: any) => {
      for (const m of message) {
        this.call('terminal', 'log', {
          type: 'error',
          value: m
        })
      }
    }

    this.onload(async () => {
      this.on('fs' as any, 'workingDirChanged', async (path: string) => {
        console.log('workingDirChanged base remixd', path)
        this.currentSharedFolder = path
      })
      this.currentSharedFolder = await this.call('fs' as any, 'getWorkingDir')
    })
  }

  /**
   * Runs an installed tool in the opened folder and logs its output to the terminal.
   * Rejects with `missing` if the tool does not exist and with `failed` if it reports an error.
   */
  runTool(command: string, args: string[], messages: { missing: string, failed: string }, shell = false): Promise<void> {
    return new Promise((resolve, reject) => {
      if (!this.currentSharedFolder) {
        reject(new Error('No folder is opened. Please open a folder first.'))
        return
      }
      this.log(`running ${command} ${args.join(' ')}`)
      const child = spawn(command, args, { cwd: this.currentSharedFolder, env: offlineEnv(), shell })
      child.stdout.on('data', (data) => {
        const output = data.toString()
        if (output.includes('Error')) this.error(output)
        else this.log(output)
      })
      child.stderr.on('data', (data) => this.error(data.toString()))
      child.on('error', (err: NodeJS.ErrnoException) => reject(err.code === 'ENOENT' ? new Error(messages.missing) : err))
      child.on('close', (code) => code === 0 ? resolve() : reject(new Error(messages.failed)))
    })
  }
}
