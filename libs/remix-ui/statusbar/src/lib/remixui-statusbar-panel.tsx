import React from 'react'
import GitStatus from './components/gitStatus'
// eslint-disable-next-line @nrwl/nx/enforce-module-boundaries
import { StatusBar } from 'apps/remix-ide/src/app/components/status-bar'

export interface RemixUIStatusBarProps {
  statusBarPlugin: StatusBar
}

export function RemixUIStatusBar({ statusBarPlugin }: RemixUIStatusBarProps) {
  return (
    <div className="d-flex remixui_statusbar_height flex-row bg-body border-top border-secondary align-items-center" data-id="remixui_status_bottom_bar">
      <div className="remixui_statusbar remixui_statusbar_gitstatus">
        <GitStatus plugin={statusBarPlugin} />
      </div>
    </div>
  )
}
