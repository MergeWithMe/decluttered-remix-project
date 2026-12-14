import React from 'react'
import { extractNameFromKey, createNonClashingNameAsync } from '@remix-ui/helper'
import { customAction } from '@remixproject/plugin-api'
import { displayNotification, displayPopUp, fetchDirectoryError, fetchDirectoryRequest, fetchDirectorySuccess, focusElement, fsInitializationCompleted, hidePopUp, removeInputFieldSuccess, setCurrentLocalFilePath, setCurrentWorkspace, setExpandPath, setMode, setWorkspaces } from './payload'
import { listenOnPluginEvents, listenOnProviderEvents } from './events'
import { createWorkspaceTemplate, getWorkspaces, loadWorkspacePreset, setPlugin } from './workspace'
import { QueryParams, Registry, all } from '@remix-project/remix-lib'
import { Actions, FileTree, WorkspaceMetadata } from '../types'
import { createZip, restoreWorkspaces } from '../utils/backup'

export * from './events'
export * from './workspace'

const queryParams = new QueryParams()

let plugin, dispatch: React.Dispatch<Actions>

async function generate10LetterHash(input) {
  // Encode the input string as UTF-8
  const encoder = new TextEncoder();
  const data = encoder.encode(input);

  // Hash the data using SHA-256
  const hashBuffer = await crypto.subtle.digest('SHA-256', data);

  // Convert the hash to a hex string
  const hashArray = Array.from(new Uint8Array(hashBuffer));
  const hashHex = hashArray.map(b => b.toString(16).padStart(2, '0')).join('');

  // Take the first 10 characters
  return hashHex.substring(0, 10);
}

type UrlParametersType = {
  code: string
  opendir: string
}

const basicWorkspaceInit = async (workspaces: WorkspaceMetadata[], workspaceProvider) => {
  if (workspaces.length === 0) {
    await createWorkspaceTemplate('default_workspace', 'remixDefault')
    plugin.setWorkspace({ name: 'default_workspace', isLocalhost: false })
    dispatch(setCurrentWorkspace({ name: 'default_workspace', isGitRepo: false }))
    await loadWorkspacePreset('remixDefault')
  } else {
    const workspace = workspaces[workspaces.length - 1]

    workspaceProvider.setWorkspace(workspace.name)
    plugin.setWorkspace({ name: workspace.name, isLocalhost: false })
    dispatch(setCurrentWorkspace(workspace))
  }
}

const initDesktopWorkspace = async (opendir: string) => {
  const electronProvider = plugin.fileProviders.electron

  if (opendir) {
    opendir = decodeURIComponent(opendir)
    plugin.call('notification', 'toast', `opening ${opendir}...`)
    await plugin.call('fs', 'setWorkingDir', opendir)
  }
  const currentPath = await plugin.call('fs', 'getWorkingDir')
  dispatch(setCurrentLocalFilePath(currentPath))
  plugin.setWorkspace({ name: 'electron', isLocalhost: false })

  dispatch(setCurrentWorkspace({ name: 'electron', isGitRepo: false }))
  electronProvider.init()
  listenOnProviderEvents(electronProvider)(dispatch)
  listenOnPluginEvents(plugin)
  dispatch(setMode('browser'))
  dispatch(fsInitializationCompleted())
  plugin.emit('workspaceInitializationCompleted')
}

export const initWorkspace = (filePanelPlugin) => async (reducerDispatch: React.Dispatch<Actions>) => {
  if (!filePanelPlugin) return
  plugin = filePanelPlugin
  dispatch = reducerDispatch
  setPlugin(plugin, dispatch)
  const { workspace: workspaceProvider, localhost: localhostProvider, electron: electronProvider } = plugin.fileProviders
  const isDesktop = Registry.getInstance().get('platform').api.isDesktop()
  const params = queryParams.get() as UrlParametersType
  let workspaces: WorkspaceMetadata[] = []

  if (!isDesktop) {
    workspaces = await getWorkspaces()
    dispatch(setWorkspaces(workspaces))
  }
  if (params.code) {
    const workspaceName = `code-sample-${await generate10LetterHash(params.code)}`
    await createWorkspaceTemplate(workspaceName, 'code-template')
    plugin.setWorkspace({ name: workspaceName, isLocalhost: false })
    dispatch(setCurrentWorkspace({ name: workspaceName, isGitRepo: false }))
    const filePath = await loadWorkspacePreset('code-template')
    const lifecycle = Registry.getInstance().get('lifecycle').api
    lifecycle.when(all('EDITOR_MOUNTED', 'WORKSPACE_INITIALIZED'), async () => {
      await plugin.fileManager.openFile(filePath)
    })
  } else if (isDesktop) {
    return await initDesktopWorkspace(params.opendir)
  } else {
    const name = localStorage.getItem('currentWorkspace')

    if (name && workspaces.some(workspace => workspace.name === name)) {
      workspaceProvider.setWorkspace(name)
      plugin.setWorkspace({ name, isLocalhost: false })
      dispatch(setCurrentWorkspace({ name, isGitRepo: false }))
    } else {
      await basicWorkspaceInit(workspaces, workspaceProvider)
    }
  }

  listenOnPluginEvents(plugin)
  listenOnProviderEvents(workspaceProvider)(dispatch)
  listenOnProviderEvents(localhostProvider)(dispatch)
  listenOnProviderEvents(electronProvider)(dispatch)
  dispatch(setMode('browser'))

  plugin.setWorkspaces(await getWorkspaces())
  dispatch(fsInitializationCompleted())
  plugin.emit('workspaceInitializationCompleted')
}

export const fetchDirectory = async (path: string) => {
  const provider = plugin.fileManager.currentFileProvider()
  const promise = new Promise((resolve) => {
    provider.resolveDirectory(path, (error, fileTree: FileTree) => {
      if (error) console.error(error)

      resolve(fileTree)
    })
  })

  dispatch(fetchDirectoryRequest())
  promise.then((fileTree: FileTree) => {
    dispatch(fetchDirectorySuccess(path, fileTree))
  }).catch((error: ErrorEvent) => {
    dispatch(fetchDirectoryError(error.message))
  })
  return promise
}

export const removeInputField = async (path: string) => {
  dispatch(removeInputFieldSuccess(path))
}

export const clearPopUp = async () => {
  dispatch(hidePopUp())
}

export const createNewFile = async (path: string, rootDir: string) => {
  const fileManager = plugin.fileManager
  const newName = await createNonClashingNameAsync(path, fileManager)
  const createFile = await fileManager.writeFile(newName, '')

  if (!createFile) {
    return dispatch(displayPopUp('Failed to create file ' + newName))
  } else {
    let path = newName.indexOf(rootDir + '/') === 0 ? newName.replace(rootDir + '/', '') : newName
    // remove leading slash
    path = path.indexOf('/') === 0 ? path.slice(1) : path
    await fileManager.open(path)
    setFocusElement([{ key: path, type: 'file' }])
  }
}

export const setFocusElement = async (elements: { key: string, type: 'file' | 'folder' }[]) => {
  dispatch(focusElement(elements))
}

export const createNewFolder = async (path: string, rootDir: string) => {
  const fileManager = plugin.fileManager
  const dirName = path + '/'
  const exists = await fileManager.exists(dirName)

  if (exists) {
    return dispatch(displayNotification('Failed to create folder', `A folder ${extractNameFromKey(path)} already exists at this location. Please choose a different name.`, 'Close', null, () => { }))
  }
  await fileManager.mkdir(dirName)
  path = path.indexOf(rootDir + '/') === 0 ? path.replace(rootDir + '/', '') : path
  // remove leading slash
  path = path.indexOf('/') === 0 ? path.slice(1) : path
  dispatch(focusElement([{ key: path, type: 'folder' }]))
}

export const deletePath = async (path: string[]) => {
  const fileManager = plugin.fileManager

  for (const p of path) {
    try {
      await fileManager.remove(p)
    } catch (e) {
      const isDir = await fileManager.isDirectory(p)

      dispatch(displayPopUp(`Failed to remove ${isDir ? 'folder' : 'file'} ${p}.`))
    }
  }
}

export const renamePath = async (oldPath: string, newPath: string) => {
  const fileManager = plugin.fileManager
  const exists = await fileManager.exists(newPath)

  if (exists) {
    dispatch(displayNotification('Rename File Failed', `A file or folder ${extractNameFromKey(newPath)} already exists at this location. Please choose a different name.`, 'Close', null, () => { }))
  } else {
    await fileManager.rename(oldPath, newPath)
  }
}

export const downloadPath = async (path: string) => {
  const fileManager = plugin.fileManager
  try {
    await fileManager.download(path)
  } catch (error) {
    dispatch(displayPopUp('Oops! An error occurred while downloading.' + error))
  }
}

export const copyFile = async (src: string, dest: string) => {
  const fileManager = plugin.fileManager

  try {
    await fileManager.copyFile(src, dest)
  } catch (error) {
    dispatch(displayPopUp('Oops! An error occurred while performing copyFile operation.' + error))
  }
}

export const copyFolder = async (src: string, dest: string) => {
  const fileManager = plugin.fileManager

  try {
    await fileManager.copyDir(src, dest)
  } catch (error) {
    dispatch(displayPopUp('Oops! An error occurred while performing copyDir operation.' + error))
  }
}

export const runScript = async (path: string) => {
  const provider = plugin.fileManager.currentFileProvider()

  provider.get(path, (error, content: string) => {
    if (error) {
      return dispatch(displayPopUp(error))
    }
    plugin.call('scriptRunnerBridge', 'execute', content, path)
  })
}

export const signTypedData = async (path: string) => {
  const typedData = await plugin.call('fileManager', 'readFile', path)
  const web3 = await plugin.call('blockchain', 'web3')
  let parsed
  try {
    parsed = JSON.parse(typedData)
  } catch (err) {
    dispatch(displayPopUp(`${path} isn't a valid JSON.`))
    return
  }

  try {
    const selectedAccount = await plugin.call('udappEnv', 'getSelectedAccount')
    const result = await web3.send('eth_signTypedData_v4', [selectedAccount, parsed])
    plugin.call('terminal', 'log', { type: 'log', value: `${path} signature using ${selectedAccount} : ${result}` })
  } catch (e) {
    console.error(e)
    plugin.call('terminal', 'log', { type: 'error', value: `error while signing ${path}: ${e.message || e}` })
    dispatch(displayPopUp(e.message))
  }
}

export const emitContextMenuEvent = async (cmd: customAction) => {
  await plugin.call(cmd.id, cmd.name, cmd)
}

export const handleClickFile = async (path: string, type: 'file' | 'folder' ) => {
  // Unlike fileManager's currentFileChanged, this is not emitted when a file is opened programmatically.
  plugin.emit('fileClickedFromExplorer', path)
  if (type === 'file' && path.endsWith('.md')) {
    // just opening the preview
    await plugin.call('doc-viewer' as any, 'viewDocs', [path])
    plugin.call('tabs' as any, 'focus', 'doc-viewer')
  } else {
    await plugin.fileManager.open(path)
    dispatch(focusElement([{ key: path, type }]))
  }
}

export const handleExpandPath = (paths: string[]) => {
  plugin.emit('expandPathChanged', paths)
  dispatch(setExpandPath(paths))
}

export const handleDownloadFiles = async () => {
  try {
    plugin.call('notification', 'toast', 'preparing files for download, please wait..')
    const blob = await createZip('', {
      'readme.txt': 'This is a Remix backup file.\nThis zip should be used by the restore backup tool in Remix.\nThe .workspaces directory contains your workspaces.'
    })
    const today = new Date()
    const date = today.getFullYear() + '-' + (today.getMonth() + 1) + '-' + today.getDate()
    const time = today.getHours() + 'h' + today.getMinutes() + 'min'

    saveAs(blob, `remix-backup-at-${time}-${date}.zip`)
  } catch (e) {
    plugin.call('notification', 'toast', e.message)
  }
}

export const handleDownloadWorkspace = async (name?: string) => {
  try {
    const { workspacesPath, workspace } = plugin.fileProviders.workspace
    const workspaceName = name || workspace

    saveAs(await createZip(`${workspacesPath}/${workspaceName}`), `${workspaceName}.zip`)
  } catch (e) {
    console.error(e)
    plugin.call('notification', 'toast', e.message)
  }
}

const restoreBackup = async (backup: File) => {
  try {
    const restored = await restoreWorkspaces(backup, plugin.fileProviders.workspace.workspacesPath)

    if (!restored.length) throw new Error('No workspace found in this file. Please select a zip created with "Backup".')
    dispatch(setWorkspaces(await getWorkspaces()))
    restored.forEach((name) => plugin.workspaceCreated(name))
    plugin.call('notification', 'toast', `Restored workspaces: ${restored.join(', ')}`)
  } catch (e) {
    dispatch(displayNotification('Restore backup failed', e.message, 'Close', null, () => { }))
  }
}

export const restoreBackupZip = () => {
  const input = document.createElement('input')

  input.type = 'file'
  input.accept = '.zip'
  input.onchange = () => {
    if (input.files.length) restoreBackup(input.files[0])
  }
  input.click()
}

const saveAs = (blob, name) => {
  const node = document.createElement('a')

  node.download = name
  node.rel = 'noopener'
  node.href = URL.createObjectURL(blob)
  setTimeout(function () { URL.revokeObjectURL(node.href) }, 4E4) // 40s
  setTimeout(function () {
    try {
      node.dispatchEvent(new MouseEvent('click'))
    } catch (e) {
      const evt = document.createEvent('MouseEvents')

      evt.initMouseEvent('click', true, true, window, 0, 0, 0, 80,
        20, false, false, false, false, 0, null)
      node.dispatchEvent(evt)
    }
  }, 0) // 40s
}

export const moveFile = async (src: string, dest: string) => {
  const fileManager = plugin.fileManager

  if (src === dest) return // if you cut and paste to the same location then no need to move anything
  try {
    const isFile = await fileManager.isFile(dest)
    if (isFile) {
      const updatedDestPath = await fileManager.currentPath()
      await fileManager.moveFile(src, updatedDestPath)
    } else {
      await fileManager.moveFile(src, dest)
    }
  } catch (error) {
    dispatch(displayPopUp('Oops! An error occurred while performing moveFile operation.' + error))
  }
}

export const moveFolder = async (src: string, dest: string) => {
  const fileManager = plugin.fileManager

  if (src === dest) return // if you cut and paste to the same location then no need to move anything

  try {
    const isFile = await fileManager.isFile(dest)
    if (!isFile) {
      await fileManager.moveDir(src, dest)
    } else {
      const updatedDestPath = await fileManager.currentPath()
      await fileManager.moveDir(src, updatedDestPath)
    }
  } catch (error) {
    dispatch(displayPopUp('Oops! An error occurred while performing moveDir operation.' + error))
  }
}

export const moveFileIsAllowed = async (src: string, dest: string) => {
  const fileManager = plugin.fileManager
  const isAllowed = await fileManager.moveFileIsAllowed(src, dest)
  return isAllowed
}

export const moveFolderIsAllowed = async (src: string, dest: string) => {
  const fileManager = plugin.fileManager
  const isAllowed = await fileManager.moveDirIsAllowed(src, dest)
  return isAllowed
}
