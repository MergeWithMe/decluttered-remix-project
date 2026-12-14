/* eslint-disable @nrwl/nx/enforce-module-boundaries */
import { Topbar } from 'apps/remix-ide/src/app/components/top-bar'
import { createContext } from 'react'

export const TopbarContext = createContext<{
  plugin: Topbar,
  modal:(title: string, message: string | JSX.Element, okLabel: string, okFn: () => void, cancelLabel?: string, cancelFn?: () => void) => void,
  recentFolders: string[],
  openRecentFolder: (path: string) => Promise<void>,
  openRecentFolderInNewWindow: (path: string) => Promise<void>,
  removeRecentFolder: (path: string) => Promise<void>,
  revealRecentFolderInExplorer: (path: string) => Promise<void>
    }>(null)
