#!/usr/bin/env node
/*
 * Runs the unit tests from source, no build needed:
 *
 *   yarn test                  all suites
 *   yarn test remix-lib ...    only the named ones
 */
const { spawnSync } = require('child_process')
const fs = require('fs')
const path = require('path')
const tar = require('tar')
const { VENDOR, PACKAGE_MANIFEST, readJson, packageFile } = require('./fetch-vendor')

const ROOT = path.join(__dirname, '..')
const bin = (name) => path.join(ROOT, 'node_modules/.bin', name)

// library -> runner and test files
const SUITES = {
  'remix-analyzer': ['tape', './test/tests.ts'],
  'remix-astwalker': ['tape', './tests/*.ts'],
  'remix-core-plugin': ['tape', './test/*.ts'],
  'remix-debug': ['tape', './test/tests.ts'],
  'remix-lib': ['tape', './test/tests.ts'],
  'remix-simulator': ['mocha', './test/*.ts'],
  'remix-tests': ['mocha', './tests/**/*.spec.ts'],
  'remix-ws-templates': ['mocha', './test/*.ts']
}

const selected = process.argv.slice(2)
const unknown = selected.filter((name) => !SUITES[name])
if (unknown.length) throw new Error(`no tests for ${unknown.join(', ')}`)

// the contracts tested by remix-tests log with hardhat/console.sol, which is only available as bundled package
const hardhat = path.join(ROOT, 'libs/remix-tests/node_modules/hardhat')
if (!fs.existsSync(path.join(hardhat, 'console.sol'))) {
  fs.mkdirSync(hardhat, { recursive: true })
  const file = packageFile(readJson(PACKAGE_MANIFEST).packages.find(({ name }) => name === 'hardhat'))
  tar.extract({ file: path.join(VENDOR, 'contracts', file), cwd: hardhat, strip: 1, sync: true }, ['package/console.sol'])
}

const failed = (selected.length ? selected : Object.keys(SUITES)).filter((name) => {
  console.log(`\n=== ${name}`)
  const [runner, files] = SUITES[name]
  const timeout = runner === 'mocha' ? ['--timeout', '60000'] : []
  return spawnSync(bin('ts-node'), ['--transpile-only', '--project', path.join(ROOT, 'tsconfig.base.json'), '--require', 'tsconfig-paths/register', bin(runner), ...timeout, files], {
    cwd: path.join(ROOT, 'libs', name),
    stdio: 'inherit'
  }).status !== 0
})

if (failed.length) {
  console.error(`\nfailed: ${failed.join(', ')}`)
  process.exit(1)
}
