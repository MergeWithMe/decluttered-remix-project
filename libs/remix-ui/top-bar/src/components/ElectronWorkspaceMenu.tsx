/* eslint-disable @nrwl/nx/enforce-module-boundaries */
import React, { useContext, useState } from 'react'
import { Button, Dropdown } from 'react-bootstrap'
import { TopbarContext } from '../context/topbarContext'
import { appPlatformTypes, platformContext } from '@remix-ui/app'
import { CustomTooltip } from '@remix-ui/helper'
import path from 'path'

interface ElectronWorkspaceMenuProps {
  openFolder: () => Promise<void>
  createWorkspace: () => void
}

export const ElectronWorkspaceMenu: React.FC<ElectronWorkspaceMenuProps> = ({
  openFolder,
  createWorkspace
}) => {
  const [showAllRecent, setShowAllRecent] = useState(false)
  const global = useContext(TopbarContext)
  const platform = useContext(platformContext)

  // Get recent folders methods from context
  const { recentFolders, openRecentFolder, openRecentFolderInNewWindow, removeRecentFolder, revealRecentFolderInExplorer } = global || {}

  // Only render on desktop platform
  if (platform !== appPlatformTypes.desktop) {
    return null
  }

  return (
    <Dropdown.Menu
      style={{ minWidth: '100%' }}
      className="px-2"
      data-id="topbar-custom-dropdown-items"
    >
      {/* Recent Folders Section */}
      {recentFolders && recentFolders.length > 0 && (
        <>
          <div className="px-2 py-1 small text-muted">
            Recent Folders
          </div>
          <div className="recent-folders-section" style={{ maxHeight: '200px', overflowY: 'auto' }}>
            {(showAllRecent ? recentFolders : recentFolders.slice(0, 8)).map((folder, index) => {
              const folderName = path.basename(folder)
              return (
                <div
                  key={index}
                  className="d-flex align-items-center mb-1 px-1 py-1 rounded"
                  style={{
                    cursor: 'pointer'
                  }}
                  onMouseEnter={(e) => {
                    e.currentTarget.style.backgroundColor = 'rgba(0, 123, 255, 0.1)'
                  }}
                  onMouseLeave={(e) => {
                    e.currentTarget.style.backgroundColor = 'transparent'
                  }}
                >
                  <div className="flex-grow-1 d-flex align-items-center">
                    <CustomTooltip
                      placement="top"
                      tooltipId="recent-folder-open-tooltip"
                      tooltipText={`Open ${folder}`}
                    >
                      <Button
                        variant="link"
                        className="flex-grow-1 d-flex align-items-center py-1 px-2 text-start text-truncate"
                        onClick={(e) => {
                          openRecentFolder(folder)
                        }}
                        style={{
                          backgroundColor: 'transparent',
                          color: 'inherit',
                          textDecoration: 'none',
                          border: 'none',
                          boxShadow: 'none'
                        }}
                      >
                        <i className="fas fa-folder me-2"></i>
                        <span className="text-truncate">{folderName}</span>
                      </Button>
                    </CustomTooltip>
                    <CustomTooltip
                      placement="top"
                      tooltipId="recent-folder-new-window-tooltip"
                      tooltipText="Open in new window"
                    >
                      <Button
                        variant="link"
                        size="sm"
                        className="p-1 ms-1 text-muted opacity-75"
                        onClick={(e) => {
                          e.stopPropagation()
                          openRecentFolderInNewWindow(folder)
                        }}
                        style={{ }}
                        onMouseEnter={(e) => {
                          e.currentTarget.style.opacity = '1'
                        }}
                        onMouseLeave={(e) => {
                          e.currentTarget.style.opacity = '0.75'
                        }}
                      >
                        <i className="fas fa-clone"></i>
                      </Button>
                    </CustomTooltip>
                    <CustomTooltip
                      placement="top"
                      tooltipId="recent-folder-reveal-tooltip"
                      tooltipText="Show in Folder"
                    >
                      <Button
                        variant="link"
                        size="sm"
                        className="p-1 ms-1 text-muted opacity-75"
                        onClick={(e) => {
                          e.stopPropagation()
                          revealRecentFolderInExplorer(folder)
                        }}
                        style={{ }}
                        onMouseEnter={(e) => {
                          e.currentTarget.style.opacity = '1'
                        }}
                        onMouseLeave={(e) => {
                          e.currentTarget.style.opacity = '0.75'
                        }}
                      >
                        <i className="fas fa-eye"></i>
                      </Button>
                    </CustomTooltip>
                  </div>
                  <CustomTooltip
                    placement="top"
                    tooltipId="recent-folder-remove-tooltip"
                    tooltipText="Remove from recent"
                  >
                    <Button
                      variant="link"
                      size="sm"
                      className="p-1 ms-1 text-muted opacity-50"
                      onClick={(e) => {
                        e.stopPropagation()
                        removeRecentFolder(folder)
                      }}
                      style={{ }}
                      onMouseEnter={(e) => {
                        e.currentTarget.style.opacity = '1'
                        e.currentTarget.style.color = '#dc3545'
                      }}
                      onMouseLeave={(e) => {
                        e.currentTarget.style.opacity = '0.5'
                        e.currentTarget.style.color = ''
                      }}
                    >
                      <i className="fas fa-times"></i>
                    </Button>
                  </CustomTooltip>
                </div>
              )
            })}
            {recentFolders.length > 8 && !showAllRecent && (
              <div className="px-2 py-1 text-center">
                <Button
                  variant="link"
                  size="sm"
                  className="text-muted p-1"
                  onClick={() => setShowAllRecent(true)}
                >
                  <small>Show {recentFolders.length - 8} more recent folder{recentFolders.length - 8 > 1 ? 's' : ''}</small>
                </Button>
              </div>
            )}
            {recentFolders.length > 8 && showAllRecent && (
              <div className="px-2 py-1 text-center">
                <Button
                  variant="link"
                  size="sm"
                  className="text-muted p-1"
                  onClick={() => setShowAllRecent(false)}
                >
                  <small>Show less</small>
                </Button>
              </div>
            )}
          </div>
          <Dropdown.Divider className="border mb-2 mt-1" />
        </>
      )}

      <div className="d-grid gap-2">
        <Dropdown.Item
          data-id="workspaceOpenFolder"
          onClick={(e) => {
            openFolder()
          }}
          style={{
            backgroundColor: 'transparent',
            color: 'inherit',
          }}
        >
          <button className="w-100 btn btn-primary font-weight-light text-decoration-none mb-2 rounded-lg">
            <i className="fas fa-folder-open me-2"></i>
            Open Folder
          </button>
        </Dropdown.Item>
        <Dropdown.Item
          data-id="workspacecreate"
          onClick={(e) => {
            createWorkspace()
          }}
          style={{
            backgroundColor: 'transparent',
            color: 'inherit',
          }}
        >
          <button className="w-100 btn btn-outline-primary font-weight-light text-decoration-none mb-2 rounded-lg">
            <i className="fas fa-plus me-2"></i>
            Create New Project
          </button>
        </Dropdown.Item>
      </div>
    </Dropdown.Menu>
  )
}
