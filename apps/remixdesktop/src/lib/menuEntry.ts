import { copyFileSync, existsSync, mkdirSync, readFileSync, realpathSync, writeFileSync } from 'fs'
import { homedir } from 'os'
import path from 'path'

/** https://specifications.freedesktop.org/desktop-entry-spec/latest/value-types.html */
const escapeValue = (value: string) => value.replace(/\\/g, '\\\\').replace(/\n/g, '\\n').replace(/\r/g, '\\r').replace(/\t/g, '\\t')

const quoteArgument = (argument: string) => `"${argument.replace(/["`$\\]/g, '\\$&').replace(/%/g, '%%')}"`

/**
 * Adds a running AppImage to the application menu of the user, as it is never installed. This happens at every start:
 * if the file was moved or replaced by another version, the entry follows. If it was deleted, TryExec hides the entry.
 */
export const registerAppImage = (env: NodeJS.ProcessEnv = process.env, executable = process.execPath): void => {
  const { APPIMAGE, APPDIR, XDG_DATA_HOME } = env
  if (!APPIMAGE || !APPDIR) return
  try {
    // the variables of another AppImage are inherited if this app is started from its terminal
    if (path.dirname(executable) !== realpathSync(APPDIR)) return
    const dataHome = XDG_DATA_HOME && path.isAbsolute(XDG_DATA_HOME) ? XDG_DATA_HOME : path.join(homedir(), '.local/share')
    const icon = path.join(dataHome, 'icons/hicolor/512x512/apps/remix-local.png')
    const file = path.join(dataHome, 'applications/remix-local-appimage.desktop')

    // electron-builder puts an entry into the AppImage, it only lacks the paths on this computer
    const entry = readFileSync(path.join(APPDIR, 'remix-local.desktop'), 'utf8')
      .replace(/^Exec=AppRun/m, () => `TryExec=${escapeValue(APPIMAGE)}\nExec=${escapeValue(quoteArgument(APPIMAGE))}`)
      .replace(/^Icon=.*/m, () => `Icon=${escapeValue(icon)}`)
    if (existsSync(icon) && existsSync(file) && readFileSync(file, 'utf8') === entry) return

    mkdirSync(path.dirname(icon), { recursive: true })
    copyFileSync(path.join(APPDIR, 'remix-local.png'), icon)
    mkdirSync(path.dirname(file), { recursive: true })
    writeFileSync(file, entry)
  } catch (error) {
    console.error('Cannot add the application menu entry', error)
  }
}
