import { app, session, Session, WebContents } from 'electron'
import { chromiumSwitches, isAllowedNavigation, isAllowedPermission, isAllowedRequest } from './networkPolicy'

const lockSession = (target: Session) => {
  target.webRequest.onBeforeRequest((details, callback) => {
    const allowed = isAllowedRequest(details.url)
    if (!allowed) console.warn(`[network] blocked ${details.resourceType} request to ${details.url}`)
    callback({ cancel: !allowed })
  })
  target.setPermissionRequestHandler((_contents, permission, callback) => callback(isAllowedPermission(permission)))
  target.setPermissionCheckHandler((_contents, permission) => isAllowedPermission(permission))
  target.setDevicePermissionHandler(() => false)
  // Electron downloads the dictionary of the system language from a Google server when a session starts, even if the
  // spell checker is off. Without a language there is nothing to download.
  target.setSpellCheckerLanguages([])
  target.setSpellCheckerEnabled(false)
}

const lockWebContents = (contents: WebContents, appUrl: string) => {
  contents.setWebRTCIPHandlingPolicy('disable_non_proxied_udp')
  // The IDE never opens windows itself, new ones only come from createWindow()
  contents.setWindowOpenHandler(({ url }) => {
    console.warn(`[network] blocked new window for ${url}`)
    return { action: 'deny' }
  })
  contents.on('will-attach-webview', (event) => event.preventDefault())

  const guard = (event: { preventDefault: () => void, url: string, isMainFrame: boolean }) => {
    if (isAllowedNavigation(event.url, appUrl, event.isMainFrame)) return
    console.warn(`[network] blocked navigation to ${event.url}`)
    event.preventDefault()
  }
  contents.on('will-frame-navigate', guard)
  contents.on('will-redirect', guard)
}

/**
 * Confines the app to its own files and local addresses, see networkPolicy.ts.
 * Has to run before the app is ready, so that no session or window exists without the lock.
 */
export const lockNetwork = (appUrl: string) => {
  for (const [name, value] of chromiumSwitches()) app.commandLine.appendSwitch(name, value)
  app.on('session-created', lockSession)
  app.on('web-contents-created', (_event, contents) => lockWebContents(contents, appUrl))
  app.once('ready', () => {
    lockSession(session.defaultSession)
    app.configureHostResolver({ secureDnsMode: 'off', enableBuiltInResolver: false })
  })
}
