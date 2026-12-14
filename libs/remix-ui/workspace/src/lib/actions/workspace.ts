import React from 'react'
import { bytesToHex } from '@ethereumjs/util'
import { hash, QueryParams } from '@remix-project/remix-lib'
import { addSlash, checkSlash, checkSpecialChars, createNonClashingNameAsync } from '@remix-ui/helper'
import {
  addInputFieldSuccess,
  createWorkspaceError,
  createWorkspaceRequest,
  createWorkspaceSuccess,
  displayNotification,
  fetchWorkspaceDirectoryError,
  fetchWorkspaceDirectoryRequest,
  fetchWorkspaceDirectorySuccess,
  hideNotification,
  setCurrentWorkspace,
  setCurrentWorkspaceBranches,
  setCurrentWorkspaceCurrentBranch,
  setDeleteWorkspace,
  setMode,
  setReadOnlyMode,
  setRenameWorkspace,
  setSwitchingBranch,
  setCurrentWorkspaceIsGitRepo,
  setElectronRecentFolders,
  setCurrentLocalFilePath,
} from './payload'
import { FileTree, WorkspaceMetadata, WorkspaceTemplate } from '../types'
import * as templateWithContent from '@remix-project/remix-ws-templates'
import { ROOT_PATH } from '../utils/constants'
// eslint-disable-next-line @nrwl/nx/enforce-module-boundaries
import { IndexedDBStorage } from '../../../../../../apps/remix-ide/src/app/files/filesystems/indexedDB'
import { getUncommittedFiles } from '../utils/gitStatusFilter'
import { AppModal, ModalTypes } from '@remix-ui/app'

import { gitUIPanels } from '@remix-ui/git'
import { Plugin } from "@remixproject/engine";
import { CustomRemixApi, branch } from '@remix-api'
import { scriptTemplates } from './scriptTemplates'

declare global {
  interface Window {
    remixFileSystemCallback: IndexedDBStorage
  }
}
// eslint-disable-next-line @typescript-eslint/no-var-requires
const projectVersion = require('../../../../../../package.json').version
const LOCALHOST = ' - connect to localhost - '
const NO_WORKSPACE = ' - none - '
const ELECTRON = 'electron'
const queryParams = new QueryParams()
let plugin: any, dgitPlugin: Plugin<any, CustomRemixApi>,dispatch: React.Dispatch<any>

/**
 * Async mutex that serializes workspace-mutating operations.
 *
 * `WorkspaceFileProvider.workspace` is a mutable singleton property read lazily by every I/O call (via
 * `removePrefix()`). If a workspace switch/create fires while another operation is still writing files, the provider
 * silently redirects writes to the wrong directory.
 */
class WorkspaceOperationQueue {
  private queue: Promise<unknown> = Promise.resolve()
  private depth = 0

  /**
   * Runs `fn` after every previously enqueued operation has settled.
   *
   * Re-entrant: an operation can trigger an event that calls another operation, blocking that one would deadlock.
   * Any call that arrives while an operation is running is therefore executed right away.
   */
  run<T>(fn: () => Promise<T>): Promise<T> {
    const execute = async () => {
      this.depth++
      try {
        return await fn()
      } finally {
        this.depth--
      }
    }
    if (this.depth > 0) return execute()

    const result = this.queue.then(execute, execute)
    this.queue = result
    return result
  }
}

const workspaceOperationQueue = new WorkspaceOperationQueue()

export const setPlugin = (filePanelPlugin, reducerDispatch) => {
  plugin = filePanelPlugin
  dgitPlugin = filePanelPlugin
  dispatch = reducerDispatch
  dgitPlugin.on('dgitApi', 'checkout', async () => {
    await checkGit()
  })
  dgitPlugin.on('dgitApi', 'init', async () => {
    await checkGit()
  })
  dgitPlugin.on('dgitApi', 'add', async () => {
    await checkGit()
  })
  dgitPlugin.on('dgitApi', 'commit', async () => {
    await checkGit()
  })
  dgitPlugin.on('dgitApi', 'branch', async () => {
    await checkGit()
  })
  plugin.on('fs', 'workingDirChanged', async (dir: string) => {
    dispatch(setCurrentLocalFilePath(dir))
    await checkGit()
  })
  checkGit()
}

export const addInputField = async (type: 'file' | 'folder', path: string, cb?: (err: Error, result?: string | number | boolean | Record<string, any>) => void) => {
  const provider = plugin.fileManager.currentFileProvider()
  const promise: Promise<FileTree> = new Promise((resolve, reject) => {
    provider.resolveDirectory(path, (error, fileTree: FileTree) => {
      if (error) {
        cb && cb(error)
        return reject(error)
      }

      cb && cb(null, true)
      resolve(fileTree)
    })
  })

  promise
    .then((files) => {
      dispatch(addInputFieldSuccess(path, files, type))
    })
    .catch((error) => {
      console.error(error)
    })
  return promise
}

const removeSlash = (s: string) => {
  return s.replace(/^\/+/, '')
}

/**
 * Internal implementation of workspace creation.  Callers that already hold
 * the workspace operation queue lock (e.g. deleteWorkspace, switchToWorkspace)
 * must call this directly to avoid deadlocking on the queue.
 */
const _createWorkspaceInternal = async (
  workspaceName: string,
  workspaceTemplateName: WorkspaceTemplate,
  opts = null,
  isEmpty = false,
  cb?: (err: Error, result?: string | number | boolean | Record<string, any>) => void,
  isGitRepo: boolean = false,
  createCommit: boolean = true,
  contractContent?: string,
  contractName?: string,
) => {
  if (plugin.registry.get('platform').api.isDesktop()) {
    if (workspaceTemplateName) {
      await plugin.call('remix-templates', 'loadTemplateInNewWindow', workspaceTemplateName, opts, contractContent, contractName)
    }
    return
  }
  await plugin.fileManager.closeAllFiles()
  await createWorkspaceTemplate(workspaceName, workspaceTemplateName)
  dispatch(createWorkspaceRequest())
  try {
    dispatch(createWorkspaceSuccess({ name: workspaceName, isGitRepo }))
    await plugin.setWorkspace({ name: workspaceName, isLocalhost: false })
    await plugin.workspaceCreated(workspaceName)

    // Show left side panel if it's hidden after successful workspace creation
    try {
      const isHidden = await plugin.call('sidePanel', 'isPanelHidden')
      if (isHidden) {
        await plugin.call('sidePanel', 'togglePanel')
      }
      // Select the File Explorer plugin
      await plugin.call('menuicons', 'select', 'filePanel')
    } catch (e) {
      console.log('Could not check/update side panel visibility:', e)
    }

    // ── Best-effort initial git commit ──
    // The workspace is already created at this point.  If git init or the
    // first commit fails (e.g. missing credentials) we must NOT let that
    // error propagate – the workspace is perfectly usable without the
    // commit and the UI should reflect a successful creation.
    if (isGitRepo && createCommit) {
      try {
        const name = await plugin.call('settings', 'get', 'settings/github-user-name')
        const email = await plugin.call('settings', 'get', 'settings/github-email')
        const currentBranch: branch = await dgitPlugin.call('dgitApi', 'currentbranch')

        if (!currentBranch) {
          await dgitPlugin.call('dgit', 'init')
          if (!isEmpty) {
            await loadWorkspacePreset(workspaceTemplateName, opts, contractContent, contractName)
          }

          // Only attempt the commit if we have usable credentials.
          if (name && email) {
            plugin.call('notification', 'toast', 'Creating initial git commit ...')
            const status = await dgitPlugin.call('dgitApi', 'status', { ref: 'HEAD' })

            await Promise.all(
              status.map(([filepath, , worktreeStatus]) =>
                worktreeStatus
                  ? dgitPlugin.call('dgitApi', 'add', {
                    filepath: removeSlash(filepath),
                  })
                  : dgitPlugin.call('dgitApi', 'rm', {
                    filepath: removeSlash(filepath),
                  })
              )
            )
            await dgitPlugin.call('dgitApi', 'commit', {
              author: {
                name,
                email,
              },
              message: `Initial commit: remix template ${workspaceTemplateName}`,
            })
          } else {
            plugin.call(
              'notification',
              'toast',
              'Git credentials not set – skipping initial commit. You can set them in the setup section of the Git panel.'
            )
          }
        }
      } catch (gitErr) {
        console.warn('[createWorkspace] Initial git commit failed (workspace is still usable):', gitErr)
        plugin.call(
          'notification',
          'toast',
          'Could not create initial git commit: ' + (gitErr.message || gitErr)
        )
      }
    }

    await populateWorkspace(workspaceTemplateName, opts, isEmpty, (err: Error) => { cb && cb(err, workspaceName) }, isGitRepo, createCommit, contractContent, contractName)
    // this call needs to be here after the callback because it calls dGitProvider which also calls this function and that would cause an infinite loop
    await plugin.setWorkspaces(await getWorkspaces())
  } catch (error) {
    dispatch(createWorkspaceError(error.message))
    cb && cb(error)
  }
}

export const createWorkspace = async (
  workspaceName: string,
  workspaceTemplateName: WorkspaceTemplate,
  opts = null,
  isEmpty = false,
  cb?: (err: Error, result?: string | number | boolean | Record<string, any>) => void,
  isGitRepo: boolean = false,
  createCommit: boolean = true,
  contractContent?: string,
  contractName?: string,
) => {
  return workspaceOperationQueue.run(() => _createWorkspaceInternal(workspaceName, workspaceTemplateName, opts, isEmpty, cb, isGitRepo, createCommit, contractContent, contractName))
}

export const populateWorkspace = async (
  workspaceTemplateName: WorkspaceTemplate,
  opts = null,
  isEmpty = false,
  cb?: (err: Error, result?: string | number | boolean | Record<string, any>) => void,
  isGitRepo: boolean = false,
  createCommit: boolean = false,
  contractContent?: string,
  contractName?: string,
) => {

  if (scriptTemplates.some(template => template.templateName === workspaceTemplateName)) {
    const templateArtefact = scriptTemplates.find(template => template.templateName === workspaceTemplateName)?.templateArtefact
    if (templateArtefact) {
      for (const file of templateArtefact.files) {
        const fileExists = await plugin.call('fileManager', 'exists', file)
        if (fileExists) {
          await plugin.call('notification', 'toast', 'File already exists in workspace. Nothing to do here!')
          return
        }
      }
    }
  }
  if (!isEmpty && !(isGitRepo && createCommit)) {
    // On desktop, use the electron file system to add template files to the current folder
    if (plugin.registry.get('platform').api.isDesktop()) {
      await plugin.call('remix-templates', 'addToCurrentElectronFolder', workspaceTemplateName, opts)
    } else {
      await loadWorkspacePreset(workspaceTemplateName, opts, contractContent, contractName)
    }
  }
  cb && cb(null)
  if (isGitRepo) {
    await checkGit()
    const isActive = await plugin.call('manager', 'isActive', 'dgit')
    if (!isActive) await plugin.call('manager', 'activatePlugin', 'dgit')
  }
}

export const createWorkspaceTemplate = async (workspaceName: string, template: WorkspaceTemplate = 'remixDefault') => {
  if (!workspaceName) throw new Error('workspace name cannot be empty')
  if (checkSpecialChars(workspaceName) || checkSlash(workspaceName)) throw new Error('special characters are not allowed')
  if ((await workspaceExists(workspaceName)) && template === 'remixDefault') throw new Error('Workspace already exists')
  const workspaceProvider = plugin.fileProviders.workspace
  await workspaceProvider.createWorkspace(workspaceName)
}

type UrlParametersType = {
  code: string
  language: string
  remaps: string
}

/**
 * Decode a base64‑encoded string that was produced by TextEncoder with btoa().
 *
 * @param {string} b64Payload  The base64 payload you got from params.code
 */
const decodeBase64 = (b64Payload: string) => {
  const raw = atob(decodeURIComponent(b64Payload));
  const bytes = Uint8Array.from(raw, c => c.charCodeAt(0));
  return new TextDecoder().decode(bytes);
}

const isReadme = (path: string) => {
  return ['readme', 'readme.md', 'readme.txt'].includes(path.toLowerCase())
}

export const loadWorkspacePreset = async (template: WorkspaceTemplate = 'remixDefault', opts?, contractContent?: string, contractName?: string) => {
  const workspaceProvider = plugin.fileProviders.workspace
  const params = queryParams.get() as UrlParametersType

  // ── Workspace snapshot (defense in depth) ──
  // Capture the current workspace at the start of this function so that all
  // file writes target the intended workspace even if `this.workspace` is
  // mutated by a concurrent operation that slips past the queue (e.g. init
  // code paths or external plugin calls).
  const _targetWorkspace = workspaceProvider.workspace

  /**
   * Write a file to the workspace that was active when loadWorkspacePreset
   * was called, regardless of what `workspaceProvider.workspace` points to
   * now.  Temporarily swaps the provider's workspace field, writes, and
   * restores it.
   */
  const writeToTargetWorkspace = async (path: string, content: string) => {
    const current = workspaceProvider.workspace
    if (current !== _targetWorkspace) {
      console.warn(
        `[loadWorkspacePreset] workspace drifted: expected "${_targetWorkspace}" but provider has "${current}". ` +
        `Forcing write to target workspace.`
      )
    }
    workspaceProvider.workspace = _targetWorkspace
    try {
      await workspaceProvider.set(path, content)
    } finally {
      // Only restore if nobody else changed it while we were writing.
      // If it was changed to something other than our target, that means
      // a legitimate switch happened and we shouldn't undo it.
      if (workspaceProvider.workspace === _targetWorkspace) {
        workspaceProvider.workspace = current
      }
    }
  }

  switch (template) {
  case 'code-template':
    // creates a new workspace code-sample and loads code from url params.
    try {
      const hashed = bytesToHex(hash.keccakFromString(params.code))
      const path = 'contract-' + hashed.replace('0x', '').substring(0, 10) + (params.language && params.language.toLowerCase() === 'yul' ? '.yul' : '.sol')

      if (params.remaps) await writeToTargetWorkspace('remappings.txt', decodeBase64(params.remaps))
      await writeToTargetWorkspace(path, decodeBase64(params.code))
      return path
    } catch (e) {
      console.error(e)
    }
    break

  default:
    try {
      let openPath = ''
      const templateList = Object.keys(templateWithContent)
      if (!templateList.includes(template)) break
      // @ts-ignore
      let files = {}
      if (template === 'ozerc20' || template === 'ozerc721' || template === 'ozerc1155') {
        files = await templateWithContent[template](opts, plugin, { contractContent, contractName })
      } else {
        files = await templateWithContent[template](opts, plugin)
      }
      if (files) {
        const isSkippedConfigFile = (path: string) => {
          const base = path.split('/').pop().toLowerCase()
          return base === '.prettierrc' || base === '.prettierrc.json' || base === '.prettierrc.js' || base === '.prettierrc.yaml' || base === '.prettierrc.yml' ||
            base === '.eslintrc' || base === '.eslintrc.json' || base === '.eslintrc.js' || base === '.eslintrc.cjs' ||
            base === '.editorconfig' || base === '.gitignore' || base === '.gitattributes' ||
            base === 'tsconfig.json' || base === 'jsconfig.json'
        }
        for (const file in files) {
          try {
            if (isSkippedConfigFile(file) && await plugin.fileManager.exists(file)) {
              // Don't overwrite or rename common config files if workspace already has one
              continue
            }
            const uniqueFileName = await createNonClashingNameAsync(file, plugin.fileManager)
            if (file === 'remix.config.json') {
              let remixConfig = JSON.parse(files[file])
              if (uniqueFileName !== file) {
                try {
                  remixConfig = { ...JSON.parse(await plugin.fileManager.readFile(file)), ...remixConfig }
                } catch (_) { /* existing config unreadable — fall back to the template config */ }
              }
              remixConfig.project = template
              remixConfig.version = projectVersion
              remixConfig.IDE = window.location.hostname
              await writeToTargetWorkspace(file, JSON.stringify(remixConfig, null, 2))
            } else {
              await writeToTargetWorkspace(uniqueFileName, files[file])
              if ((uniqueFileName.indexOf('contracts/') >= 0 || uniqueFileName.indexOf('src/') >= 0) && !openPath) {
                openPath = uniqueFileName
              } else if (isReadme(uniqueFileName)) {
                openPath = uniqueFileName
              }
            }
          } catch (error) {
            console.error(error)
          }
        }
      }
      return openPath || (files && Object.keys(files)[0])
    } catch (e) {
      dispatch(
        displayNotification(
          'Workspace load error',
          e.message,
          'OK',
          null,
          () => {
            dispatch(hideNotification())
          },
          null
        )
      )
      console.error(e)
    }
    break
  }
}

export const workspaceExists = async (name: string) => {
  const workspaceProvider = plugin.fileProviders.workspace
  const browserProvider = plugin.fileProviders.browser
  const workspacePath = 'browser/' + workspaceProvider.workspacesPath + '/' + name

  return await browserProvider.exists(workspacePath)
}

export const fetchWorkspaceDirectory = async (path: string) => {
  if (!path) return
  const provider = plugin.fileManager.currentFileProvider()
  const promise: Promise<FileTree> = new Promise((resolve, reject) => {
    provider.resolveDirectory(path, (error, fileTree: FileTree) => {
      if (error) {
        reject(error)
      }
      resolve(fileTree)
    })
  })

  dispatch(fetchWorkspaceDirectoryRequest())
  promise
    .then((fileTree) => {
      dispatch(fetchWorkspaceDirectorySuccess(path, fileTree))
    })
    .catch((error) => {
      dispatch(fetchWorkspaceDirectoryError(error.message))
    })
  return promise
}

export const renameWorkspace = async (oldName: string, workspaceName: string, cb?: (err: Error, result?: string | number | boolean | Record<string, any>) => void) => {
  return workspaceOperationQueue.run(async function renameWorkspace() {
    await renameWorkspaceFromProvider(oldName, workspaceName)
    await dispatch(setRenameWorkspace(oldName, workspaceName))
    await plugin.setWorkspace({ name: workspaceName, isLocalhost: false })
    await plugin.deleteWorkspace(oldName)
    await plugin.workspaceRenamed(oldName, workspaceName)
    cb && cb(null, workspaceName)
  })
}

export const renameWorkspaceFromProvider = async (oldName: string, workspaceName: string) => {
  if (!workspaceName) throw new Error('name cannot be empty')
  if (checkSpecialChars(workspaceName) || checkSlash(workspaceName)) throw new Error('special characters are not allowed')
  if (await workspaceExists(workspaceName)) throw new Error('Workspace already exists')
  const browserProvider = plugin.fileProviders.browser
  const workspaceProvider = plugin.fileProviders.workspace
  const workspacesPath = workspaceProvider.workspacesPath
  await browserProvider.rename('browser/' + workspacesPath + '/' + oldName, 'browser/' + workspacesPath + '/' + workspaceName, true)
  await workspaceProvider.setWorkspace(workspaceName)
  await plugin.setWorkspaces(await getWorkspaces())
}

export const deleteWorkspace = async (workspaceName: string, cb?: (err: Error, result?: string | number | boolean | Record<string, any>) => void) => {
  return workspaceOperationQueue.run(async function deleteWorkspace() {
    await deleteWorkspaceFromProvider(workspaceName)
    await dispatch(setDeleteWorkspace(workspaceName))
    plugin.workspaceDeleted(workspaceName)
    cb && cb(null, workspaceName)
  })
}

export const deleteAllWorkspaces = async () => {
  return workspaceOperationQueue.run(async function deleteAllWorkspaces() {
    const workspaces = await getWorkspaces()
    await plugin.fileManager.closeAllFiles()

    for (const workspace of workspaces) {
      await deleteWorkspaceFromProvider(workspace.name)
      await dispatch(setDeleteWorkspace(workspace.name))
      plugin.workspaceDeleted(workspace.name)
    }

    plugin.call('notification', 'toast', 'Creating default workspace...')
    await _createWorkspaceInternal('default_workspace', 'remixDefault')
  })
}

const deleteWorkspaceFromProvider = async (workspaceName: string) => {
  const workspacesPath = plugin.fileProviders.workspace.workspacesPath

  await plugin.fileManager.closeAllFiles()
  await plugin.fileProviders.browser.remove(workspacesPath + '/' + workspaceName)
  await plugin.setWorkspaces(await getWorkspaces())
}

export const switchToWorkspace = async (name: string) => {
  return workspaceOperationQueue.run(async function switchToWorkspace() {
    await plugin.fileManager.closeAllFiles()
    if (name === LOCALHOST) {
      const isActive = await plugin.call('manager', 'isActive', 'remixd')

      if (!isActive) await plugin.call('manager', 'activatePlugin', 'remixd')
      dispatch(setMode('localhost'))
      plugin.emit('setWorkspace', { name: null, isLocalhost: true })
    } else if (name === NO_WORKSPACE) {
      plugin.call('notification', 'toast', `No workspace found! Creating default workspace ....`)
      await _createWorkspaceInternal('default_workspace', 'remixDefault')
    } else if (name === ELECTRON) {
      await plugin.fileProviders.workspace.setWorkspace(name)
      await plugin.setWorkspace({ name, isLocalhost: false })
      dispatch(setMode('browser'))
      dispatch(setCurrentWorkspace({ name, isGitRepo: false }))

    } else {
      const isActive = await plugin.call('manager', 'isActive', 'remixd')

      if (isActive) await plugin.call('manager', 'deactivatePlugin', 'remixd')
      await plugin.fileProviders.workspace.setWorkspace(name)
      await plugin.setWorkspace({ name, isLocalhost: false })
      const isGitRepo = await plugin.fileManager.isGitRepo()
      dispatch(setMode('browser'))
      dispatch(setCurrentWorkspace({ name, isGitRepo }))
      dispatch(setReadOnlyMode(false))
    }
  })
}

const loadFile = (name, file, provider, cb?): void => {
  const fileReader = new FileReader()

  fileReader.onload = async function (event) {
    if (checkSpecialChars(file.name)) {
      return dispatch(displayNotification('File Upload Failed', 'Special characters are not allowed', 'Close', null, async () => {}))
    }
    try {
      await provider.set(name, event.target.result)
    } catch (error) {
      return dispatch(displayNotification('File Upload Failed', 'Failed to create file ' + name, 'Close', null, async () => {}))
    }

    const config = plugin.registry.get('config').api
    const editor = plugin.registry.get('editor').api

    if (config.get('currentFile') === name && editor.currentContent() !== event.target.result) {
      editor.setText(name, event.target.result)
    }
  }
  fileReader.readAsText(file)
  cb && cb(null, true)
}

export const uploadFile = async (target, targetFolder: string, cb?: (err: Error, result?: string | number | boolean | Record<string, any>) => void) => {
  // TODO The file explorer is merely a view on the current state of
  // the files module. Please ask the user here if they want to overwrite
  // a file and then just use `files.add`. The file explorer will
  // pick that up via the 'fileAdded' event from the files module.
  [...target.files].forEach(async (file) => {
    const workspaceProvider = plugin.fileProviders.workspace
    const name = targetFolder === '/' ? file.name : `${targetFolder}/${file.name}`

    if (!(await workspaceProvider.exists(name))) {
      loadFile(name, file, workspaceProvider, cb)
    } else {
      const modalContent: AppModal = {
        id: 'overwriteUploadFile',
        title: 'Confirm overwrite',
        message: `The file "${name}" already exists! Would you like to overwrite it?`,
        modalType: ModalTypes.confirm,
        okLabel: 'OK',
        cancelLabel: 'Cancel',
        okFn: () => {
          loadFile(name, file, workspaceProvider, cb)
        },
        cancelFn: () => {},
        hideFn: () => {},
      }
      plugin.call('notification', 'modal', modalContent)
    }
  })
}

export const uploadFolderExcludingRootFolder = async (target, targetFolder: string, cb?: (err: Error, result?: string | number | boolean | Record<string, any>) => void) => {
  for (const file of [...target.files]) {
    const workspaceProvider = plugin.fileProviders.workspace
    const name = targetFolder === '/' ? file.webkitRelativePath.split('/').slice(1).join('/') : `${targetFolder}/${file.webkitRelativePath}`
    if (!(await workspaceProvider.exists(name))) {
      loadFile(name, file, workspaceProvider, cb)
    } else {
      const modalContent: AppModal = {
        id: 'overwriteUploadFolderFile',
        title: 'Confirm overwrite',
        message: `The file "${name}" already exists! Would you like to overwrite it?`,
        modalType: ModalTypes.confirm,
        okLabel: 'OK',
        cancelLabel: 'Cancel',
        okFn: () => {
          loadFile(name, file, workspaceProvider, cb)
        },
        cancelFn: () => {},
        hideFn: () => {},
      }
      plugin.call('notification', 'modal', modalContent)
    }
  }
}

export const uploadFolder = async (target, targetFolder: string, cb?: (err: Error, result?: string | number | boolean | Record<string, any>) => void) => {
  for (const file of [...target.files]) {
    const workspaceProvider = plugin.fileProviders.workspace
    const name = targetFolder === '/' ? file.webkitRelativePath : `${targetFolder}/${file.webkitRelativePath}`
    if (!(await workspaceProvider.exists(name))) {
      loadFile(name, file, workspaceProvider, cb)
    } else {
      const modalContent: AppModal = {
        id: 'overwriteUploadFolderFile',
        title: 'Confirm overwrite',
        message: `The file "${name}" already exists! Would you like to overwrite it?`,
        modalType: ModalTypes.confirm,
        okLabel: 'OK',
        cancelLabel: 'Cancel',
        okFn: () => {
          loadFile(name, file, workspaceProvider, cb)
        },
        cancelFn: () => {},
        hideFn: () => {},
      }
      plugin.call('notification', 'modal', modalContent)
    }
  }
}

export const getWorkspaces = async (): Promise<WorkspaceMetadata[]> => {
  return workspaceOperationQueue.run(async function getWorkspaces() {
    if (!plugin) return [] // the top bar can ask before the file panel is ready, it asks again once a workspace is set
    try {
      const { browser, workspace: { workspacesPath } } = plugin.fileProviders
      const items = await browser.resolveDirectory('/' + workspacesPath) || {} // the folder is missing on the first start
      const folders = Object.keys(items).filter((item) => items[item].isDirectory)
      const workspaces: WorkspaceMetadata[] = await Promise.all(folders.map(async (folder) => {
        const name = folder.replace(workspacesPath + '/', '')
        const isGitRepo: boolean = await browser.exists('/' + folder + '/.git')

        if (!isGitRepo) return { name, isGitRepo }
        return {
          name,
          isGitRepo,
          branches: await getGitRepoBranches(folder),
          currentBranch: await getGitRepoCurrentBranch(folder)
        }
      }))
      // Filter out ghost workspaces with empty names (corrupted IndexedDB entries)
      const validWorkspaces = workspaces.filter(ws => ws.name)
      await plugin.setWorkspaces(validWorkspaces)
      return validWorkspaces
    } catch (e) {
      console.error('[getWorkspaces] Failed to retrieve workspaces:', e)
      return []
    }
  })
}

export const checkGit = async () => {
  try {
    const isGitRepo = await plugin.fileManager.isGitRepo()
    dispatch(setCurrentWorkspaceIsGitRepo(isGitRepo))
    await refreshBranches()
    const currentBranch: branch = await dgitPlugin.call('dgitApi', 'currentbranch')
    dispatch(setCurrentWorkspaceCurrentBranch(currentBranch))
  } catch (e) {}
}

export const getGitRepoBranches = async (workspacePath: string) => {
  const gitConfig: { fs: IndexedDBStorage; dir: string } = {
    fs: window.remixFileSystemCallback,
    dir: addSlash(workspacePath),
  }
  const branches: branch[] = await dgitPlugin.call('dgitApi', 'branches', { ...gitConfig })
  return branches
}

export const getGitRepoCurrentBranch = async (workspaceName: string) => {
  const gitConfig: { fs: IndexedDBStorage; dir: string } = {
    fs: window.remixFileSystemCallback,
    dir: addSlash(workspaceName),
  }
  const currentBranch: branch = await dgitPlugin.call('dgitApi', 'currentbranch', { ...gitConfig })
  return currentBranch
}

export const showAllBranches = async () => {
  if (plugin.registry.get('platform').api.isDesktop()) return
  const isActive = await plugin.call('manager', 'isActive', 'dgit')
  if (!isActive) await plugin.call('manager', 'activatePlugin', 'dgit')
  plugin.call('menuicons', 'select', 'dgit')
  plugin.call('dgit', 'open', gitUIPanels.BRANCHES)
}

const refreshBranches = async () => {
  const workspacesPath = plugin.fileProviders.workspace.workspacesPath
  const workspaceName = plugin.fileProviders.workspace.workspace
  const branches = await getGitRepoBranches(workspacesPath + '/' + workspaceName)

  dispatch(setCurrentWorkspaceBranches(branches))
}

export const switchBranch = async (branch: branch) => {
  await plugin.call('fileManager', 'closeAllFiles')
  const localChanges = await hasLocalChanges()
  const checkout = async () => {
    dispatch(setSwitchingBranch(true))
    try {
      await dgitPlugin.call('dgitApi', 'checkout', { ref: branch.name, force: true, refresh: false })
      await fetchWorkspaceDirectory(ROOT_PATH)
      dispatch(setCurrentWorkspaceCurrentBranch(branch))
    } catch (e) {
      plugin.call('notification', 'toast', `Could not switch to branch ${branch.name}: ${e.message || e}`)
    } finally {
      dispatch(setSwitchingBranch(false))
    }
  }

  if (Array.isArray(localChanges) && localChanges.length > 0) {
    plugin.call('notification', 'modal', {
      id: 'switchBranch',
      title: 'Switch Git Branch',
      message: `Your local changes to the following files would be overwritten by checkout.\n
      ${localChanges.join('\n')}\n
      Do you want to continue?`,
      modalType: 'modal',
      okLabel: 'Force Checkout',
      okFn: checkout,
      cancelLabel: 'Cancel',
      cancelFn: () => {},
      hideFn: () => {},
    })
  } else {
    await checkout()
  }
}

export const createNewBranch = async (branch: string) => {
  dispatch(setSwitchingBranch(true))
  try {
    await dgitPlugin.call('dgitApi', 'branch', { ref: branch, checkout: true, refresh: false })
    await fetchWorkspaceDirectory(ROOT_PATH)
    dispatch(setCurrentWorkspaceCurrentBranch({ name: branch }))
    await refreshBranches()
  } finally {
    dispatch(setSwitchingBranch(false))
  }
}

export const openElectronFolder = async (path: string) => {
  await plugin.call('fs', 'openFolderInSameWindow', path)
}

export const getElectronRecentFolders = async () => {
  const folders = await plugin.call('fs', 'getRecentFolders')
  dispatch(setElectronRecentFolders(folders))
  return folders
}

export const removeRecentElectronFolder = async (path: string) => {
  await plugin.call('fs', 'removeRecentFolder', path)
  await getElectronRecentFolders()
}

export const hasLocalChanges = async () => {
  const filesStatus = await dgitPlugin.call('dgitApi', 'status')
  const uncommittedFiles = getUncommittedFiles(filesStatus)

  return uncommittedFiles
}
