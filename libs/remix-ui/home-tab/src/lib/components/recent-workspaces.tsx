import React, { useEffect, useState } from 'react'
import { FormattedMessage } from 'react-intl'
import { getTimeAgo } from '@remix-ui/helper'

const MAX_RECENTS = 5

interface RecentWorkspace {
  name: string
  timestamp?: number
}

export const RecentWorkspaces = ({ plugin }: { plugin: any }) => {
  const [recents, setRecents] = useState<RecentWorkspace[]>([])
  const [loading, setLoading] = useState<string>('')

  const loadRecents = async () => {
    const saved = JSON.parse(localStorage.getItem('recentWorkspaces')) || []
    let workspaces: RecentWorkspace[] = saved
      .filter(Boolean)
      .map((workspace) => typeof workspace === 'string' ? { name: workspace } : workspace)
    try {
      // renamed workspaces stay in the saved list under their old name
      const existing = await plugin.call('filePanel', 'getWorkspaces')
      workspaces = workspaces.filter(({ name }) => existing.find((workspace) => workspace.name === name))
    } catch (e) {
      // the file panel is activated after the home tab, its events trigger a reload
    }
    setRecents(workspaces.slice(0, MAX_RECENTS))
  }

  useEffect(() => {
    const events = ['setWorkspace', 'workspaceCreated', 'workspaceDeleted', 'workspaceRenamed']
    events.forEach((event) => plugin.on('filePanel', event, loadRecents))
    loadRecents()
    return () => events.forEach((event) => plugin.off('filePanel', event))
  }, [])

  const open = async (name: string) => {
    setLoading(name)
    try {
      await plugin.call('menuicons', 'select', 'filePanel')
      await plugin.call('filePanel', 'switchToWorkspace', { name, isLocalhost: false })
    } finally {
      setLoading('')
    }
  }

  if (!recents.length) return null

  return (
    <div className="ht-section pb-0" data-id="homeTabRecentWorkspaces">
      <div className="ht-section-header">
        <span className="ht-section-title"><FormattedMessage id="home.recentWorkspaces" /></span>
      </div>
      <div className="d-flex flex-column">
        {recents.map(({ name, timestamp }) => (
          <button className="ht-row ht-row-compact" key={name} data-id={`homeTabRecentWorkspace-${name}`} onClick={() => open(name)}>
            <span className="ht-row-icon"><i className={loading === name ? 'fad fa-spinner fa-spin' : 'fas fa-folder-tree'}></i></span>
            <span className="ht-row-text"><strong>{name}</strong></span>
            {timestamp && <small className="text-secondary">{getTimeAgo(timestamp)}</small>}
          </button>
        ))}
      </div>
    </div>
  )
}
