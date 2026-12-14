import { Engine, PluginManager } from '@remixproject/engine'
import { app, ipcMain } from 'electron'
import { exposedPlugins } from './lib/pluginNames'
import { FSPlugin } from './plugins/fsPlugin'
import { XtermPlugin } from './plugins/xtermPlugin'
import { IsoGitPlugin } from './plugins/isoGitPlugin'
import { ConfigPlugin } from './plugins/configPlugin'
import { TemplatesPlugin } from './plugins/templates'
import { RipgrepPlugin } from './plugins/ripgrepPlugin'
import { SlitherPlugin } from './plugins/slitherPlugin'
import { FoundryPlugin } from './plugins/foundryPlugin'
import { HardhatPlugin } from './plugins/hardhatPlugin'

const engine = new Engine()
const appManager = new PluginManager()
const fsPlugin = new FSPlugin()
const xtermPlugin = new XtermPlugin()
const templatesPlugin = new TemplatesPlugin()
const windowPlugins = [
  fsPlugin,
  xtermPlugin,
  templatesPlugin,
  new IsoGitPlugin(),
  new ConfigPlugin(),
  new RipgrepPlugin(),
  new SlitherPlugin(),
  new FoundryPlugin(),
  new HardhatPlugin()
]

engine.register(appManager)
engine.register(windowPlugins)

// A reloaded page starts over with a new plugin engine, the clients of the previous page would
// never hear from it. They have to go, so that the page gets new ones.
const dropClients = (webContentsId: number) => {
  for (const plugin of windowPlugins) {
    ipcMain.removeAllListeners(`${plugin.profile.name}:on:${webContentsId}`)
    plugin.closeClient(webContentsId).catch(console.error)
  }
}

app.on('web-contents-created', (_event, contents) => {
  const { id } = contents
  contents.on('did-navigate', () => dropClients(id))
  contents.on('destroyed', () => dropClients(id))
})

appManager.activatePlugin('electronconfig')
appManager.activatePlugin('fs')

ipcMain.handle('manager:activatePlugin', async (event, plugin) => {
  if (!exposedPlugins.includes(plugin)) throw new Error(`Unknown plugin ${plugin}`)
  return await appManager.call(plugin, 'createClient', event.sender.id)
})

ipcMain.handle('getWebContentsID', (event) => {
  return event.sender.id
})

// emitted by the application menu, see menus/commands.ts
ipcMain.on('fs:openFolder', async (webContentsId) => {
  fsPlugin.openFolder(webContentsId)
})

ipcMain.on('terminal:new', async (webContentsId) => {
  xtermPlugin.new(webContentsId)
})

ipcMain.on('template:open', async (webContentsId) => {
  templatesPlugin.openTemplate(webContentsId)
})

app.on('before-quit', async () => {
  await appManager.call('fs', 'removeCloseListener')
  await appManager.call('fs', 'closeWatch')
  await appManager.call('xterm', 'closeTerminals')
})
