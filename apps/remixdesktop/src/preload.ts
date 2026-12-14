import { Message } from '@remixproject/plugin-utils'
import { contextBridge, ipcRenderer } from 'electron'
import { exposedPlugins } from './lib/pluginNames'

let webContentsId: number | undefined

ipcRenderer.invoke('getWebContentsID').then((id: number) => {
  webContentsId = id
})

contextBridge.exposeInMainWorld('electronAPI', {
  activatePlugin: (name: string) => ipcRenderer.invoke('manager:activatePlugin', name),
  plugins: exposedPlugins.map((name) => ({
    name,
    // the page gets the message only, the ipc event would hand it the ipcRenderer
    on: (cb: (event: null, message: Partial<Message>) => void) => {
      ipcRenderer.on(`${name}:send`, (_event, message) => cb(null, message))
    },
    send: (message: Partial<Message>) => {
      ipcRenderer.send(`${name}:on:${webContentsId}`, message)
    }
  }))
})
