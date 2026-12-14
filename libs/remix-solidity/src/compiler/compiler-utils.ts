/* global Worker */

/** Folder of the bundled compilers, relative to the page. The build fills it from vendor/solc. */
export const SOLC_FOLDER = 'assets/js/soljson'

/**
 * Returns the URL of a bundled compiler
 * @param version version of the compiler, with or without the 'soljson-v' prefix and the .js postfix
 */
export function urlFromVersion (version: string): string {
  version = version.replace('.Emscripten.clang', '')
  if (!version.startsWith('soljson-v')) version = 'soljson-v' + version
  if (!version.endsWith('.js')) version = version + '.js'
  if (!/^soljson-v[0-9A-Za-z.+-]+\.js$/.test(version)) throw new Error(`"${version}" is not a compiler version`)
  return new URL(`${SOLC_FOLDER}/${encodeURIComponent(version)}`, document.baseURI).href
}

/**
 * Workers cannot load scripts from "file:" URLs.
 */
export function canUseWorker (): boolean {
  return document ? document.location.protocol !== 'file:' && Worker !== undefined : false
}
