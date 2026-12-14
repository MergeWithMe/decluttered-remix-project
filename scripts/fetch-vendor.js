#!/usr/bin/env node
/*
 * Fills the vendor folder with the Solidity compilers and Solidity packages that get bundled with the app.
 * This is the only script that downloads anything, and it only runs by hand:
 *
 *   yarn vendor:fetch            download what is missing, verified against the manifest.json files
 *   yarn vendor:fetch --check    verify the files on disk, no network
 *   yarn vendor:fetch --update   add new compiler releases from binaries.soliditylang.org to the manifest first
 */
const { createHash } = require('crypto')
const fs = require('fs')
const path = require('path')
const semver = require('semver')

const COMPILER_SOURCE = 'https://binaries.soliditylang.org/wasm'
const PACKAGE_SOURCE = 'https://registry.npmjs.org'
const VENDOR = path.join(__dirname, '../vendor')
const COMPILER_MANIFEST = path.join(VENDOR, 'solc/manifest.json')
const PACKAGE_MANIFEST = path.join(VENDOR, 'contracts/manifest.json')

const readJson = (file) => JSON.parse(fs.readFileSync(file, 'utf8'))

/** @returns {string} file name of a package in vendor/contracts */
const packageFile = ({ name, version }) => `${name.replace('@', '').replace('/', '-')}-${version}.tgz`

/** Everything that belongs into the vendor folder: { file, url, isValid(buffer) } */
const listArtifacts = () => [
  ...readJson(COMPILER_MANIFEST).builds.map((build) => ({
    file: path.join('solc', build.path),
    url: `${COMPILER_SOURCE}/${encodeURIComponent(build.path)}`,
    isValid: (buffer) => `0x${createHash('sha256').update(buffer).digest('hex')}` === build.sha256
  })),
  ...readJson(PACKAGE_MANIFEST).packages.map((pkg) => ({
    file: path.join('contracts', packageFile(pkg)),
    url: `${PACKAGE_SOURCE}/${pkg.name}/-/${pkg.name.split('/').pop()}-${pkg.version}.tgz`,
    isValid: (buffer) => `sha512-${createHash('sha512').update(buffer).digest('base64')}` === pkg.integrity
  }))
]

const isOnDisk = ({ file, isValid }) => {
  const location = path.join(VENDOR, file)
  return fs.existsSync(location) && isValid(fs.readFileSync(location))
}

const download = async (url) => {
  const response = await fetch(url)
  if (!response.ok) throw new Error(`${url}: HTTP ${response.status}`)
  return Buffer.from(await response.arrayBuffer())
}

// every release since 0.8.0, and the last one of each older minor version
const wantedCompilers = (builds) => {
  const releases = builds.filter((build) => !build.prerelease)
  const lastOf = (range) => releases.filter((build) => semver.satisfies(build.version, range)).sort((a, b) => semver.rcompare(a.version, b.version))[0]
  return [
    ...releases.filter((build) => semver.gte(build.version, '0.8.0')),
    ...['0.7.x', '0.6.x', '0.5.x', '0.4.x'].map(lastOf)
  ].sort((a, b) => semver.rcompare(a.version, b.version))
}

const updateCompilers = async () => {
  const known = new Map(readJson(COMPILER_MANIFEST).builds.map((build) => [build.path, build.sha256]))
  const builds = wantedCompilers(JSON.parse(await download(`${COMPILER_SOURCE}/list.json`)).builds).map(({ path, version, longVersion, sha256 }) => {
    if (known.has(path) && known.get(path) !== sha256) throw new Error(`${path}: the published checksum differs from the pinned one`)
    return { path, version, longVersion, sha256 }
  })
  fs.writeFileSync(COMPILER_MANIFEST, JSON.stringify({ builds }, null, 2) + '\n')
}

const main = async () => {
  if (process.argv.includes('--update')) await updateCompilers()
  const artifacts = listArtifacts()
  const missing = artifacts.filter((artifact) => !isOnDisk(artifact))
  if (process.argv.includes('--check')) {
    if (missing.length) throw new Error(`missing or damaged: ${missing.map(({ file }) => file).join(', ')}`)
    return console.log(`${artifacts.length} files verified`)
  }
  for (const { file, url, isValid } of missing) {
    const buffer = await download(url)
    if (!isValid(buffer)) throw new Error(`${file}: checksum mismatch, file discarded`)
    fs.writeFileSync(path.join(VENDOR, file), buffer)
    console.log(`${file} (${(buffer.length / 1e6).toFixed(1)} MB)`)
  }
  console.log(`${artifacts.length} files ready in vendor`)
}

if (require.main === module) {
  main().catch((error) => {
    console.error(error.message)
    process.exit(1)
  })
}

module.exports = { VENDOR, COMPILER_MANIFEST, PACKAGE_MANIFEST, readJson, packageFile, listArtifacts, isOnDisk }
