/* eslint-disable @nrwl/nx/enforce-module-boundaries */
import React, { useContext, useEffect, useMemo, useRef, useState } from 'react'
import { Button, ButtonGroup, Dropdown, Overlay } from 'react-bootstrap'
import { FiMoreVertical } from 'react-icons/fi'
import { TopbarContext } from '../context/topbarContext'
import { CustomToggle } from 'libs/remix-ui/helper/src/lib/components/custom-dropdown'
import { getWorkspaces } from 'libs/remix-ui/workspace/src/lib/actions'
import { WorkspaceMetadata } from 'libs/remix-ui/workspace/src/lib/types'
import { appPlatformTypes, platformContext } from '@remix-ui/app'
import path from 'path'
import { ElectronWorkspaceMenu } from './ElectronWorkspaceMenu'

const NO_WORKSPACE = ' - none - '

interface WorkspacesDropdownProps {
  workspaces: WorkspaceMetadata[]
  setWorkspaces: (workspaces: WorkspaceMetadata[]) => void
  switchWorkspace: (workspaceName: string) => void
  createWorkspace: () => void
  renameWorkspace: (workspaceName: string) => void
  downloadWorkspace: (workspaceName: string) => void
  deleteWorkspace: (workspaceName: string) => void
  downloadWorkspaces: () => void
  restoreBackup: () => void
  deleteAllWorkspaces: () => void
  connectToLocalhost: () => void
}

export const WorkspacesDropdown: React.FC<WorkspacesDropdownProps> = ({ workspaces, setWorkspaces, switchWorkspace, createWorkspace, renameWorkspace, downloadWorkspace, deleteWorkspace, downloadWorkspaces, restoreBackup, deleteAllWorkspaces, connectToLocalhost }) => {
  const [dropdownOpen, setDropdownOpen] = useState(false)
  const [openSubmenuId, setOpenSubmenuId] = useState<number | null>(null)
  const [searchQuery, setSearchQuery] = useState('')
  const global = useContext(TopbarContext)
  const platform = useContext(platformContext)
  const iconRefs = useRef({})

  const toggleSubmenu = (id: number) => {
    setOpenSubmenuId((current) => (current === id ? null : id))
  }

  const [selectedWorkspace, setSelectedWorkspace] = useState<WorkspaceMetadata>({} as WorkspaceMetadata)
  const [togglerText, setTogglerText] = useState<string>(NO_WORKSPACE)

  const filteredItems = useMemo(() => {
    const deduped = workspaces.filter((item, idx, arr) => arr.findIndex(i => i.name === item.name) === idx)
    const q = searchQuery.trim().toLowerCase()
    return q ? deduped.filter(item => item.name.toLowerCase().includes(q)) : deduped
  }, [workspaces, searchQuery])

  // For desktop platform, listen to working directory changes
  useEffect(() => {
    if (platform === appPlatformTypes.desktop) {
      const getWorkingDir = async () => {
        try {
          const workingDir = await global.plugin.call('fs', 'getWorkingDir')
          if (workingDir) {
            const dirName = path.basename(workingDir)
            setTogglerText(dirName || workingDir)
          } else {
            setTogglerText('No project open')
          }
        } catch (error) {
          console.error('Error getting working directory:', error)
          setTogglerText('No project open')
        }
      }

      global.plugin.on('fs', 'workingDirChanged', (dir: string) => {
        if (dir) {
          const dirName = path.basename(dir)
          setTogglerText(dirName || dir)
        } else {
          setTogglerText('No project open')
        }
      })

      getWorkingDir()

      return () => {
        global.plugin.off('fs', 'workingDirChanged')
      }
    }
  }, [platform, global.plugin])

  useEffect(() => {
    if (platform !== appPlatformTypes.desktop) {
      global.plugin.on('filePanel', 'setWorkspace', async (workspace: any) => {
        setTogglerText(workspace.name)
        const currentWorkspace = localStorage.getItem('currentWorkspace')
        setSelectedWorkspace((await getWorkspaces()).find(({ name }) => name === currentWorkspace))
      })

      return () => {
        global.plugin.off('filePanel', 'setWorkspace')
      }
    }
  }, [global.plugin.filePanel.currentWorkspaceMetadata, platform])

  useEffect(() => {
    if (platform !== appPlatformTypes.desktop) {
      setTimeout(async () => {
        setWorkspaces(await getWorkspaces())
      }, 150)
    }
  }, [togglerText, openSubmenuId, platform])

  const openFolder = async () => {
    try {
      await global.plugin.call('fs', 'openFolderInSameWindow')
    } catch (error) {
      console.error('Error opening folder:', error)
    }
  }

  // Render simplified dropdown for desktop
  if (platform === appPlatformTypes.desktop) {
    return (
      <Dropdown
        as={ButtonGroup}
        style={{ minWidth: 320, flex: '1 1 auto' }}
        className="d-flex rounded-md"
        id="workspacesSelect"
        data-id="workspacesSelect"
      >
        <Dropdown.Toggle
          as={CustomToggle}
          className="workspacesSelect btn btn-sm w-100 border position-relative"
          variant="secondary"
          data-id="workspacesMenuDropdown"
          icon={null}
        >
          <div
            data-id="workspacesSelect-togglerText"
            className="text-truncate position-absolute start-50 translate-middle"
          >
            {togglerText}
          </div>
        </Dropdown.Toggle>
        <ElectronWorkspaceMenu
          openFolder={openFolder}
          createWorkspace={createWorkspace}
        />
      </Dropdown>
    )
  }

  // Web dropdown
  return (
    <Dropdown
      as={ButtonGroup}
      show={dropdownOpen}
      onToggle={setDropdownOpen}
      style={{ minWidth: 320, flex: '1 1 auto' }}
      className="d-flex rounded-md"
      id="workspacesSelect"
      data-id="workspacesSelect"
    >
      <Dropdown.Toggle
        as={CustomToggle}
        className="workspacesSelect btn btn-sm w-100 border position-relative"
        variant="secondary"
        data-id="workspacesMenuDropdown"
        icon={selectedWorkspace && selectedWorkspace.isGitRepo ? 'fas fa-code-branch' : null}
      >
        <div
          data-id="workspacesSelect-togglerText"
          className="text-truncate position-absolute start-50 translate-middle d-flex align-items-center"
        >
          {togglerText}
        </div>
      </Dropdown.Toggle>

      <Dropdown.Menu
        style={{ minWidth: '100%' }}
        className="p-2 fws-dropdown-menu"
        data-id="topbar-custom-dropdown-items"
        as="div"
      >
        {/* ── Search ── */}
        <div className="fws-search-wrap mb-2">
          <div className="input-group input-group-sm">
            <span className="input-group-text fws-search-icon border-end-0">
              <i className="fas fa-search" style={{ fontSize: '0.75rem' }} />
            </span>
            <input
              type="text"
              className="form-control fws-search-input border-start-0"
              placeholder="Find a workspace…"
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
              onClick={e => e.stopPropagation()}
              autoComplete="off"
            />
          </div>
        </div>

        {/* ── Workspace list ── */}
        <div className="overflow-y-auto" style={{ maxHeight: 200 }}>
          {filteredItems.map((item, idx) => {
            const id = idx + 1
            if (!iconRefs.current[id]) iconRefs.current[id] = { current: null }
            const isActive = item.name === togglerText
            return (
              <div key={id} className="d-flex align-items-center">
                <Dropdown.Item
                  className="d-flex align-items-center gap-2 rounded py-1 flex-grow-1 small"
                  style={isActive ? { backgroundColor: 'rgba(var(--bs-primary-rgb), 0.08)' } : undefined}
                  onMouseDown={(e) => {
                    setDropdownOpen(false)
                    switchWorkspace(item.name)
                    e.preventDefault()
                  }}
                  data-id={`dropdown-item-${item.name}`}
                >
                  {item.isGitRepo && item.currentBranch && (
                    <i className="fas fa-code-branch text-body-secondary" style={{ fontSize: '0.75rem', flexShrink: 0 }} />
                  )}
                  <span className="text-truncate flex-grow-1">{item.name}</span>
                  {isActive && (
                    <i className="fas fa-check flex-shrink-0" style={{ fontSize: '0.75rem', color: 'var(--bs-primary)' }} />
                  )}
                </Dropdown.Item>

                <div className="d-flex align-items-center flex-shrink-0" id="submenu-activate-button">
                  <Button
                    ref={(el) => (iconRefs.current[id].current = el)}
                    variant="link"
                    className="p-0 ms-1 text-muted submenu-trigger"
                    aria-label={`More actions for ${item.name}`}
                    onClick={(e) => {
                      e.preventDefault()
                      e.stopPropagation()
                      toggleSubmenu(id)
                    }}
                    data-id="workspacesubMenuIcon"
                  >
                    <FiMoreVertical size={14} />
                  </Button>

                  <Overlay
                    show={openSubmenuId === id}
                    target={iconRefs.current[id].current}
                    placement="right-start"
                    container={document.body}
                    popperConfig={{
                      modifiers: [
                        { name: "offset", options: { offset: [8, 22]} },
                        { name: "preventOverflow", options: { boundary: "viewport", padding: 8 } },
                        { name: 'flip', options: { enabled: false } }
                      ],
                    }}
                    rootClose
                    transition={false}
                    onHide={() => setOpenSubmenuId(null)}
                  >
                    <section
                      id={`submenu-${id}`}
                      style={{ minWidth: 160, zIndex: 9999, position: 'relative' }}
                      data-id="workspacesubMenuOverlay"
                    >
                      <div className="fws-submenu">
                        <Dropdown.Item
                          as="button"
                          className="d-flex align-items-center gap-2 px-2 py-1 rounded"
                          data-id="workspacesubMenuRename"
                          onClick={(e) => {
                            e.stopPropagation()
                            renameWorkspace(item.name)
                            setOpenSubmenuId(null)
                          }}
                        >
                          <i className="far fa-edit fws-action-icon text-body-secondary" />
                          <span>Rename</span>
                        </Dropdown.Item>
                        <Dropdown.Item
                          as="button"
                          className="d-flex align-items-center gap-2 px-2 py-1 rounded"
                          data-id="workspacesubMenuDownload"
                          onClick={(e) => {
                            e.stopPropagation()
                            downloadWorkspace(item.name)
                            setOpenSubmenuId(null)
                          }}
                        >
                          <i className="fas fa-download fws-action-icon text-body-secondary" />
                          <span>Download</span>
                        </Dropdown.Item>
                        <Dropdown.Item
                          as="button"
                          className="fws-danger-item d-flex align-items-center gap-2 px-2 py-1 rounded text-danger"
                          data-id="workspacesubMenuDelete"
                          onClick={(e) => {
                            e.stopPropagation()
                            deleteWorkspace(item.name)
                            setOpenSubmenuId(null)
                          }}
                        >
                          <i className="fas fa-trash fws-action-icon" />
                          <span>Delete</span>
                        </Dropdown.Item>
                      </div>
                    </section>
                  </Overlay>
                </div>
              </div>
            )
          })}
          {filteredItems.length === 0 && (
            <div className="text-center text-body-secondary small py-2">
              {searchQuery ? `No workspaces match "${searchQuery}"` : 'No workspaces'}
            </div>
          )}
        </div>

        {/* ── Footer actions ── */}
        <div className="border-top mt-2 pt-1">
          <button
            className="dropdown-item d-flex align-items-center gap-2 small rounded py-2"
            data-id="workspacecreate"
            onClick={() => { createWorkspace(); setDropdownOpen(false) }}
          >
            <i className="fas fa-plus text-body-secondary fws-action-icon" />
            <span>New workspace</span>
          </button>

          <div className="dropdown-divider my-1" />
          <button
            className="dropdown-item d-flex align-items-center gap-2 small rounded py-2"
            onClick={() => { downloadWorkspaces(); setDropdownOpen(false) }}
          >
            <i className="fas fa-download text-body-secondary fws-action-icon" />
            <span>Backup</span>
          </button>
          <button
            className="dropdown-item d-flex align-items-center gap-2 small rounded py-2"
            onClick={() => { restoreBackup(); setDropdownOpen(false) }}
          >
            <i className="fas fa-upload text-body-secondary fws-action-icon" />
            <span>Restore</span>
          </button>
          <div className="dropdown-divider my-1" />
          <button
            className="dropdown-item d-flex align-items-center gap-2 small rounded py-2"
            onClick={() => { connectToLocalhost(); setDropdownOpen(false) }}
          >
            <i className="fas fa-desktop text-body-secondary fws-action-icon" />
            <span>Connect to Localhost</span>
          </button>
          <button
            className="dropdown-item fws-danger-item d-flex align-items-center gap-2 small rounded py-2 text-danger"
            onClick={() => { deleteAllWorkspaces(); setDropdownOpen(false) }}
          >
            <i className="fas fa-trash-can fws-action-icon" />
            <span>Delete all workspaces</span>
          </button>
        </div>
      </Dropdown.Menu>
    </Dropdown>
  )
}
