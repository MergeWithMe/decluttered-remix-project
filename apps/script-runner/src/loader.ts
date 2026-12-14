import * as ts from 'typescript'
import type { Host } from './host'

type Packages = Record<string, unknown>
type LoadedModule = { exports: any }

const EXTENSIONS = ['', '.ts', '.js', '.json', '/index.ts', '/index.js']
// Babel would turn an async function written here into a normal one
const AsyncFunction = new Function('return async () => undefined')().constructor

const compile = (source: string, path: string): string => ts.transpileModule(source, {
  fileName: path,
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, esModuleInterop: true, allowJs: true }
}).outputText + `\n//# sourceURL=${path}`

const join = (fromFile: string, path: string): string => {
  const segments = path.startsWith('/') ? [] : fromFile.split('/').slice(0, -1)
  for (const segment of path.split('/')) {
    if (segment === '..') segments.pop()
    else if (segment && segment !== '.') segments.push(segment)
  }
  return segments.join('/')
}

/** Loads a script with the workspace files it imports. Everything else has to be one of the given packages. */
export class Loader {
  private files = new Map<string, string>()
  private resolved = new Map<string, string>()
  private modules = new Map<string, LoadedModule>()

  constructor (private host: Host, private packages: Packages) {}

  async run (source: string, path: string) {
    await this.loadImports(source, path)
    const module: LoadedModule = { exports: {} }
    await new AsyncFunction('require', 'module', 'exports', compile(source, path))(this.requireFrom(path), module, module.exports)
  }

  /** Run a line typed into the terminal; the value of an expression is returned */
  async evaluate (source: string) {
    const require = this.requireFrom('')
    try {
      return await new AsyncFunction('require', `return (${source}\n)`)(require)
    } catch (e) {
      if (!(e instanceof SyntaxError)) throw e
      return await new AsyncFunction('require', source)(require)
    }
  }

  private async loadImports (source: string, path: string): Promise<void> {
    for (const { fileName } of ts.preProcessFile(source, true, true).importedFiles) {
      if (!/^\.{0,2}\//.test(fileName)) continue
      const file = await this.findFile(join(path, fileName))
      if (!file) throw new Error(`Cannot find module '${fileName}' imported in ${path}`)
      this.resolved.set(join(path, fileName), file)
      if (this.files.has(file)) continue
      const content: string = await this.host.call('fileManager', 'readFile', file)
      this.files.set(file, content)
      if (!file.endsWith('.json')) await this.loadImports(content, file)
    }
  }

  private async findFile (path: string): Promise<string | undefined> {
    for (const extension of EXTENSIONS) {
      const file = path + extension
      if (await this.host.call('fileManager', 'exists', file) && await this.host.call('fileManager', 'isFile', file)) return file
    }
  }

  private requireFrom (path: string) {
    return (name: string) => {
      if (Object.prototype.hasOwnProperty.call(this.packages, name)) return this.packages[name]
      const file = this.resolved.get(join(path, name))
      if (!file) throw new Error(`Cannot find module '${name}'. Scripts can import files of the workspace and ${Object.keys(this.packages).join(', ')}.`)
      return this.load(file)
    }
  }

  private load (file: string) {
    const loaded = this.modules.get(file)
    if (loaded) return loaded.exports
    const source = this.files.get(file) as string
    const module: LoadedModule = { exports: {} }
    this.modules.set(file, module)
    if (file.endsWith('.json')) module.exports = JSON.parse(source)
    else new Function('require', 'module', 'exports', compile(source, file))(this.requireFrom(file), module, module.exports)
    return module.exports
  }
}
