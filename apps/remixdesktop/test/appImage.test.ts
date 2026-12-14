import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { after, beforeEach, describe, it } from 'node:test'
import { registerAppImage } from '../src/lib/menuEntry'
import { systemEnv } from '../src/lib/systemEnv'

const folder = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'remix-appimage-')))
const APPDIR = path.join(folder, 'mount')
const executable = path.join(APPDIR, 'remix-local')
const XDG_DATA_HOME = path.join(folder, 'data home')
const entryFile = path.join(XDG_DATA_HOME, 'applications/remix-local-appimage.desktop')
const icon = path.join(XDG_DATA_HOME, 'icons/hicolor/512x512/apps/remix-local.png')

describe('menu entry of the AppImage', () => {
  beforeEach(() => {
    fs.rmSync(XDG_DATA_HOME, { recursive: true, force: true })
    fs.mkdirSync(APPDIR, { recursive: true })
    fs.writeFileSync(path.join(APPDIR, 'remix-local.desktop'), '[Desktop Entry]\nName=Remix Local\nExec=AppRun %U\nIcon=remix-local\n')
    fs.writeFileSync(path.join(APPDIR, 'remix-local.png'), 'icon')
  })
  after(() => fs.rmSync(folder, { recursive: true }))

  it('points to the AppImage', () => {
    registerAppImage({ APPIMAGE: '/apps/Remix.AppImage', APPDIR, XDG_DATA_HOME }, executable)
    assert.equal(fs.readFileSync(entryFile, 'utf8'), `[Desktop Entry]\nName=Remix Local\nTryExec=/apps/Remix.AppImage\nExec="/apps/Remix.AppImage" %U\nIcon=${icon}\n`)
    assert.equal(fs.readFileSync(icon, 'utf8'), 'icon')
  })
  it('follows a moved AppImage', () => {
    for (const APPIMAGE of ['/old/Remix.AppImage', '/new/Remix.AppImage']) registerAppImage({ APPIMAGE, APPDIR, XDG_DATA_HOME }, executable)
    const entry = fs.readFileSync(entryFile, 'utf8')
    assert.ok(entry.includes('Exec="/new/Remix.AppImage" %U') && !entry.includes('/old/'))
  })
  it('escapes the path', () => {
    registerAppImage({ APPIMAGE: '/my apps/100% $a\\b\nExec=evil', APPDIR, XDG_DATA_HOME }, executable)
    const entry = fs.readFileSync(entryFile, 'utf8')
    assert.ok(entry.includes('\nTryExec=/my apps/100% $a\\\\b\\nExec=evil\n'))
    assert.ok(entry.includes('\nExec="/my apps/100%% \\\\$a\\\\\\\\b\\nExec=evil" %U\n'))
  })
  it('ignores the variables of another AppImage and installed versions', () => {
    registerAppImage({ APPIMAGE: '/apps/Other.AppImage', APPDIR, XDG_DATA_HOME }, '/opt/Remix Local/remix-local')
    registerAppImage({ XDG_DATA_HOME }, executable)
    assert.ok(!fs.existsSync(XDG_DATA_HOME))
  })
})

describe('environment of other programs', () => {
  it('is free of what the AppImage adds', () => {
    assert.deepEqual(systemEnv({
      APPDIR: '/tmp/.mount_x',
      APPIMAGE: '/apps/Remix.AppImage',
      ARGV0: './Remix.AppImage',
      OWD: '/home',
      HOME: '/home',
      PATH: '/tmp/.mount_x:/tmp/.mount_x/usr/sbin:/tmp/.mount_xy:/usr/bin',
      LD_LIBRARY_PATH: '/tmp/.mount_x/usr/lib'
    }), { HOME: '/home', PATH: '/tmp/.mount_xy:/usr/bin' })
  })
  it('is unchanged otherwise', () => {
    assert.deepEqual(systemEnv({ PATH: '/usr/bin', LD_LIBRARY_PATH: '/opt/lib' }), { PATH: '/usr/bin', LD_LIBRARY_PATH: '/opt/lib' })
  })
})
