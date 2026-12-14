/* global describe, it */
import * as assert from 'assert'
import * as fs from 'fs'
import * as path from 'path'
import * as semver from 'semver'
import { erc20, erc721, erc1155 } from '@openzeppelin/wizard'
import wrapper from 'solc/wrapper'
// eslint-disable-next-line @nrwl/nx/enforce-module-boundaries
import { collectContracts } from '../../../apps/remix-ide/webpack/bundled-packages'
import { VENDOR, COMPILER_MANIFEST, readJson } from '../../../scripts/fetch-vendor'

const TEMPLATES = path.join(__dirname, '../src/templates')

const build = readJson(COMPILER_MANIFEST).builds
  .filter(({ version }) => version.startsWith('0.8.'))
  .sort((a, b) => semver.rcompare(a.version, b.version))[0]
const { index, files } = collectContracts()
const packages = Object.keys(index).map((name) => ({ name, version: Object.keys(index[name]).sort(semver.rcompare)[0] }))

/** Reads from the newest version of a bundled package, as the app does */
const readImport = (url: string) => {
  const { name, version } = packages.find(({ name }) => url.startsWith(`${name}/`)) || {}
  const content = files[`${name}@${version}${url.slice(name?.length)}`]
  return content ? { contents: content.toString() } : { error: `${url} is not bundled` }
}

const listSources = (folder: string): string[] => fs.readdirSync(folder, { withFileTypes: true }).flatMap((entry) => {
  const location = path.join(folder, entry.name)
  if (entry.isDirectory()) return listSources(location)
  // remix_tests.sol, which the tests import, is injected by the unit testing plugin
  return location.endsWith('.sol') && !location.endsWith('_test.sol') ? [location] : []
})

describe(`Templates with the bundled packages and solc ${build.version}`, function () {
  this.timeout(60000)
  let solc

  const assertCompiles = (sources: Record<string, string>) => {
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    if (!solc) solc = wrapper(require(path.join(VENDOR, 'solc', build.path)))
    const input = {
      language: 'Solidity',
      sources: Object.fromEntries(Object.entries(sources).map(([file, content]) => [file, { content }])),
      settings: { outputSelection: { '*': { '*': ['evm.bytecode.object']} } }
    }
    const { errors = []} = JSON.parse(solc.compile(JSON.stringify(input), { import: readImport }))
    assert.deepEqual(errors.filter(({ severity }) => severity === 'error').map(({ formattedMessage }) => formattedMessage), [])
  }

  for (const template of fs.readdirSync(TEMPLATES)) {
    const sources = listSources(path.join(TEMPLATES, template))
    if (!sources.length) continue
    it(`should compile ${template}`, () => {
      assertCompiles(Object.fromEntries(sources.map((file) => [path.relative(path.join(TEMPLATES, template), file), fs.readFileSync(file, 'utf8')])))
    })
  }

  for (const [kind, wizard] of Object.entries({ erc20, erc721, erc1155 })) {
    for (const upgradeable of [false, 'transparent', 'uups']) {
      it(`should compile ${kind} of the contract wizard, upgradeable: ${upgradeable}`, () => {
        const options: any = { ...wizard.defaults, mintable: true, burnable: true, pausable: true, access: 'roles', upgradeable }
        assertCompiles({ 'contracts/MyToken.sol': wizard.print(options) })
      })
    }
  }
})
