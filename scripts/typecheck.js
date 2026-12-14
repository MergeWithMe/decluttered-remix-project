#!/usr/bin/env node
/*
 * Type checks every app and library. The builds use Babel, which doesn't check types.
 *
 *   yarn typecheck                        everything
 *   yarn typecheck remix-ide remix-lib    only the named projects
 */
const { spawnSync } = require('child_process')
const fs = require('fs')
const path = require('path')

const ROOT = path.join(__dirname, '..')

// apps/remix-ide includes the sources of libs/remix-ui
const projects = ['apps', 'libs'].flatMap((folder) => fs.readdirSync(path.join(ROOT, folder)).flatMap((name) => {
  const config = ['tsconfig.app.json', 'tsconfig.lib.json', 'tsconfig.json'].find((file) => fs.existsSync(path.join(ROOT, folder, name, file)))
  return config ? [{ name, config: path.join(folder, name, config) }] : []
}))

const selected = process.argv.slice(2)
const unknown = selected.filter((name) => !projects.some((project) => project.name === name))
if (unknown.length) throw new Error(`no project named ${unknown.join(', ')}`)

const failed = projects.filter(({ name }) => !selected.length || selected.includes(name)).filter(({ name, config }) => {
  // the libraries are read from source here, so files outside of the project's own root are fine
  const { status } = spawnSync(path.join(ROOT, 'node_modules/.bin/tsc'), ['--noEmit', '--rootDir', ROOT, '--project', config], { cwd: ROOT, stdio: 'inherit' })
  console.log(`${status === 0 ? 'ok  ' : 'FAIL'} ${name}`)
  return status !== 0
})

if (failed.length) process.exit(1)
