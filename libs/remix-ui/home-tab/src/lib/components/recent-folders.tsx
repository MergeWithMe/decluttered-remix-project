import React, { useEffect, useState } from 'react'
import { FormattedMessage } from 'react-intl'
import { CustomTooltip } from '@remix-ui/helper'

const COLLAPSED_COUNT = 5

export const RecentFolders = ({ plugin }: { plugin: any }) => {
  const [folders, setFolders] = useState<string[]>([])
  const [loading, setLoading] = useState<string>('')
  const [showAll, setShowAll] = useState<boolean>(false)

  useEffect(() => {
    plugin.call('fs', 'getRecentFolders')
      .then((recentFolders: string[]) => setFolders(recentFolders || []))
      .catch((error) => console.error('Error loading recent folders:', error))
  }, [])

  const open = async (path: string) => {
    setLoading(path)
    try {
      await plugin.call('fs', 'openFolderInSameWindow', path)
    } catch (error) {
      console.error('Error opening recent folder:', error)
    }
    setLoading('')
  }

  const openInNewWindow = (path: string) => plugin.call('fs', 'openFolder', path)

  const reveal = (path: string) => plugin.call('fs', 'revealInExplorer', { path: [path]}, true)

  const remove = async (path: string) => {
    await plugin.call('fs', 'removeRecentFolder', path)
    setFolders((current) => current.filter((folder) => folder !== path))
  }

  if (!folders.length) return null

  return (
    <div className="ht-section pb-0" data-id="homeTabRecentFolders">
      <div className="ht-section-header">
        <span className="ht-section-title"><FormattedMessage id="home.recentWorkspaces" /></span>
      </div>
      <div className="d-flex flex-column">
        {folders.slice(0, showAll ? folders.length : COLLAPSED_COUNT).map((path) => (
          <div className="d-flex align-items-center" key={path}>
            <button className="ht-row ht-row-compact flex-grow-1" title={path} onClick={() => open(path)}>
              <span className="ht-row-icon"><i className={loading === path ? 'fad fa-spinner fa-spin' : 'fas fa-folder-tree'}></i></span>
              <span className="ht-row-text"><strong>{path.split('/').pop() || path}</strong></span>
            </button>
            <CustomTooltip tooltipText="Open in new window" placement="top">
              <i className="fas fa-clone me-2 cursor-pointer" onClick={() => openInNewWindow(path)}></i>
            </CustomTooltip>
            <CustomTooltip tooltipText="Show in folder" placement="top">
              <i className="fas fa-eye me-2 cursor-pointer" onClick={() => reveal(path)}></i>
            </CustomTooltip>
            <CustomTooltip tooltipText="Remove from recents" placement="top">
              <i className="fas fa-times me-2 cursor-pointer" onClick={() => remove(path)}></i>
            </CustomTooltip>
          </div>
        ))}
        {folders.length > COLLAPSED_COUNT && (
          <button className="btn btn-sm text-secondary" onClick={() => setShowAll(!showAll)}>
            <i className={`fas ${showAll ? 'fa-chevron-up' : 'fa-chevron-down'} me-1`}></i>
            {showAll ? 'Show less' : `Show more (${folders.length - COLLAPSED_COUNT} more)`}
          </button>
        )}
      </div>
    </div>
  )
}
