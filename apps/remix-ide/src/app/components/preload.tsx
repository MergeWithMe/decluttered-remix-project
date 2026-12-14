import { RemixApp } from '@remix-ui/app'
import React, { useState, useEffect, useRef } from 'react'
import * as packageJson from '../../../../../package.json'
import * as remixDesktopPackageJson from '../../../../../apps/remixdesktop/package.json'
import { fileSystem, fileSystems } from '../files/fileSystem'
import { indexedDBFileSystem } from '../files/filesystems/indexedDB'
import { localStorageFS } from '../files/filesystems/localStorage'
import { fileSystemUtility } from '../files/filesystems/fileSystemUtility'
import './styles/preload.css'
import isElectron from 'is-electron'

interface PreloadProps {
  root: any;
}

function isPreloadDebugEnabled(): boolean {
  try {
    return localStorage.getItem('remix-preload-debug') === 'true' || localStorage.getItem('remix-storage-debug') === 'true'
  } catch {
    return false
  }
}

function logPreload(...args: any[]): void {
  if (isPreloadDebugEnabled()) console.log(...args)
}

export const Preload = (props: PreloadProps) => {
  const [supported, setSupported] = useState<boolean>(true)
  const [error, setError] = useState<boolean>(false)
  const [showDownloader, setShowDownloader] = useState<boolean>(false)
  const remixFileSystems = useRef<fileSystems>(new fileSystems())
  const remixIndexedDB = useRef<fileSystem>(new indexedDBFileSystem())
  const localStorageFileSystem = useRef<fileSystem>(new localStorageFS())
  const version = isElectron() ? remixDesktopPackageJson.version : packageJson.version

  async function loadAppComponent() {
    try {
      const { default: App } = await import('../../app')
      const app = new App()
      await app.run()
      props.root.render(<RemixApp app={app} />)
    } catch (err) {
      console.error('Error loading Remix:', err)
      setError(true)
    }
  }

  const downloadBackup = async () => {
    setShowDownloader(false)
    const fsUtility = new fileSystemUtility()
    await fsUtility.downloadBackup(remixFileSystems.current.fileSystems['localstorage'])
    await migrateAndLoad()
  }

  const migrateAndLoad = async () => {
    setShowDownloader(false)
    const fsUtility = new fileSystemUtility()
    await fsUtility.migrate(localStorageFileSystem.current, remixIndexedDB.current)
    await setFileSystems()
  }

  const setFileSystems = async () => {
    const fsLoaded = await remixFileSystems.current.setFileSystem([
      remixIndexedDB.current,
      localStorageFileSystem.current
    ])
    if (fsLoaded) {
      logPreload(fsLoaded.name + ' activated')
      loadAppComponent()
    } else {
      setSupported(false)
    }
  }

  useEffect(() => {
    // Remove pre-splash as soon as React preloader mounts
    try {
      const splash = document.getElementById('pre-splash')
      if (splash && splash.parentNode) splash.parentNode.removeChild(splash)
    } catch (_) { /* noop */ }

    if (isElectron()) {
      loadAppComponent()
      return
    }

    async function loadStorage() {
      await remixFileSystems.current.addFileSystem(remixIndexedDB.current)
      await remixFileSystems.current.addFileSystem(localStorageFileSystem.current)
      remixIndexedDB.current.loaded && (await remixIndexedDB.current.checkWorkspaces())
      localStorageFileSystem.current.loaded && (await localStorageFileSystem.current.checkWorkspaces())

      remixIndexedDB.current.loaded && (remixIndexedDB.current.hasWorkSpaces || !localStorageFileSystem.current.hasWorkSpaces ? await setFileSystems() : setShowDownloader(true))
      !remixIndexedDB.current.loaded && (await setFileSystems())
    }
    loadStorage()
  }, [])

  return (
    <>
      <div className="preload-container" >
        <div className="preload-main">
          <div className="preload-logo text-center">
            <img src="assets/img/remix-logo-blue.png" alt="Remix logo" width="64" height="64" />
            <div className="preload-title">Remix Local</div>
            <div className="preload-sub"><span className="version">v{version}</span></div>
          </div>
          {!supported ? (
            <div className="preload-info-container alert alert-warning">
              Your browser does not support any of the filesystems required by Remix. Either change the settings in your browser or use a supported browser.
            </div>
          ) : null}
          {error ? (
            <div className="preload-info-container alert alert-danger text-start">
              An unknown error has occurred while loading the application.
              <br></br>
              Doing a hard refresh might fix this issue:<br></br>
              <div className="pt-2">
                Windows:<br></br>- Chrome: CTRL + F5 or CTRL + Reload Button
                <br></br>- Firefox: CTRL + SHIFT + R or CTRL + F5<br></br>
              </div>
              <div className="pt-2">
                MacOS:<br></br>- Chrome & FireFox: CMD + SHIFT + R or SHIFT + Reload Button<br></br>
              </div>
              <div className="pt-2">
                Linux:<br></br>- Chrome & FireFox: CTRL + SHIFT + R<br></br>
              </div>
            </div>
          ) : null}
          {showDownloader ? (
            <div className="preload-info-container alert alert-info">
              This app will be updated now. Please download a backup of your files now to make sure you don't lose your work.
              <br></br>
              You don't need to do anything else, your files will be available when the app loads.
              <div
                onClick={async () => {
                  await downloadBackup()
                }}
                data-id="downloadbackup-btn"
                className="btn btn-primary mt-1"
              >
                download backup
              </div>
              <div
                onClick={async () => {
                  await migrateAndLoad()
                }}
                data-id="skipbackup-btn"
                className="btn btn-primary mt-1"
              >
                skip backup
              </div>
            </div>
          ) : null}
          {supported && !error && !showDownloader ? (
            <div className='text-center' style={{ marginTop: '16px' }}>
              <div className="pre-splash-spinner" role="progressbar" aria-label="Loading"></div>
            </div>
          ) : null}
        </div>
      </div>
    </>
  )
}

