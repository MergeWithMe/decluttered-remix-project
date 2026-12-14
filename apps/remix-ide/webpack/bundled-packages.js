/*
 * npm packages that are shipped as plain files, because the app never downloads anything:
 * - Solidity packages that contracts can import (assets/contracts, read by the contentImport plugin)
 * - type definitions for the packages available to scripts (assets/types, read by the editor)
 */
const fs = require('fs')
const path = require('path')
const tar = require('tar')
const ts = require('typescript')
const { VENDOR, PACKAGE_MANIFEST, readJson, packageFile } = require('../../../scripts/fetch-vendor')

const nodeModules = path.join(__dirname, '../../../node_modules')

// keep in sync with the packages in apps/script-runner/src/main.ts
const TYPED_PACKAGES = {
  'bn.js': ['bn.js'],
  chai: ['chai'],
  ethers: ['ethers'],
  'ethers-v5': ['ethers-v5'],
  viem: ['viem', 'viem/accounts', 'viem/chains'],
  web3: ['web3']
}

const readPackage = (name) => JSON.parse(fs.readFileSync(path.join(nodeModules, name, 'package.json'), 'utf8'))

// sources that a contract would import, not the package's own tests and samples
const isImportable = (name, file) => name === 'hardhat' ? file === 'console.sol' : file.endsWith('.sol') && !/(^|\/)tests?\/|\.t\.sol$/.test(file)

/** @returns {{ index: Record<string, Record<string, string[]>>, files: Record<string, Buffer> }} */
const collectContracts = () => {
  const index = {}
  const files = {}
  for (const pkg of readJson(PACKAGE_MANIFEST).packages) {
    const sources = []
    tar.list({
      file: path.join(VENDOR, 'contracts', packageFile(pkg)),
      sync: true,
      onentry: (entry) => {
        const file = entry.path.replace(/^package\//, '')
        if (entry.type !== 'File' || !isImportable(pkg.name, file)) return
        const chunks = []
        sources.push(file)
        entry.on('data', (chunk) => chunks.push(chunk))
        entry.on('end', () => { files[`${pkg.name}@${pkg.version}/${file}`] = Buffer.concat(chunks) })
      }
    })
    if (!sources.length) throw new Error(`No Solidity files found in ${pkg.name}@${pkg.version}`)
    index[pkg.name] = { ...index[pkg.name], [pkg.version]: sources.sort() }
  }
  return { index, files }
}

/** @returns {Record<string, string>} path below node_modules -> content of everything the package's types need */
const collectTypes = (folder, entries) => {
  const options = { module: ts.ModuleKind.CommonJS, moduleResolution: ts.ModuleResolutionKind.Node10, target: ts.ScriptTarget.ES2022, types: [], skipLibCheck: true }
  const roots = entries.map((entry) => {
    const { resolvedModule } = ts.resolveModuleName(entry, path.join(nodeModules, '../index.ts'), options, ts.sys)
    if (!resolvedModule || !/\.d\.[cm]?ts$/.test(resolvedModule.resolvedFileName)) throw new Error(`No type definitions found for ${entry}`)
    return resolvedModule.resolvedFileName
  })
  const { name } = readPackage(folder)
  const files = {}
  const add = (file) => {
    // an alias is imported by the name of the original package
    const location = path.relative(nodeModules, file).split(path.sep).join('/')
    files[location.startsWith(`${folder}/`) ? name + location.slice(folder.length) : location] = fs.readFileSync(file, 'utf8')
  }
  const packages = new Set()
  for (const source of ts.createProgram(roots, options).getSourceFiles()) {
    if (!source.fileName.startsWith(nodeModules) || /\/node_modules\/(typescript\/lib|@types\/node|undici-types)\//.test(source.fileName)) continue
    add(source.fileName)
    packages.add(/.*\/node_modules\/(@[^/]+\/)?[^/]+/.exec(source.fileName)[0])
  }
  // subpaths such as viem/accounts are folders that only hold a package.json pointing to the types
  for (const root of packages) {
    add(path.join(root, 'package.json'))
    for (const entry of fs.readdirSync(root)) {
      const packageJson = path.join(root, entry, 'package.json')
      if (fs.existsSync(packageJson)) add(packageJson)
    }
  }
  return files
}

class BundledPackagesPlugin {
  apply (compiler) {
    const { Compilation, sources: { RawSource } } = compiler.webpack
    let assets
    compiler.hooks.thisCompilation.tap('BundledPackagesPlugin', (compilation) => {
      compilation.hooks.processAssets.tap({ name: 'BundledPackagesPlugin', stage: Compilation.PROCESS_ASSETS_STAGE_ADDITIONAL }, () => {
        if (!assets) {
          const { index, files } = collectContracts()
          assets = [
            ['assets/contracts/index.json', new RawSource(JSON.stringify(index))],
            ...Object.entries(files).map(([file, content]) => [`assets/contracts/${file}`, new RawSource(content)]),
            ...Object.entries(TYPED_PACKAGES).map(([name, entries]) => [`assets/types/${name}.json`, new RawSource(JSON.stringify(collectTypes(name, entries)))])
          ]
        }
        for (const [name, source] of assets) compilation.emitAsset(name, source, { minimized: true })
      })
    })
  }
}

module.exports = { BundledPackagesPlugin, collectContracts, collectTypes }
