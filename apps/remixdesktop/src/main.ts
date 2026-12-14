import './lib/nodeNetworkGuard'
import { app, BrowserWindow, dialog, Menu, screen } from 'electron'
import path from 'path'
import './utils/log'
import { lockNetwork } from './lib/networkLock'
import { appUrl, registerAppProtocol } from './lib/appProtocol'
import { registerAppImage } from './lib/menuEntry'
import FileMenu from './menus/file'
import darwinMenu from './menus/darwin'
import WindowMenu from './menus/window'
import EditMenu from './menus/edit'
import ViewMenu from './menus/view'
import TerminalMenu from './menus/terminal'
import HelpMenu from './menus/help'
import { execCommand } from './menus/commands'

lockNetwork(appUrl)
registerAppProtocol()

export const createWindow = async (dir?: string): Promise<void> => {
  await app.whenReady()
  const { width, height } = screen.getPrimaryDisplay().size
  // use the whole display if it is small
  const resizeFactor = width < 2560 || height < 1440 ? 1 : 0.8

  const mainWindow = new BrowserWindow({
    width: Math.round(width * resizeFactor),
    height: Math.round(height * resizeFactor),
    minWidth: 1024,
    minHeight: 650,
    frame: true,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      webSecurity: true,
      webviewTag: false,
      spellcheck: false
    }
  })

  if (dir && dir.endsWith('/')) dir = dir.slice(0, -1)
  mainWindow.loadURL(appUrl + (dir ? `?opendir=${encodeURIComponent(dir)}` : ''))
  if (dir) mainWindow.setTitle(dir)
}

// a second instance hands over to the running one
if (!app.requestSingleInstanceLock()) {
  app.quit()
} else {
  app.on('second-instance', () => {
    const [window] = BrowserWindow.getAllWindows()
    if (!window) {
      createWindow()
      return
    }
    if (window.isMinimized()) window.restore()
    window.focus()
  })

  app.on('ready', () => {
    // activates the fs plugin, which opens the first window
    require('./engine')
    if (process.platform === 'linux') registerAppImage()
  })
}

// Quit when all windows are closed, except on macOS. There, it's common
// for applications and their menu bar to stay active until the user quits
// explicitly with Cmd + Q.
app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit()
  }
})

app.on('activate', () => {
  // On OS X it's common to re-create a window in the app when the
  // dock icon is clicked and there are no other windows open.
  if (BrowserWindow.getAllWindows().length === 0) {
    createWindow()
  }
})

const showAbout = () => {
  void dialog.showMessageBox({
    title: `About ${app.name}`,
    message: 'The Native IDE for Web3 Development.',
    detail: `${app.name} version ${app.getVersion()}`,
    buttons: []
  })
}

const commandKeys: Record<string, string> = {
  'window:new': 'CmdOrCtrl+N',
  'folder:open': 'CmdOrCtrl+O'
}

Menu.setApplicationMenu(Menu.buildFromTemplate([
  ...(process.platform === 'darwin' ? [darwinMenu(commandKeys, execCommand, showAbout)] : []),
  FileMenu(commandKeys, execCommand),
  EditMenu(commandKeys, execCommand),
  ViewMenu(commandKeys, execCommand),
  TerminalMenu(commandKeys, execCommand),
  WindowMenu(commandKeys, execCommand, []),
  HelpMenu(showAbout)
]))
