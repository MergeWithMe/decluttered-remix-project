import { app, MenuItemConstructorOptions } from 'electron'

export default (showAbout: () => void): MenuItemConstructorOptions => {
  return {
    label: 'Help',
    submenu: [
      {
        label: `About ${app.name} version ${app.getVersion()}`,
        click() {
          showAbout()
        }
      }
    ]
  }
}
