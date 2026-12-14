import React, { useState, useEffect, useRef, useContext, ChangeEvent } from 'react'
import { FormattedMessage, useIntl } from 'react-intl'
import { Dropdown } from 'react-bootstrap'
import { CustomMenu, CustomToggle, CustomTooltip, extractNameFromKey, extractParentFromKey } from '@remix-ui/helper'
import { FileExplorer } from './components/file-explorer'
import { FileSystemContext } from './contexts'
import './css/remix-ui-workspace.css'
import { ROOT_PATH } from './utils/constants'

import { MenuItems, WorkSpaceState, WorkspaceMetadata } from './types'
import { contextMenuActions } from './utils'
import FileExplorerContextMenu from './components/file-explorer-context-menu'
import { customAction } from '@remixproject/plugin-api'
import { appActionTypes, AppContext, appPlatformTypes, platformContext } from '@remix-ui/app'
import { ElectronMenu } from './components/electron-menu'
import { branch } from '@remix-api'
import FileExplorerMenu from './components/file-explorer-menu'

export function Workspace() {
  const LOCALHOST = ' - connect to localhost - '
  const NO_WORKSPACE = ' - none - '
  const [currentWorkspace, setCurrentWorkspace] = useState<string>(NO_WORKSPACE)
  const [selectedWorkspace, setSelectedWorkspace] = useState<WorkspaceMetadata>(null)
  const [showBranches, setShowBranches] = useState<boolean>(false)
  const [branchFilter, setBranchFilter] = useState<string>('')
  const global = useContext(FileSystemContext)
  const intl = useIntl()
  const fileExplorerRef = useRef<HTMLDivElement>()
  const [fileExplorerWidth, setFileExplorerWidth] = useState<number>(320)
  const filteredBranches = selectedWorkspace ? (selectedWorkspace.branches || []).filter((branch) => branch.name.includes(branchFilter) && branch.name !== 'HEAD').slice(0, 20) : []
  const currentBranch = selectedWorkspace ? selectedWorkspace.currentBranch : null

  const [canPaste, setCanPaste] = useState(false)

  // Debounced loading overlay: shown instantly, hidden after a short delay so that rapid state gaps during a workspace
  // switch don't flash the tree.
  const rawLoading = global.fs.browser.isRequestingWorkspace || global.fs.browser.isSwitchingBranch
  const [isLoadingOverlay, setIsLoadingOverlay] = useState(rawLoading)
  const _offTimer = useRef<ReturnType<typeof setTimeout> | null>(null)

  useEffect(() => {
    if (rawLoading) {
      if (_offTimer.current) { clearTimeout(_offTimer.current); _offTimer.current = null }
      setIsLoadingOverlay(true)
    } else {
      _offTimer.current = setTimeout(() => setIsLoadingOverlay(false), 300)
    }
    return () => { if (_offTimer.current) clearTimeout(_offTimer.current) }
  }, [rawLoading])

  const appContext = useContext(AppContext)
  const isDesktop = useContext(platformContext) === appPlatformTypes.desktop
  const [state, setState] = useState<WorkSpaceState>({
    ctrlKey: false,
    cutShortcut: false,
    deleteKey: false,
    F2Key: false,
    newFileName: '',
    actions: contextMenuActions,
    focusContext: {
      element: null,
      x: null,
      y: null,
      type: ''
    },
    focusEdit: {
      element: null,
      type: '',
      isNew: false,
      lastEdit: ''
    },
    mouseOverElement: null,
    showContextMenu: false,
    reservedKeywords: [ROOT_PATH],
    copyElement: []
  })

  useEffect(() => {
    if (canPaste) {
      addMenuItems([
        {
          id: 'paste',
          name: 'Paste',
          type: ['folder', 'file', 'workspace'],
          path: [],
          extension: [],
          pattern: [],
          multiselect: false,
          label: '',
          group: 4
        }
      ])
    } else {
      removeMenuItems([
        {
          id: 'paste',
          name: 'Paste',
          type: ['folder', 'file', 'workspace'],
          path: [],
          extension: [],
          pattern: [],
          multiselect: false,
          label: '',
          group: 4
        }
      ])
    }
  }, [canPaste])

  const [feTarget, setFeTarget] = useState<{ key: string, type: 'file' | 'folder' }[]>({} as { key: string, type: 'file' | 'folder' }[])

  useEffect(() => {
    if (!fileExplorerRef.current) return

    const resizeObserver = new ResizeObserver((entries) => {
      for (const entry of entries) {
        setFileExplorerWidth(entry.contentRect.width)
      }
    })

    resizeObserver.observe(fileExplorerRef.current)

    return () => {
      resizeObserver.disconnect()
    }
  }, [fileExplorerRef.current])

  useEffect(() => {
    let workspaceName = localStorage.getItem('currentWorkspace')
    if (!workspaceName && global.fs.browser.workspaces.length) {
      workspaceName = global.fs.browser.workspaces[0].name
    }
    setCurrentWorkspace(workspaceName)
    resetFocus()

    // expose some UI to the plugin, perhaps not the best way to do it
    if (global.plugin) {
      global.plugin.loadTemplate = async () => {
        await global.plugin.call('menuicons', 'select', 'filePanel')
        createWorkspace()
      }
    }
  }, [])

  useEffect(() => {
    if (global.fs.mode === 'browser') {
      if (global.fs.browser.currentWorkspace) {
        setCurrentWorkspace(global.fs.browser.currentWorkspace)
        global.dispatchFetchWorkspaceDirectory(ROOT_PATH)
      } else {
        setCurrentWorkspace(NO_WORKSPACE)
      }
    } else if (global.fs.mode === 'localhost') {
      global.dispatchFetchWorkspaceDirectory(ROOT_PATH)
      setCurrentWorkspace(LOCALHOST)
    }
  }, [global.fs.browser.currentWorkspace, global.fs.browser.workspaceSwitchVersion, global.fs.localhost.sharedFolder, global.fs.mode])

  useEffect(() => {
    if (global.fs.browser.currentWorkspace && !global.fs.browser.workspaces.find(({ name }) => name === global.fs.browser.currentWorkspace)) {
      if (global.fs.browser.workspaces.length > 0) {
        switchWorkspace(global.fs.browser.workspaces[global.fs.browser.workspaces.length - 1].name)
      } else {
        switchWorkspace(NO_WORKSPACE)
      }
    }
  }, [global.fs.browser.workspaces])

  useEffect(() => {
    const workspace = global.fs.browser.workspaces.find((workspace) => workspace.name === currentWorkspace)
    setSelectedWorkspace(workspace)
  }, [currentWorkspace])

  const createWorkspace = async () => {
    await global.plugin.call('templateexplorermodal', 'updateTemplateExplorerInFileMode', false)
    appContext.appStateDispatch({
      type: appActionTypes.showGenericModal,
      payload: true
    })
  }

  const addMenuItems = (items: MenuItems) => {
    setState((prevState) => {
      // filter duplicate items
      const actions = items.filter(({ name }) => prevState.actions.findIndex((action) => action.name === name) === -1)

      return { ...prevState, actions: [...prevState.actions, ...actions]}
    })
  }

  const removeMenuItems = (items: MenuItems) => {
    setState((prevState) => {
      const actions = prevState.actions.filter(({ id, name }) => items.findIndex((item) => id === item.id && name === item.name) === -1)
      return { ...prevState, actions }
    })
  }

  const resetFocus = () => {
    global.dispatchSetFocusElement([{ key: '', type: 'folder' }])
  }

  const switchWorkspace = async (name: string) => {
    try {
      await global.dispatchSwitchToWorkspace(name)
      global.dispatchHandleExpandPath([])
    } catch (e) {
      global.modal(
        intl.formatMessage({ id: 'filePanel.workspace.switch' }),
        e.message,
        intl.formatMessage({ id: 'filePanel.ok' }),
        () => {},
        intl.formatMessage({ id: 'filePanel.cancel' })
      )
      console.error(e)
    }
  }

  const handleMultipleItemCopies = (copied: {key: string, type: 'folder' | 'file' | 'workspace'}[]) => {
    setState((prevState) => {
      return { ...prevState, copyElement: copied }
    })
    setCanPaste(true)
    const path = copied[0].key
    global.toast(intl.formatMessage({ id: 'filePanel.copiedToClipboard' }, { path }))
  }

  const handleCopyClick = (path: string, type: 'folder' | 'file' | 'workspace') => {
    setState((prevState) => {
      return { ...prevState, copyElement: [{ key: path, type }]}
    })
    setCanPaste(true)
    global.toast(intl.formatMessage({ id: 'filePanel.copiedToClipboard' }, { path }))
  }

  const handlePasteClick = (dest: string, destType: string) => {
    dest = destType === 'file' ? extractParentFromKey(dest) || ROOT_PATH : dest
    state.copyElement.map(({ key, type }) => {
      type === 'file' ? copyFile(key, dest) : copyFolder(key, dest)
    })
  }

  const downloadPath = async (path: string) => {
    try {
      global.dispatchDownloadPath(path)
    } catch (error) {
      global.modal(
        intl.formatMessage({ id: 'filePanel.downloadFailed' }),
        intl.formatMessage({ id: 'filePanel.copiedToClipboard' }, { error: typeof error === 'string' ? error : error.message }),
        intl.formatMessage({ id: 'filePanel.close' }),
        async () => {}
      )
    }
  }

  const copyFile = (src: string, dest: string) => {
    try {
      global.dispatchCopyFile(src, dest)
    } catch (error) {
      global.modal(
        intl.formatMessage({ id: 'filePanel.copyFileFailed' }),
        intl.formatMessage({ id: 'filePanel.copyFileFailedMsg' }, { src }),
        intl.formatMessage({ id: 'filePanel.close' }),
        async () => {}
      )
    }
  }

  const copyFolder = (src: string, dest: string) => {
    try {
      global.dispatchCopyFolder(src, dest)
    } catch (error) {
      global.modal(
        intl.formatMessage({ id: 'filePanel.copyFolderFailed' }),
        intl.formatMessage({ id: 'filePanel.copyFolderFailedMsg' }, { src }),
        intl.formatMessage({ id: 'filePanel.close' }),
        async () => {}
      )
    }
  }

  const handleContextMenu = (pageX: number, pageY: number, path: string, content: string, type: string) => {
    if (!content) return
    setState((prevState) => {
      return {
        ...prevState,
        focusContext: { element: path, x: pageX, y: pageY, type },
        focusEdit: { ...prevState.focusEdit, element: null, lastEdit: content },
        showContextMenu: prevState.focusEdit.element !== path
      }
    })
  }
  const getFocusedFolder = () => {
    const focusElement = global.fs.focusElement
    if (focusElement[0]) {
      if (focusElement[0].type === 'folder' && focusElement[0].key) return focusElement[0].key
      else if (focusElement[0].type === 'file' && focusElement[0].key) return extractParentFromKey(focusElement[0].key) ? extractParentFromKey(focusElement[0].key) : ROOT_PATH
      else return ROOT_PATH
    }
  }

  const uploadFile = (target) => {
    const parentFolder = getFocusedFolder()
    const expandPath = [...new Set([...global.fs.browser.expandPath, parentFolder].filter(path => !path.includes('.deps')))]

    global.dispatchHandleExpandPath(expandPath)
    global.dispatchUploadFile(target, parentFolder)
  }

  const uploadFolder = (target) => {
    const parentFolder = getFocusedFolder()
    const expandPath = [...new Set([...global.fs.browser.expandPath, parentFolder].filter(path => !path.includes('.deps')))]

    global.dispatchHandleExpandPath(expandPath)
    global.dispatchUploadFolder(target, parentFolder)
  }

  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const handleCopyFileNameClick = (path: string, _type: string) => {
    const fileName = extractNameFromKey(path)
    navigator.clipboard.writeText(fileName)
  }

  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const handleCopyFilePathClick = (path: string, _type: string) => {
    navigator.clipboard.writeText(path)
  }

  const hideContextMenu = () => {
    setState((prevState) => {
      return {
        ...prevState,
        focusContext: { element: null, x: 0, y: 0, type: '' },
        showContextMenu: false
      }
    })
  }

  const runScript = async (path: string) => {
    try {
      global.dispatchRunScript(path)
    } catch (error) {
      global.toast(intl.formatMessage({ id: 'filePanel.runScriptFailed' }))
    }
  }

  const signTypedData = async (path: string) => {
    try {
      global.dispatchSignTypedData(path)
    } catch (error) {
      global.toast(intl.formatMessage({ id: 'filePanel.signTypedDataError' }))
    }
  }

  const emitContextMenuEvent = (cmd: customAction) => {
    try {
      global.dispatchEmitContextMenuEvent(cmd)
    } catch (error) {
      global.toast(error)
    }
  }

  const deleteMessage = (path: string[]) => {
    return (
      <div>
        <div>
          <FormattedMessage id="filePanel.deleteMsg" /> {path.length > 1 ? <FormattedMessage id="filePanel.theseItems" /> : <FormattedMessage id="filePanel.thisItem" />}?
        </div>
        {path.map((item, i) => (
          <li className="ms-3" key={i}>{item}</li>
        ))}
      </div>
    )
  }

  const deletePath = async (path: string[]) => {
    if (global.fs.readonly) return global.toast('cannot delete file. ' + name + ' is a read only explorer')
    if (!Array.isArray(path)) path = [path]

    global.modal(
      path.length > 1 ? intl.formatMessage({ id: 'filePanel.deleteItems' }) : intl.formatMessage({ id: 'filePanel.deleteItem' }),
      deleteMessage(path),
      intl.formatMessage({ id: 'filePanel.ok' }),
      () => {
        global.dispatchDeletePath(path)
      },
      intl.formatMessage({ id: 'filePanel.cancel' }),
      () => {}
    )
  }

  const editModeOn = (path: string, type: string, isNew = false) => {
    if (global.fs.readonly) return global.toast(intl.formatMessage({ id: 'filePanel.globalToast' }))
    setState((prevState) => {
      return {
        ...prevState,
        focusEdit: { ...prevState.focusEdit, element: path, isNew, type }
      }
    })
  }

  const handleNewFileInput = async (parentFolder?: string) => {
    if (!parentFolder) parentFolder = getFocusedFolder()
    const expandPath = [...new Set([...global.fs.browser.expandPath, parentFolder].filter(path => !path.includes('.deps')))]

    await global.dispatchAddInputField(parentFolder, 'file')
    global.dispatchHandleExpandPath(expandPath)
    editModeOn(parentFolder + '/....blank', 'file', true)
  }

  const handleNewFolderInput = async (parentFolder?: string) => {
    if (!parentFolder) parentFolder = getFocusedFolder()
    else if (parentFolder.indexOf('.sol') !== -1 || parentFolder.indexOf('.js') !== -1) parentFolder = extractParentFromKey(parentFolder)
    const expandPath = [...new Set([...global.fs.browser.expandPath, parentFolder].filter(path => !path.includes('.deps')))]

    await global.dispatchAddInputField(parentFolder, 'folder')
    global.dispatchHandleExpandPath(expandPath)
    editModeOn(parentFolder + '/....blank', 'folder', true)
  }

  const toggleBranches = (isOpen: boolean) => {
    setShowBranches(isOpen)
  }

  const handleBranchFilterChange = (e: ChangeEvent<HTMLInputElement>) => {
    const branchFilter = e.target.value

    setBranchFilter(branchFilter)
  }

  const showAllBranches = () => {
    global.dispatchShowAllBranches()
  }

  const switchToBranch = async (branch: branch) => {
    try {
      await global.dispatchSwitchToBranch(branch)
    } catch (e) {
      console.error(e)
      global.modal(
        intl.formatMessage({ id: 'filePanel.checkoutGitBranch' }),
        e.message,
        intl.formatMessage({ id: 'filePanel.ok' }),
        () => {},
        intl.formatMessage({ id: 'filePanel.cancel' })
      )
    }
  }

  const switchToNewBranch = async () => {
    try {
      await global.dispatchCreateNewBranch(branchFilter)
    } catch (e) {
      global.modal(
        intl.formatMessage({ id: 'filePanel.checkoutGitBranch' }),
        e.message,
        intl.formatMessage({ id: 'filePanel.ok' }),
        () => {},
        intl.formatMessage({ id: 'filePanel.cancel' })
      )
    }
  }

  const fileExplorerProps = {
    workspaceState: state,
    feTarget,
    setFeTarget,
    focusEdit: global.fs.focusEdit,
    focusElement: global.fs.focusElement,
    canPaste,
    modal: global.modal,
    dispatchCreateNewFile: global.dispatchCreateNewFile,
    dispatchCreateNewFolder: global.dispatchCreateNewFolder,
    dispatchRenamePath: global.dispatchRenamePath,
    dispatchHandleClickFile: global.dispatchHandleClickFile,
    dispatchSetFocusElement: global.dispatchSetFocusElement,
    dispatchFetchDirectory: global.dispatchFetchDirectory,
    dispatchRemoveInputField: global.dispatchRemoveInputField,
    dispatchHandleExpandPath: global.dispatchHandleExpandPath,
    dispatchMoveFile: global.dispatchMoveFile,
    dispatchMoveFolder: global.dispatchMoveFolder,
    handleCopyClick,
    handleMultiCopies: handleMultipleItemCopies,
    handlePasteClick,
    addMenuItems,
    removeMenuItems,
    handleContextMenu,
    editModeOn,
    createNewFile: handleNewFileInput,
    createNewFolder: handleNewFolderInput,
    deletePath
  }

  return (
    <div className="d-flex flex-column h-100">
      <div className="w-100 px-2 mt-3">
        <div>
          <FileExplorerMenu
            createNewFile={handleNewFileInput}
            createNewFolder={handleNewFolderInput}
            uploadFile={uploadFile}
            uploadFolder={uploadFolder}
          />
        </div>
      </div>
      <div
        ref={fileExplorerRef}
        className="remixui_container overflow-auto h-100"
        style={{
          display: 'flex',
          flex: '1 1 auto',
          minHeight: 0
        }}
        onContextMenu={(e) => {
          e.preventDefault()
          handleContextMenu(e.pageX, e.pageY, ROOT_PATH, 'workspace', 'workspace')
        }}
      >
        <div className="d-flex flex-column w-100 remixui_fileexplorer" data-id="remixUIWorkspaceExplorer" onClick={resetFocus}>
          <ElectronMenu createWorkspace={createWorkspace}></ElectronMenu>
          <div className="h-100 remixui_fileExplorerTree mt-2 mb-2">
            <div className="h-100">
              {isLoadingOverlay && (
                <div className="text-center py-5">
                  <i className="fas fa-spinner fa-pulse fa-2x"></i>
                </div>
              )}
              {!isLoadingOverlay && global.fs.mode === 'browser' && currentWorkspace !== NO_WORKSPACE && (!isDesktop || global.fs.browser.isSuccessfulWorkspace) && (
                <FileExplorer
                  {...fileExplorerProps}
                  name={isDesktop ? extractNameFromKey(global.fs.browser.currentLocalFilePath) : currentWorkspace}
                  contextMenuItems={global.fs.browser.contextMenu.registeredMenuItems}
                  removedContextMenuItems={global.fs.browser.contextMenu.removedMenuItems}
                  files={global.fs.browser.files}
                  flatTree={global.fs.browser.flatTree}
                  fileState={global.fs.browser.fileState}
                  expandPath={global.fs.browser.expandPath}
                />
              )}
              {global.fs.localhost.isRequestingLocalhost && (
                <div className="text-center py-5">
                  <i className="fas fa-spinner fa-pulse fa-2x"></i>
                </div>
              )}
              {global.fs.mode === 'localhost' && global.fs.localhost.isSuccessfulLocalhost && (
                <FileExplorer
                  {...fileExplorerProps}
                  name="localhost"
                  contextMenuItems={global.fs.localhost.contextMenu.registeredMenuItems}
                  removedContextMenuItems={global.fs.localhost.contextMenu.removedMenuItems}
                  files={global.fs.localhost.files}
                  flatTree={global.fs.localhost.flatTree}
                  fileState={[]}
                  expandPath={global.fs.localhost.expandPath}
                />
              )}
            </div>
          </div>
        </div>
      </div>
      { (selectedWorkspace && selectedWorkspace.isGitRepo) && (
        <div className={`bg-light border-top d-flex justify-content-between align-items-center`} data-id="workspaceGitPanel" style={{
          minHeight: '4rem',
          marginBottom: '0 !important',
          flexShrink: 0
        }}>
          <div className="d-flex justify-content-between p-1 w-100 mb-2">
            <div className="text-uppercase text-dark pt-1 px-1"><FormattedMessage id="filePanel.gitSectionLabel" /></div>
            <CustomTooltip
              placement="right"
              tooltipId="branchesDropdown"
              tooltipClasses="text-nowrap"
              tooltipText={currentBranch && currentBranch.name ? intl.formatMessage({ id: 'filePanel.currentBranch' }, { branchName: currentBranch.name }) : intl.formatMessage({ id: 'filePanel.branches' })}
              hide={showBranches}
            >
              <div className="pt-0 me-2" data-id="workspaceGitBranchesDropdown">
                <Dropdown style={{ height: 30, maxWidth: "6rem", minWidth: "6rem" }} onToggle={toggleBranches} show={showBranches} drop={'up'}>
                  <Dropdown.Toggle
                    as={CustomToggle}
                    id="dropdown-custom-components"
                    className="btn btn-sm btn-light d-inline-block border form-select h-100 p-0 ps-2 pe-2 text-dark"
                    icon={null}
                  >
                    {global.fs.browser.isSwitchingBranch ? <i className="fad fa-spinner fa-spin"></i> : (currentBranch && currentBranch.name) || '-none-'}
                  </Dropdown.Toggle>
                  <Dropdown.Menu as={CustomMenu} className="form-select branches-dropdown" style={{ width: `${fileExplorerWidth * 0.7}px` }}>
                    <div data-id="custom-dropdown-menu">
                      <div className="d-flex text-dark" style={{ fontSize: '0.875rem', fontWeight: 'bold' }}>
                        <span className="mb-2 ms-2 me-auto">
                          <FormattedMessage id="filePanel.switchBranches" />
                        </span>
                        <div
                          className="pe-2"
                          onClick={() => {
                            toggleBranches(false)
                          }}
                        >
                          <i className="fa fa-close"></i>
                        </div>
                      </div>
                      <div className="border-top py-2">
                        <input
                          className="form-control border checkout-input bg-light"
                          placeholder={intl.formatMessage({
                            id: 'filePanel.findOrCreateABranch'
                          })}
                          style={{ minWidth: 225 }}
                          onChange={handleBranchFilterChange}
                          data-id="workspaceGitInput"
                        />
                      </div>
                      <div className="border-top" style={{ maxHeight: 150, overflowY: 'scroll' }} data-id="custom-dropdown-items">
                        {filteredBranches.length > 0 ? (
                          filteredBranches.map((branch, index) => {
                            return (
                              <CustomTooltip
                                key={index}
                                placement="right"
                                tooltipId={`branchTooltip-${index}`}
                                tooltipClasses="text-nowrap"
                                tooltipText={intl.formatMessage({ id: 'filePanel.switchToBranchTitle2' })}
                              >
                                <Dropdown.Item
                                  onClick={() => {
                                    switchToBranch(branch)
                                  }}
                                  className='p-1'
                                >
                                  <div data-id={`workspaceGit-${branch.name}`}>
                                    {currentBranch && currentBranch.name === branch.name ? (
                                      <span className="ms-1">
                                        &#10003; <i className="far fa-code-branch"></i>
                                        <span className="ps-1">{branch.name}</span>
                                      </span>
                                    ) : (
                                      <span className="ps-3">
                                        <i className="far fa-code-branch"></i>
                                        <span className="ps-1">{branch.name}</span>
                                      </span>
                                    )}
                                  </div>
                                </Dropdown.Item>
                              </CustomTooltip>
                            )
                          })
                        ) : (
                          <Dropdown.Item onClick={switchToNewBranch}>
                            <div className="ps-1 pe-1" data-id="workspaceGitCreateNewBranch">
                              <i className="fas fa-code-branch pe-2"></i>
                              <span>
                                <FormattedMessage id="filePanel.createBranch" />: {branchFilter} from '{currentBranch && currentBranch.name}'
                              </span>
                            </div>
                          </Dropdown.Item>
                        )}
                      </div>
                      {(selectedWorkspace.branches || []).length > 4 && (
                        <button className="btn btn-sm w-100" style={{ cursor: "pointer" }} onClick={showAllBranches}>
                          <FormattedMessage id="filePanel.viewAllBranches" />
                        </button>
                      )}
                    </div>
                  </Dropdown.Menu>
                </Dropdown>
              </div>
            </CustomTooltip>
          </div>
        </div>
      )}
      {state.showContextMenu && (
        <FileExplorerContextMenu
          actions={(global.fs.focusElement.length > 1 || feTarget.length > 1) ? state.actions.filter((item) => item.multiselect) : state.actions.filter((item) => !item.multiselect)}
          hideContextMenu={hideContextMenu}
          createNewFile={handleNewFileInput}
          createNewFolder={handleNewFolderInput}
          deletePath={deletePath}
          renamePath={editModeOn}
          runScript={runScript}
          signTypedData={signTypedData}
          copy={handleCopyClick}
          paste={handlePasteClick}
          copyFileName={handleCopyFileNameClick}
          copyPath={handleCopyFilePathClick}
          emit={emitContextMenuEvent}
          pageX={state.focusContext.x}
          pageY={state.focusContext.y}
          path={state.focusContext.element}
          type={state.focusContext.type}
          focus={global.fs.focusElement}
          uploadFile={uploadFile}
          downloadPath={downloadPath}
        />
      )}
    </div>
  )
}

export default Workspace
