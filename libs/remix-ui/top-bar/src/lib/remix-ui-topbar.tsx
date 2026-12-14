/* eslint-disable @nrwl/nx/enforce-module-boundaries */
import React, { useCallback, useContext, useEffect, useRef, useState } from 'react'
import BasicLogo from '../components/BasicLogo'
//@ts-ignore
import '../css/topbar.css'
import { Dropdown } from 'react-bootstrap'
import { CustomToggle } from 'libs/remix-ui/helper/src/lib/components/custom-dropdown'
import { WorkspaceMetadata } from 'libs/remix-ui/workspace/src/lib/types'
import { AppContext } from 'libs/remix-ui/app/src/lib/remix-app/context/context'
import { FormattedMessage, useIntl } from 'react-intl'
import { TopbarContext } from '../context/topbarContext'
import { WorkspacesDropdown } from '../components/WorkspaceDropdown'
import { deleteWorkspace, deleteAllWorkspaces as deleteAllWorkspacesAction, handleDownloadFiles, handleDownloadWorkspace, handleExpandPath, renameWorkspace, restoreBackupZip, switchToWorkspace } from 'libs/remix-ui/workspace/src/lib/actions'
import { CustomTooltip } from 'libs/remix-ui/helper/src/lib/components/custom-tooltip'
import { appActionTypes } from 'libs/remix-ui/app/src/lib/remix-app/actions/app'

const LOCALHOST = ' - connect to localhost - '

export function RemixUiTopbar() {
  const intl = useIntl()
  const global = useContext(TopbarContext)
  const appContext = useContext(AppContext)
  const plugin = global.plugin

  const [workspaces, setWorkspaces] = useState<WorkspaceMetadata[]>([])
  const workspaceRenameInput = useRef<HTMLInputElement>(null)
  const [leftPanelHidden, setLeftPanelHidden] = useState<boolean>(false)
  const [bottomPanelHidden, setBottomPanelHidden] = useState<boolean>(false)
  const [rightPanelHidden, setRightPanelHidden] = useState<boolean>(false)
  const [isNonMaximizedWindow, setIsNonMaximizedWindow] = useState(false)
  const [compactPanelControl, setCompactPanelControl] = useState(false)
  const [panelControlMenuOpen, setPanelControlMenuOpen] = useState(false)
  const sectionRef = useRef<HTMLElement>(null)
  const panelControlRef = useRef<HTMLDivElement>(null)
  const rightSideRef = useRef<HTMLDivElement>(null)

  const measureTopbarLayout = () => {
    const maximizedViewportWidth = window.screen?.availWidth || window.innerWidth
    const nonMaximizedTolerance = 120
    const shouldUseCompactLayout = window.innerWidth < maximizedViewportWidth - nonMaximizedTolerance

    setIsNonMaximizedWindow(shouldUseCompactLayout)
  }

  useEffect(() => {
    measureTopbarLayout()
    window.addEventListener('resize', measureTopbarLayout)

    return () => {
      window.removeEventListener('resize', measureTopbarLayout)
    }
  }, [])

  const measure = useCallback(() => {
    if (!panelControlRef.current || !rightSideRef.current) return
    const gap =
      rightSideRef.current.getBoundingClientRect().left -
      panelControlRef.current.getBoundingClientRect().right

    if (gap < 24) setCompactPanelControl(true)
    else if (gap > 100) setCompactPanelControl(false)
  }, [])

  useEffect(() => {
    if (!sectionRef.current) return
    let frameId: number

    const observer = new ResizeObserver(() => {
      cancelAnimationFrame(frameId)
      frameId = requestAnimationFrame(measure)
    })
    observer.observe(sectionRef.current)
    measure()

    return () => {
      observer.disconnect()
      cancelAnimationFrame(frameId)
    }
  }, [measure])

  const openTemplateExplorer = async () => {
    await plugin.call('templateexplorermodal', 'updateTemplateExplorerInFileMode', false)
    appContext.appStateDispatch({
      type: appActionTypes.showGenericModal,
      payload: true
    })
  }

  useEffect(() => {
    // Listen to left side panel events
    plugin.on('sidePanel', 'leftSidePanelHidden', () => {
      setLeftPanelHidden(true)
    })
    plugin.on('sidePanel', 'leftSidePanelShown', () => {
      setLeftPanelHidden(false)
    })

    // Listen to terminal panel events
    plugin.on('terminal', 'terminalPanelHidden', () => {
      setBottomPanelHidden(true)
    })
    plugin.on('terminal', 'terminalPanelShown', () => {
      setBottomPanelHidden(false)
    })

    // Listen to right side panel events
    plugin.on('rightSidePanel', 'rightSidePanelHidden', () => {
      setRightPanelHidden(true)
    })
    plugin.on('rightSidePanel', 'rightSidePanelShown', () => {
      setRightPanelHidden(false)
    })

    // Initialize panel states from localStorage
    const initializePanelStates = async () => {
      try {
        const panelStatesStr = window.localStorage.getItem('panelStates')
        if (panelStatesStr) {
          const panelStates = JSON.parse(panelStatesStr)
          if (panelStates.leftSidePanel) {
            setLeftPanelHidden(panelStates.leftSidePanel.isHidden || false)
          }
          if (panelStates.bottomPanel) {
            setBottomPanelHidden(panelStates.bottomPanel.isHidden || false)
          }
          if (panelStates.rightSidePanel) {
            setRightPanelHidden(panelStates.rightSidePanel.isHidden || false)
          }
        }
      } catch (e) {
        console.error('Error reading panel states:', e)
      }
    }
    initializePanelStates()

    return () => {
      plugin.off('sidePanel', 'leftSidePanelHidden')
      plugin.off('sidePanel', 'leftSidePanelShown')
      plugin.off('terminal', 'terminalPanelHidden')
      plugin.off('terminal', 'terminalPanelShown')
      plugin.off('rightSidePanel', 'rightSidePanelHidden')
      plugin.off('rightSidePanel', 'rightSidePanelShown')
    }
  }, [])

  const refreshWorkspaces = async () => {
    setWorkspaces(await plugin.getWorkspaces())
  }

  useEffect(() => {
    plugin.on('filePanel', 'workspaceDeleted', refreshWorkspaces)
    plugin.on('filePanel', 'workspaceCreated', refreshWorkspaces)
    return () => {
      plugin.off('filePanel', 'workspaceDeleted')
      plugin.off('filePanel', 'workspaceCreated')
    }
  }, [])

  const showError = (titleId: string, error: Error) => {
    global.modal(
      intl.formatMessage({ id: titleId }),
      error.message,
      intl.formatMessage({ id: 'filePanel.ok' }),
      () => { },
      intl.formatMessage({ id: 'filePanel.cancel' })
    )
    console.error(error)
  }

  const onFinishRenameWorkspace = async (workspaceName: string) => {
    if (!workspaceRenameInput.current) return
    try {
      await renameWorkspace(workspaceName, workspaceRenameInput.current.value)
    } catch (e: any) {
      showError('filePanel.workspace.rename', e)
    }
  }

  const onFinishDeleteWorkspace = async (workspaceName: string) => {
    try {
      await deleteWorkspace(workspaceName)
      await refreshWorkspaces()
    } catch (e: any) {
      showError('filePanel.workspace.delete', e)
    }
  }

  const onFinishDeleteAllWorkspaces = async () => {
    try {
      await deleteAllWorkspacesAction()
    } catch (e: any) {
      showError('filePanel.workspace.deleteAll', e)
    }
  }

  const confirmDeleteWorkspace = (workspaceName: string) => {
    global.modal(
      intl.formatMessage({ id: 'filePanel.workspace.delete' }),
      intl.formatMessage({ id: 'filePanel.workspace.deleteConfirm' }, { currentWorkspace: workspaceName }),
      intl.formatMessage({ id: 'filePanel.ok' }),
      () => onFinishDeleteWorkspace(workspaceName),
      intl.formatMessage({ id: 'filePanel.cancel' })
    )
  }

  const confirmDeleteAllWorkspaces = () => {
    global.modal(
      intl.formatMessage({ id: 'filePanel.workspace.deleteAll' }),
      <div className="d-flex flex-column">
        <span className="pb-1">{intl.formatMessage({ id: 'filePanel.workspace.deleteAllConfirm1' })}</span>
        <span>{intl.formatMessage({ id: 'filePanel.workspace.deleteAllConfirm2' })}</span>
      </div>,
      intl.formatMessage({ id: 'filePanel.ok' }),
      onFinishDeleteAllWorkspaces,
      intl.formatMessage({ id: 'filePanel.cancel' })
    )
  }

  const confirmDownloadWorkspace = (workspaceName: string) => {
    global.modal(
      intl.formatMessage({ id: 'filePanel.workspace.download' }),
      intl.formatMessage({ id: 'filePanel.workspace.downloadConfirm' }),
      intl.formatMessage({ id: 'filePanel.ok' }),
      () => handleDownloadWorkspace(workspaceName),
      intl.formatMessage({ id: 'filePanel.cancel' })
    )
  }

  const askNewWorkspaceName = (workspaceName: string) => {
    global.modal(
      intl.formatMessage({ id: 'filePanel.workspace.rename' }),
      <div className='d-flex flex-column'>
        <label><FormattedMessage id="filePanel.name" /></label>
        <input type="text" data-id="modalDialogCustomPromptTextRename" defaultValue={workspaceName} ref={workspaceRenameInput} className="form-control" />
      </div>,
      intl.formatMessage({ id: 'filePanel.save' }),
      () => onFinishRenameWorkspace(workspaceName),
      intl.formatMessage({ id: 'filePanel.cancel' })
    )
  }

  const switchWorkspace = async (name: string) => {
    try {
      await switchToWorkspace(name)
      handleExpandPath([])
    } catch (e: any) {
      showError('filePanel.workspace.switch', e)
    }
  }

  const panelControls = [
    {
      id: 'toggleLeftSidePanelIcon',
      tooltip: 'Toggle Left Side Panel',
      label: 'Left Side Panel',
      iconClass: `codicon codicon-layout-sidebar-left${leftPanelHidden ? '-off' : ''}`,
      isActive: !leftPanelHidden,
      onClick: () => {
        plugin.call('sidePanel', 'togglePanel')
      }
    },
    {
      id: 'toggleBottomPanelIcon',
      tooltip: 'Toggle Bottom Panel',
      label: 'Bottom Panel',
      iconClass: `codicon codicon-layout-panel${bottomPanelHidden ? '-off' : ''}`,
      isActive: !bottomPanelHidden,
      onClick: () => {
        plugin.call('terminal', 'togglePanel')
      }
    },
    {
      id: 'toggleRightSidePanelIcon',
      tooltip: 'Toggle Right Side Panel',
      label: 'Right Side Panel',
      iconClass: `codicon codicon-layout-sidebar-right${rightPanelHidden ? '-off' : ''}`,
      isActive: !rightPanelHidden,
      onClick: async () => {
        const currentPlugin = await plugin.call('rightSidePanel', 'currentFocus')
        if (!currentPlugin) {
          plugin.call('notification', 'toast', 'No plugin pinned on the Right Side Panel.')
          return
        }
        plugin.call('rightSidePanel', 'togglePanel')
      }
    }
  ]

  return (
    <section
      ref={sectionRef}
      className="h-100 d-flex bg-light border-top border-bottom flex-nowrap px-2"
    >
      <div className="d-flex flex-row align-items-center justify-content-between w-100" style={{ minWidth: 0 }}>
        <div
          className="d-flex flex-row align-items-center m-1"
          style={{ minWidth: 0 }}
        >
          <div
            className="d-flex align-items-center justify-content-between me-3 cursor-pointer"
            onClick={async () => {
              await plugin.call('tabs', 'focus', 'home')
            }}
            data-id="verticalIconsHomeIcon"
          >
            <div
              style={{ width: '35px', height: '35px' }}
              className="remixui_homeIcon"
            >
              <BasicLogo />
            </div>
            <div className="text-primary ms-2 font-weight-light text-uppercase cursor-pointer">
              Remix
            </div>
          </div>
          <span className="topbar-version border border-secondary rounded font-weight-light px-2 py-1">
            {plugin.profile.version}
          </span>
        </div>
        <div className="m-1 d-flex align-self-center">
          <div
            className="d-flex align-items-center flex-nowrap ms-2"
            style={{ minWidth: 0, flex: '1 1 auto' }}
          >
            <WorkspacesDropdown
              workspaces={workspaces}
              setWorkspaces={setWorkspaces}
              switchWorkspace={switchWorkspace}
              createWorkspace={openTemplateExplorer}
              renameWorkspace={askNewWorkspaceName}
              downloadWorkspace={confirmDownloadWorkspace}
              deleteWorkspace={confirmDeleteWorkspace}
              downloadWorkspaces={handleDownloadFiles}
              restoreBackup={restoreBackupZip}
              deleteAllWorkspaces={confirmDeleteAllWorkspaces}
              connectToLocalhost={() => switchWorkspace(LOCALHOST)}
            />
            <div
              ref={panelControlRef}
              data-id="panel-control"
              className="d-flex gap-1 align-items-center"
              style={{ marginLeft: isNonMaximizedWindow ? '0.75rem' : '1.5rem', flexShrink: 0 }}
            >
              {compactPanelControl ? (
                <Dropdown onToggle={setPanelControlMenuOpen}>
                  <Dropdown.Toggle
                    as={CustomToggle}
                    id="panel-control-compact"
                    data-id="panel-control-compact-toggle"
                    icon=""
                    useDefaultIcon={false}
                    className="btn btn-link p-0 border-0 shadow-none"
                  >
                    <CustomTooltip placement="bottom-start" tooltipText="Control layout" hide={panelControlMenuOpen}>
                      <i className="codicon codicon-layout fs-6" />
                    </CustomTooltip>
                  </Dropdown.Toggle>
                  <Dropdown.Menu>
                    {panelControls.map(ctrl => (
                      <Dropdown.Item key={ctrl.id} onClick={ctrl.onClick} data-id={`${ctrl.id}-menuItem`}>
                        <i className={`${ctrl.iconClass} me-2`} />
                        {ctrl.label}
                      </Dropdown.Item>
                    ))}
                  </Dropdown.Menu>
                </Dropdown>
              ) : (
                panelControls.map(ctrl => (
                  <CustomTooltip key={ctrl.id} placement="bottom-start" tooltipText={ctrl.tooltip}>
                    <div
                      className={`panel-control-btn${ctrl.isActive ? ' active' : ''}`}
                      data-id={ctrl.id}
                      onClick={ctrl.onClick}
                    >
                      <i className={`${ctrl.iconClass} fs-6`} />
                    </div>
                  </CustomTooltip>
                ))
              )}
            </div>
          </div>
        </div>
        <div
          ref={rightSideRef}
          className="d-flex flex-row align-items-center justify-content-end flex-nowrap"
          style={{ flex: '0 0 auto', whiteSpace: 'nowrap' }}
        >
          <span
            className="ms-3 topbar-icon-btn"
            onClick={async () => {
              const isActive = await plugin.call('manager', 'isActive', 'settings')
              if (!isActive) await plugin.call('manager', 'activatePlugin', 'settings')
              await plugin.call('tabs', 'focus', 'settings')
            }}
            data-id="topbar-settingsIcon"
          >
            <i className="fa fa-cog"></i>
          </span>
        </div>
      </div>
    </section>
  )
}
