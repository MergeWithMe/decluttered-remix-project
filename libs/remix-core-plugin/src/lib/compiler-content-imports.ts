'use strict'
import { Plugin } from '@remixproject/engine'
import { rcompare, satisfies } from 'semver'

const profile = {
  name: 'contentImport',
  displayName: 'content import',
  version: '0.0.1',
  methods: ['resolveAndSave', 'resolvePath']
}

const BUNDLE_FOLDER = 'assets/contracts'
const DEPS_FOLDER = '.deps/npm'
const TEST_LIBS = ['remix_tests.sol', 'remix_accounts.sol']

/** package name -> version -> files, written by the build */
export type BundledContracts = Record<string, Record<string, string[]>>

const isRemote = (path: string) => /^([a-z][a-z0-9+.-]*:|github\/|\/\/)/i.test(path)

const splitPackagePath = (path: string) => {
  const match = /^(?:node_modules\/)?((?:@[^/]+\/)?[^/@]+)(?:@([^/]+))?\/(.+)$/.exec(path)
  return match && { name: match[1], range: match[2], file: match[3] }
}

/**
 * Find a source in the bundled packages. The version comes from the import path (`pkg@4.9.6/..`), else from
 * the workspace's package.json, else the newest one is used.
 * @returns path below the bundle folder, or null if the package is not bundled
 */
export const findBundledContract = (bundle: BundledContracts, path: string, workspaceDependencies: Record<string, string> = {}): string | null => {
  const parts = splitPackagePath(path)
  if (!parts || !Object.prototype.hasOwnProperty.call(bundle, parts.name)) return null
  const { name, file } = parts
  const range = parts.range || workspaceDependencies[name] || '*'
  const versions = Object.keys(bundle[name]).sort(rcompare)
  const version = versions.find((version) => range === 'latest' || satisfies(version, range, { includePrerelease: true }))
  if (!version) throw new Error(`${name}@${range} is not bundled, only ${versions.join(', ')}. Put the package into the node_modules folder of the workspace to use another version.`)
  return bundle[name][version].includes(file) ? `${name}@${version}/${file}` : null
}

/** Resolve an import path to the name solc uses for it: relative to the importing file, remappings applied */
export const toSourceName = (fromFile: string, importPath: string, remappings: string[] = []): string => {
  if (/^\.\.?\//.test(importPath)) {
    const segments = fromFile.split('/').slice(0, -1)
    for (const segment of importPath.split('/')) {
      if (segment === '..') segments.pop()
      else if (segment !== '.') segments.push(segment)
    }
    return segments.join('/')
  }
  let best = { context: '', prefix: '', target: '' }
  for (const remapping of remappings) {
    const match = /^(?:([^:=]*):)?([^=]+)=(.*)$/.exec(remapping.trim())
    if (!match) continue
    const [, context = '', prefix, target] = match
    if (!fromFile.startsWith(context) || !importPath.startsWith(prefix)) continue
    if (context.length > best.context.length || (context.length === best.context.length && prefix.length >= best.prefix.length)) best = { context, prefix, target }
  }
  return best.target + importPath.substring(best.prefix.length)
}

/**
 * Resolves Solidity imports from the workspace, its node_modules folder and the packages bundled with the app.
 */
export class CompilerImports extends Plugin {
  private bundle: Promise<BundledContracts>

  constructor () {
    super(profile)
  }

  /**
    * Get the content of a source. Files of bundled packages are copied to the .deps folder, where the editor and the
    * debugger can open them.
    *
    * @param {String} sourceName - name of the source as requested by the compiler
    * @returns {Promise} - string content
    */
  async resolveAndSave (sourceName: string): Promise<string> {
    if (isRemote(sourceName)) throw new Error(`cannot import "${sourceName}": remote sources are not supported. Add the file to the workspace.`)
    if (TEST_LIBS.includes(sourceName) && !(await this.findInWorkspace(sourceName))) {
      await this.call('solidityUnitTesting', 'createTestLibs')
    }
    const path = await this.findInWorkspace(sourceName)
    if (path) return await this.call('fileManager', 'readFile', path)

    const bundled = await this.findInBundle(sourceName)
    if (!bundled) throw new Error(`cannot import "${sourceName}": not found in the workspace, its node_modules folder or the bundled packages`)
    const content = await this.fetchAsset(bundled).then((response) => response.text())
    await this.call('fileManager', 'setFile', `${DEPS_FOLDER}/${bundled}`, content)
    return content
  }

  /**
    * Get the workspace path of an import or source name
    *
    * @param {String} fromFile - file containing the import
    * @param {String} importPath - path as written in the import, or name of a source
    * @returns {Promise} - the path, or importPath if there is no such file
    */
  async resolvePath (fromFile: string, importPath: string): Promise<string> {
    if (!importPath || isRemote(importPath)) return importPath
    const remappings = await this.readWorkspaceFile('remappings.txt')
    const sourceName = toSourceName(fromFile || '', importPath, remappings.split('\n').filter(Boolean))
    return (await this.findInWorkspace(sourceName)) || importPath
  }

  private async findInWorkspace (sourceName: string): Promise<string | null> {
    const paths = [sourceName, `node_modules/${sourceName}`]
    if (TEST_LIBS.includes(sourceName)) paths.push(`.deps/remix-tests/${sourceName}`)
    const bundled = await this.findInBundle(sourceName).catch((): null => null)
    if (bundled) paths.push(`${DEPS_FOLDER}/${bundled}`)
    paths.push(`${DEPS_FOLDER}/${sourceName}`)
    for (const path of paths) {
      if (await this.call('fileManager', 'exists', path)) return path
    }
    return null
  }

  private async findInBundle (sourceName: string): Promise<string | null> {
    if (!splitPackagePath(sourceName)) return null
    this.bundle = this.bundle || this.fetchAsset('index.json').then((response) => response.json())
    return findBundledContract(await this.bundle, sourceName, await this.workspaceDependencies())
  }

  private async workspaceDependencies (): Promise<Record<string, string>> {
    try {
      const { dependencies, devDependencies } = JSON.parse(await this.readWorkspaceFile('package.json'))
      return { ...devDependencies, ...dependencies }
    } catch (e) {
      return {}
    }
  }

  private async readWorkspaceFile (path: string): Promise<string> {
    return (await this.call('fileManager', 'exists', path)) ? await this.call('fileManager', 'readFile', path) : ''
  }

  private async fetchAsset (path: string): Promise<Response> {
    const response = await fetch(new URL(`${BUNDLE_FOLDER}/${path}`, document.baseURI).href)
    if (!response.ok) throw new Error(`cannot read the bundled file ${path}`)
    return response
  }
}
