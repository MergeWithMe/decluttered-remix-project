import { app, protocol } from 'electron'
import fs from 'fs/promises'
import path from 'path'
import { APP_SCHEME, BUNDLED_APP_URL, isSameOrigin } from './networkPolicy'
import { contentType, resolveBundledFile, widenConnectSrc } from './bundledFiles'

const useDevServer = !app.isPackaged && process.env.NODE_ENV === 'development'

/** `yarn start:dev` loads the web IDE from `yarn serve`, everything else uses the bundled web build. */
export const appUrl = useDevServer ? 'http://localhost:8080/' : BUNDLED_APP_URL

const bundledAppDir = path.join(__dirname, 'remix-ide')

const notFound = (url: string) => new Response(
  `${url} is not part of this build. If nothing loads at all, run "yarn build:desktop" in the repository root first.`,
  { status: 404, headers: { 'content-type': 'text/plain; charset=utf-8' } }
)

const serveBundledFile = async (request: Request): Promise<Response> => {
  const file = isSameOrigin(request.url, BUNDLED_APP_URL) ? resolveBundledFile(bundledAppDir, request.url) : null
  if (!file) return notFound(request.url)
  try {
    const content = await fs.readFile(file)
    const body = file.endsWith('.html') ? widenConnectSrc(content.toString('utf8')) : content
    return new Response(body, { headers: { 'content-type': contentType(file) } })
  } catch {
    return notFound(request.url)
  }
}

/**
 * Serves the bundled web build as app://remix-local/. Unlike file:// this gives the page a real origin,
 * so fetch, workers, storage and the CSP behave like on the web. Has to run before the app is ready.
 */
export const registerAppProtocol = () => {
  protocol.registerSchemesAsPrivileged([{
    scheme: APP_SCHEME,
    privileges: { standard: true, secure: true, supportFetchAPI: true, stream: true }
  }])
  app.once('ready', () => protocol.handle(APP_SCHEME, serveBundledFile))
}
