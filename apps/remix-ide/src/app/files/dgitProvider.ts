'use strict'

import {
  Plugin
} from '@remixproject/engine'
import git, { ReadBlobResult, ReadCommitResult, StatusRow } from 'isomorphic-git'
import path from 'path'
import { Registry } from '@remix-project/remix-lib'
import { IndexedDBStorage } from './filesystems/indexedDB'
import { addInputType, branch, branchInputType, checkoutInputType, commitChange, commitInputType, currentBranchInput, initInputType, isoGitFSConfig, logInputType, readBlobInput, resolveRefInput, rmInputType, statusInput } from '@remix-api'
import { LibraryProfile } from '@remixproject/plugin-utils'
import { CustomRemixApi } from '@remix-api'
import { isoGit } from '@remix-git'

declare global {
  interface Window { remixFileSystemCallback: IndexedDBStorage; remixFileSystem: any; }
}

const profile: LibraryProfile = {
  name: 'dgitApi',
  displayName: 'Local git',
  description: 'Git operations on the current workspace',
  icon: 'assets/img/fileManager.webp',
  version: '0.0.1',
  methods: ['init', 'status', 'log', 'commit', 'add', 'rm', 'readblob', 'resolveref', 'branches', 'branch', 'checkout', 'currentbranch', 'version', 'getCommitChanges'],
  kind: 'file-system'
}
export default class DGitProvider extends Plugin<any, CustomRemixApi> {
  constructor() {
    super(profile)
  }

  async addIsomorphicGitConfigFS(dir = '') {

    const workspace = await this.call('filePanel', 'getCurrentWorkspace')

    if (!workspace) return
    return {
      fs: window.remixFileSystemCallback,
      dir: addSlash(path.join(workspace.absolutePath, dir || '')),
    }
  }

  async init(input?: initInputType): Promise<void> {
    if ((Registry.getInstance().get('platform').api.isDesktop())) {
      await this.call('isogit', 'init', {
        defaultBranch: (input && input.defaultBranch) || 'main'
      })
      this.emit('init')
      return
    }

    await git.init({
      ...await this.addIsomorphicGitConfigFS(),
      defaultBranch: (input && input.defaultBranch) || 'main'
    })
    this.emit('init')
  }

  async version() {
    if ((Registry.getInstance().get('platform').api.isDesktop())) {
      return await this.call('isogit', 'version')
    }

    const version = 'built-in'
    return version
  }

  async status(cmd: statusInput): Promise<Array<StatusRow>> {

    if ((Registry.getInstance().get('platform').api.isDesktop())) {
      const status = await this.call('isogit', 'status', cmd)
      return status
    }

    const status = await git.statusMatrix({
      ...await this.addIsomorphicGitConfigFS(),
      ...cmd
    })

    return status
  }

  async add(cmd: addInputType): Promise<void> {

    if ((Registry.getInstance().get('platform').api.isDesktop())) {
      await this.call('isogit', 'add', cmd)
    } else {
      await git.add({
        ...await this.addIsomorphicGitConfigFS(),
        ...cmd
      })
    }

    this.emit('add')
  }

  async rm(cmd: rmInputType) {

    if ((Registry.getInstance().get('platform').api.isDesktop())) {
      await this.call('isogit', 'rm', cmd)
    } else {
      await git.remove({
        ...await this.addIsomorphicGitConfigFS(),
        ...cmd
      })
    }
    this.emit('rm')
  }

  async checkout(cmd: checkoutInputType): Promise<void> {

    if ((Registry.getInstance().get('platform').api.isDesktop())) {
      await this.call('isogit', 'checkout', cmd)
    } else {
      await git.checkout({
        ...await this.addIsomorphicGitConfigFS(),
        ...cmd
      })
    }
    if (cmd.refresh) {
      setTimeout(async () => {
        await this.call('fileManager', 'refresh')
      }, 1000)
    }

    this.emit('checkout')
  }

  async log(cmd: logInputType): Promise<ReadCommitResult[]> {

    if ((Registry.getInstance().get('platform').api.isDesktop())) {
      const status = await this.call('isogit', 'log', {
        ...cmd,
      })

      return status
    }

    const status = await git.log({
      ...await this.addIsomorphicGitConfigFS(),
      ...cmd,
    })

    return status
  }

  async getCommitChanges(commitHash1: string, commitHash2: string): Promise<commitChange[]> {
    if ((Registry.getInstance().get('platform').api.isDesktop())) {
      const result = this.call('isogit', 'getCommitChanges', commitHash1, commitHash2)
      return result
    }

    return await isoGit.getCommitChanges(commitHash1, commitHash2, await this.addIsomorphicGitConfigFS())
  }

  async branch(cmd: branchInputType): Promise<void> {

    let status
    if ((Registry.getInstance().get('platform').api.isDesktop())) {
      status = await this.call('isogit', 'branch', cmd)
    } else {
      status = await git.branch({
        ...await this.addIsomorphicGitConfigFS(),
        ...cmd
      })
    }
    if (cmd.refresh) {
      setTimeout(async () => {
        await this.call('fileManager', 'refresh')
      }, 1000)
    }
    this.emit('branch')
    return status
  }

  async currentbranch(input: currentBranchInput): Promise<branch> {

    if ((Registry.getInstance().get('platform').api.isDesktop())) {
      return await this.call('isogit', 'currentbranch', input)
    }

    const defaultConfig = await this.addIsomorphicGitConfigFS()
    return await isoGit.currentbranch(input, defaultConfig)
  }

  async branches(config: isoGitFSConfig): Promise<branch[]> {

    if ((Registry.getInstance().get('platform').api.isDesktop())) {
      const branches = await this.call('isogit', 'branches')
      return branches
    }
    const defaultConfig = await this.addIsomorphicGitConfigFS()
    const cmd = config ? defaultConfig ? { ...defaultConfig, ...config } : config : defaultConfig
    return await isoGit.branches(cmd)
  }

  async commit(cmd: commitInputType): Promise<string> {

    if ((Registry.getInstance().get('platform').api.isDesktop())) {
      try {
        await this.call('isogit', 'init')
        const sha = await this.call('isogit', 'commit', cmd)
        this.emit('commit')
        return sha
      } catch (e) {
        throw new Error(e)
      }
    } else {

      await this.init()
      try {
        const sha = await git.commit({
          ...await this.addIsomorphicGitConfigFS(),
          ...cmd
        })
        this.emit('commit')
        return sha
      } catch (e) {
        throw new Error(e)
      }
    }
  }

  async resolveref(cmd: resolveRefInput): Promise<string> {

    if ((Registry.getInstance().get('platform').api.isDesktop())) {
      return await this.call('isogit', 'resolveref', cmd)
    }

    const oid = await git.resolveRef({
      ...await this.addIsomorphicGitConfigFS(),
      ...cmd
    })
    return oid
  }

  async readblob(cmd: readBlobInput): Promise<ReadBlobResult> {
    if ((Registry.getInstance().get('platform').api.isDesktop())) {
      const readBlobResult = await this.call('isogit', 'readblob', cmd)
      return readBlobResult
    }
    const readBlobResult = await git.readBlob({
      ...await this.addIsomorphicGitConfigFS(),
      ...cmd
    })

    return readBlobResult
  }

}

const addSlash = (file) => {
  if (!file.startsWith('/')) file = '/' + file
  return file
}

module.exports = DGitProvider
