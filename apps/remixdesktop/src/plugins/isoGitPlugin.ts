import { Profile } from '@remixproject/plugin-utils'
import { ElectronBasePlugin, ElectronBasePluginClient } from '@remixproject/plugin-electron'
import fs from 'fs/promises'
import git from 'isomorphic-git'
import { gitProxy } from '../tools/git'
import { isoGit } from '@remix-git'
import { branchInputType, checkoutInputType, commitChange, commitInputType, currentBranchInput, initInputType, logInputType, resolveRefInput, statusInput } from '@remix-api'

const profile: Profile = {
  name: 'isogit',
  displayName: 'isogit',
  description: 'isogit plugin',
}

export class IsoGitPlugin extends ElectronBasePlugin {
  clients: IsoGitPluginClient[] = []
  constructor() {
    super(profile, clientProfile, IsoGitPluginClient)
  }
}

const clientProfile: Profile = {
  name: 'isogit',
  displayName: 'isogit',
  description: 'isogit plugin',
  methods: ['init', 'version', 'status', 'log', 'commit', 'add', 'rm', 'readblob', 'resolveref', 'branches', 'branch', 'checkout', 'currentbranch', 'getCommitChanges'],
}

class IsoGitPluginClient extends ElectronBasePluginClient {
  workingDir: string = ''
  gitIsInstalled: boolean = false
  constructor(webContentsId: number, profile: Profile) {
    super(webContentsId, profile)
    this.onload(async () => {
      this.on('fs' as any, 'workingDirChanged', async (path: string) => {
        this.workingDir = path
        this.gitIsInstalled = !!(await gitProxy.version())
      })
      this.workingDir = await this.call('fs' as any, 'getWorkingDir')
      this.gitIsInstalled = !!(await gitProxy.version())
    })
  }

  async version() {
    return this.gitIsInstalled ? gitProxy.version() : 'built-in'
  }

  async getGitConfig() {
    return {
      fs,
      dir: this.workingDir,
    }
  }

  async status(cmd: statusInput) {

    if (!this.workingDir || this.workingDir === '') {
      throw new Error('No working directory')
    }

    if (this.workingDir === '') {
      return []
    }

    if (this.gitIsInstalled) {
      const status = await gitProxy.status(this.workingDir)
      return status
    }

    const status = await git.statusMatrix({
      ...(await this.getGitConfig()),
      ...cmd,
    })

    return status
  }

  async log(cmd: logInputType) {
    if (this.workingDir === '') {
      return []
    }

    try {
      const log = await git.log({
        ...(await this.getGitConfig()),
        ...cmd,
        depth: cmd.depth || 10,
      })

      return log
    }
    catch (e) {
      return []
    }
  }

  async add(cmd: any) {
    if (!this.workingDir || this.workingDir === '') {
      throw new Error('No working directory')
    }

    const add = await git.add({
      ...(await this.getGitConfig()),
      ...cmd,
    })

    return add
  }

  async rm(cmd: any) {
    if (!this.workingDir || this.workingDir === '') {
      throw new Error('No working directory')
    }

    const rm = await git.remove({
      ...(await this.getGitConfig()),
      ...cmd,
    })

    return rm
  }

  async commit(cmd: commitInputType) {
    if (!this.workingDir || this.workingDir === '') {
      throw new Error('No working directory')
    }

    if (this.gitIsInstalled) {
      try {
        const result = await gitProxy.commit(this.workingDir, cmd)
        
        // Send commit output to terminal
        if (result.stdout) {
          this.call('terminal' as any, 'log', { type: 'info', value: result.stdout })
        }
        
        if (result.stderr) {
          this.call('terminal' as any, 'log', { type: 'warn', value: result.stderr })
        }
        
        this.call('terminal' as any, 'log', { type: 'info', value: `Commit successful: ${result.commitHash}` })
        return result.commitHash
      } catch (e) {
        this.call('terminal' as any, 'log', { type: 'error', value: `Commit failed: ${e.message}` })
        throw e
      }
    }

    const commit = await git.commit({
      ...(await this.getGitConfig()),
      ...cmd,
    })

    return commit
  }

  async init(input: initInputType) {
    if (!this.workingDir || this.workingDir === '') {
      throw new Error('No working directory')
    }
    if (this.gitIsInstalled) {
      const status = await gitProxy.init(this.workingDir)
      return status
    }
    await git.init({
      ...(await this.getGitConfig()),
      defaultBranch: (input && input.defaultBranch) || 'main',
    })
  }

  async branch(cmd: branchInputType) {
    if (!this.workingDir || this.workingDir === '') {
      return null
    }
    const branch = await git.branch({
      ...(await this.getGitConfig()),
      ...cmd,
    })

    return branch
  }

  async resolveref(cmd: resolveRefInput) {

    if (!this.workingDir || this.workingDir === '') {
      return null
    }
    try {
      const resolveref = await git.resolveRef({
        ...(await this.getGitConfig()),
        ...cmd,
      })

      return resolveref
    } catch (e) {
      return null
    }
  }

  async readblob(cmd: any) {
    if (!this.workingDir || this.workingDir === '') {
      throw new Error('No working directory')
    }

    const readblob = await git.readBlob({
      ...(await this.getGitConfig()),
      ...cmd,
    })

    return readblob
  }

  async checkout(cmd: checkoutInputType) {

    if (!this.workingDir || this.workingDir === '') {
      throw new Error('No working directory')
    }
    if (this.gitIsInstalled) {
      try {
        this.call('terminal' as any, 'log', `Checking out ${cmd.ref}...`)
        const result = await gitProxy.checkout(this.workingDir, cmd)
        
        if (result.stdout) {
          this.call('terminal' as any, 'log', { type: 'info', value: result.stdout })
        }
        
        if (result.stderr) {
          this.call('terminal' as any, 'log', { type: 'info', value: result.stderr })
        }
        
        this.call('terminal' as any, 'log', { type: 'info', value: `Checkout to ${cmd.ref} completed successfully!` })
        return result
      } catch (e) {
        this.call('terminal' as any, 'log', { type: 'error', value: `Checkout failed: ${e.message}` })
        throw e
      }
    } else {
      const checkout = await git.checkout({
        ...(await this.getGitConfig()),
        ...cmd,
      })
      return checkout
    }
  }

  async currentbranch(input: currentBranchInput) {

    if (!this.workingDir || this.workingDir === '') {
      return ''
    }
    const defaultConfig = await this.getGitConfig()
    return await isoGit.currentbranch(input, defaultConfig)
  }

  async branches(config: any) {

    if (!this.workingDir || this.workingDir === '') {
      return []
    }

    const defaultConfig = await this.getGitConfig()
    return await isoGit.branches(defaultConfig)
  }

  async getCommitChanges(commitHash1: string, commitHash2: string): Promise<commitChange[]> {
    return await isoGit.getCommitChanges(commitHash1, commitHash2, await this.getGitConfig())
  }
}
