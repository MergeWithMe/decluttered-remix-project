import { fileDecoration, FileDecorationIcons } from '@remix-ui/file-decorators'
import { CustomTooltip } from '@remix-ui/helper'

import React, { useState, useRef, useEffect, useReducer } from 'react' // eslint-disable-line
import { FormattedMessage } from 'react-intl'
import { Tab, Tabs, TabList, TabPanel } from 'react-tabs'
import './remix-ui-tabs.css'
import { CompileDropdown, RunScriptDropdown, EmptyDropdown } from '@remix-ui/tabs'
// eslint-disable-next-line @nrwl/nx/enforce-module-boundaries
import TabProxy from 'apps/remix-ide/src/app/panels/tab-proxy'

/* eslint-disable-next-line */
export interface TabsUIProps {
  tabs: Array<Tab>
  plugin: TabProxy
  onSelect: (index: number) => void
  onClose: (index: number) => void
  onReorder?: (fromIndex: number, toIndex: number) => void
  onZoomOut: () => void
  onZoomIn: () => void
  onReady: (api: any) => void
  canRunScenario: boolean
}

export interface Tab {
  id: string
  icon: string
  iconClass: string
  name: string
  title: string
  tooltip: string
  show: boolean
}
export interface TabsUIApi {
  activateTab: (name: string) => void
  active: () => string
}
interface ITabsState {
  selectedIndex: number
  fileDecorations: fileDecoration[]
  currentExt: string
  name: string
}
interface ITabsAction {
  type: string
  payload: any
  ext?: string
  name?: string
}

const initialTabsState: ITabsState = {
  selectedIndex: -1,
  fileDecorations: [],
  currentExt: '',
  name: ''
}

const tabsReducer = (state: ITabsState, action: ITabsAction) => {
  switch (action.type) {
  case 'SELECT_INDEX':
    return {
      ...state,
      currentExt: action.ext,
      selectedIndex: action.payload,
      name: action.name
    }
  case 'SET_FILE_DECORATIONS':
    return {
      ...state,
      fileDecorations: action.payload as fileDecoration[]
    }
  default:
    return state
  }
}
const PlayExtList = ['js', 'ts', 'sol', 'yul']

// a childless component: react-tabs rewrites the children of every element inside TabList, which breaks the tooltip
const NewFileButton = ({ onClick }: { onClick: () => void }) => (
  <CustomTooltip placement="bottom" tooltipId="overlay-tooltip-new-file" tooltipText={<FormattedMessage id="remixUiTabs.newFile" />}>
    <span data-id="tabsNewFile" className="btn fas fa-plus text-dark d-flex p-2 ms-1 zoom-icon-btn" onClick={onClick}></span>
  </CustomTooltip>
)

export const TabsUI = (props: TabsUIProps) => {

  const [tabsState, dispatch] = useReducer(tabsReducer, initialTabsState)
  const currentIndexRef = useRef(-1)
  const tabsRef = useRef({})
  const tabsElement = useRef(null)
  const draggedIndexRef = useRef<number>(-1)
  const [dropTarget, setDropTarget] = useState<{ index: number, side: 'before' | 'after' } | null>(null)
  const tabs = useRef(props.tabs)
  tabs.current = props.tabs // we do this to pass the tabs list to the onReady callbacks
  const canRunScenario = props.canRunScenario

  const compileSeq = useRef(0)
  const compileWatchdog = useRef<number | null>(null)
  const settledSeqRef = useRef<number>(0)

  const [compileState, setCompileState] = useState<'idle' | 'compiling' | 'compiled'>('idle')

  useEffect(() => {
    if (props.tabs[tabsState.selectedIndex] && props.tabs[tabsState.selectedIndex].show) {
      tabsRef.current[tabsState.selectedIndex].scrollIntoView({
        behavior: 'smooth',
        block: 'center'
      })
    }
  }, [tabsState.selectedIndex])

  const getFileDecorationClasses = (tab: any) => {
    const fileDecoration = tabsState.fileDecorations.find((fileDecoration: fileDecoration) => {
      if (`${fileDecoration.workspace.name}/${fileDecoration.path}` === tab.name) return true
    })
    return fileDecoration && fileDecoration.fileStateLabelClass
  }

  const getFileDecorationIcons = (tab: any) => {
    return <FileDecorationIcons file={{ path: tab.name }} fileDecorations={tabsState.fileDecorations} />
  }

  const resetTabDrag = () => {
    draggedIndexRef.current = -1
    setDropTarget(null)
  }

  const handleTabDragStart = (event: React.DragEvent, index: number) => {
    draggedIndexRef.current = index
    event.dataTransfer.effectAllowed = 'move'
    event.dataTransfer.setData('text/plain', props.tabs[index].name) // required by Firefox to start the drag
  }

  const getDropSide = (event: React.DragEvent): 'before' | 'after' => {
    const rect = event.currentTarget.getBoundingClientRect()
    return event.clientX < rect.left + rect.width / 2 ? 'before' : 'after'
  }

  const handleTabDragOver = (event: React.DragEvent, index: number) => {
    if (draggedIndexRef.current < 0) return // not a tab being dragged (e.g. a file from the OS)
    event.preventDefault()
    event.dataTransfer.dropEffect = 'move'
    const side = getDropSide(event)
    setDropTarget((current) => current && current.index === index && current.side === side ? current : { index, side })
  }

  const handleTabDrop = (event: React.DragEvent, index: number) => {
    const from = draggedIndexRef.current
    if (from < 0) return
    event.preventDefault()
    let to = getDropSide(event) === 'after' ? index + 1 : index
    if (from < to) to -= 1
    moveTab(from, to)
  }

  // the empty header space after the last tab moves the dragged tab to the end
  const isOverStrip = (event: React.DragEvent) =>
    !(event.target as HTMLElement).closest('.tab') && !!tabsElement.current && event.clientX > tabsElement.current.getBoundingClientRect().left

  const handleStripDragOver = (event: React.DragEvent) => {
    if (draggedIndexRef.current < 0 || !isOverStrip(event)) return
    event.preventDefault()
    event.dataTransfer.dropEffect = 'move'
    let lastVisible = props.tabs.length - 1
    while (lastVisible > 0 && !props.tabs[lastVisible].show) lastVisible--
    setDropTarget((current) => current && current.index === lastVisible && current.side === 'after' ? current : { index: lastVisible, side: 'after' })
  }

  const handleStripDrop = (event: React.DragEvent) => {
    const from = draggedIndexRef.current
    if (from < 0 || !isOverStrip(event)) return
    event.preventDefault()
    moveTab(from, props.tabs.length - 1)
  }

  const moveTab = (from: number, to: number) => {
    resetTabDrag()
    if (to === from) return

    // selection is index based: keep the active tab highlighted at its new position
    const activeName = active()
    const reordered = [...props.tabs]
    reordered.splice(to, 0, reordered.splice(from, 1)[0])
    const newActiveIndex = reordered.findIndex((tab) => tab.name === activeName)
    if (newActiveIndex > -1) {
      currentIndexRef.current = newActiveIndex
      dispatch({ type: 'SELECT_INDEX', payload: newActiveIndex, ext: getExt(activeName), name: activeName })
    }
    props.onReorder(from, to)
  }

  const renderTab = (tab: Tab, index) => {
    const classNameImg = 'my-1 me-1 text-dark ' + tab.iconClass
    const classNameTab = 'nav-item nav-link d-flex justify-content-center align-items-center px-2 py-1 tab' + (index === currentIndexRef.current ? ' active' : '')

    const handleTabMouseDown = (event: React.MouseEvent, tabIndex: number) => {
      if (event.button === 1) {
        event.preventDefault()
        event.stopPropagation()
        props.onClose(tabIndex)
      }
    }

    const dropClass = dropTarget && dropTarget.index === index ? ` tab-drop-${dropTarget.side}` : ''
    const draggingClass = draggedIndexRef.current === index ? ' tab-dragging' : ''

    return (
      <CustomTooltip tooltipId="tabsActive" tooltipText={tab.tooltip} tooltipClasses="text-nowrap" placement="bottom-start">
        <div
          ref={(el) => {
            tabsRef.current[index] = el
          }}
          className={classNameTab + dropClass + draggingClass}
          data-id={index === currentIndexRef.current ? 'tab-active' : ''}
          data-path={tab.name}
          draggable={!!props.onReorder}
          onDragStart={(event) => handleTabDragStart(event, index)}
          onDragOver={(event) => handleTabDragOver(event, index)}
          onDrop={(event) => handleTabDrop(event, index)}
          onDragEnd={resetTabDrag}
          onMouseDown={(event) => handleTabMouseDown(event, index)}
        >
          {tab.icon ? <img className="my-1 me-1 iconImage" src={tab.icon} /> : <i className={classNameImg}></i>}
          <span className={`title-tabs ${getFileDecorationClasses(tab)}`}>{tab.title}</span>
          {getFileDecorationIcons(tab)}
          <span
            className="close-tabs"
            data-id={`close_${tab.name}`}
            onClick={(event) => {
              props.onClose(index)
              event.stopPropagation()
            }}
          >
            <i className="text-dark fas fa-times"></i>
          </span>
        </div>
      </CustomTooltip>
    )
  }

  const active = () => {
    if (currentIndexRef.current < 0) return ''
    if (!tabs.current[currentIndexRef.current]) return ''
    return tabs.current[currentIndexRef.current].name
  }

  const activateTab = (name: string) => {
    const index = tabs.current.findIndex((tab) => tab.name === name)
    currentIndexRef.current = index
    const ext = getExt(name)
    props.plugin.emit('extChanged', ext)
    dispatch({ type: 'SELECT_INDEX', payload: index, ext: getExt(name), name })
  }

  const setFileDecorations = (fileStates: fileDecoration[]) => {
    dispatch({ type: 'SET_FILE_DECORATIONS', payload: fileStates })
  }

  const transformScroll = (event) => {
    if (!event.deltaY) {
      return
    }

    event.currentTarget.scrollLeft += event.deltaY + event.deltaX
    event.preventDefault()
  }

  useEffect(() => {
    props.onReady({
      activateTab,
      active,
      setFileDecorations
    })
    return () => {
      if (tabsElement.current) tabsElement.current.removeEventListener('wheel', transformScroll)
    }
  }, [])

  const getExt = (path) => {
    const root = path.split('#')[0].split('?')[0]
    const ext = root.indexOf('.') !== -1 ? /[^.]+$/.exec(root) : null
    if (ext) return ext[0].toLowerCase()
    else return ''
  }

  useEffect(() => {
    setCompileState('idle')
  }, [tabsState.selectedIndex])

  useEffect(() => {
    if (!props.plugin || tabsState.selectedIndex < 0) return

    const currentPath = props.tabs[tabsState.selectedIndex]?.name
    if (!currentPath) return

    const listener = (path: string) => {
      if (currentPath.endsWith(path)) {
        setCompileState('idle')
      }
    }

    props.plugin.on('editor', 'contentChanged', listener)

    return () => {
      props.plugin.off('editor', 'contentChanged')
    }
  }, [tabsState.selectedIndex, props.plugin, props.tabs])

  const handleRunScript = async (runnerKey: string) => {
    if (runnerKey === 'new_script') {
      try {
        const path = 'scripts'
        let newScriptPath = `${path}/new_script.ts`
        let counter = 1

        while (await props.plugin.call('fileManager', 'exists', newScriptPath)) {
          newScriptPath = `${path}/new_script_${counter}.ts`
          counter++
        }

        const boilerplateContent = `// This script can be used to deploy and interact with your contracts.

(async () => {
    try {
        console.log('Running script...')
    } catch (e) {
        console.error(e.message)
    }
})()`

        await props.plugin.call('fileManager', 'writeFile', newScriptPath, boilerplateContent)
      } catch (e) {
        console.error(e)
        props.plugin.call('notification', 'toast', `Error creating new script: ${e.message}`)
      }
      return
    }

    const path = active().substr(active().indexOf('/') + 1)
    if (!path || !PlayExtList.includes(getExt(path))) {
      props.plugin.call('notification', 'toast', 'A runnable file (.js, .ts) must be selected.')
      return
    }

    try {
      setCompileState('compiling')

      const configurations = await props.plugin.call('scriptRunnerBridge', 'getConfigurations')

      const selectedConfig = configurations.find(c => c.name === runnerKey)
      if (!selectedConfig) {
        throw new Error(`Runner configuration "${runnerKey}" not found.`)
      }

      await props.plugin.call('scriptRunnerBridge', 'selectScriptRunner', selectedConfig)

      const content = await props.plugin.call('fileManager', 'readFile', path)
      await props.plugin.call('scriptRunnerBridge', 'execute', content, path)

      setCompileState('compiled')
    } catch (e) {
      console.error(e)
      props.plugin.call('notification', 'toast', `Error running script: ${e.message}`)
      setCompileState('idle')
    }
  }

  const waitForFreshCompilationResult = async (
    mySeq: number,
    targetPath: string,
    startMs: number,
    maxWaitMs = 1500,
    intervalMs = 120
  ) => {
    const norm = (p: string) => p.replace(/^\/+/, '')
    const fileName = norm(targetPath).split('/').pop() || norm(targetPath)

    const hasFile = (res: any) => {
      if (!res) return false
      const byContracts =
        res.contracts && typeof res.contracts === 'object' &&
        Object.keys(res.contracts).some(k => k.endsWith(fileName) || norm(k) === norm(targetPath))
      const bySources =
        res.sources && typeof res.sources === 'object' &&
        Object.keys(res.sources).some(k => k.endsWith(fileName) || norm(k) === norm(targetPath))
      return byContracts || bySources
    }

    let last: any = null
    const until = startMs + maxWaitMs
    while (Date.now() < until) {
      if (mySeq !== compileSeq.current) return null
      try {
        const res = await props.plugin.call('solidity', 'getCompilationResult')
        last = res
        const ts = (res && (res.timestamp || res.timeStamp || res.time || res.generatedAt)) || null
        const isFreshTime = typeof ts === 'number' ? ts >= startMs : true
        if (res && hasFile(res) && isFreshTime) return res
      } catch { }
      await new Promise(r => setTimeout(r, intervalMs))
    }
    return last
  }

  const attachCompilationListener = (mySeq: number, path: string, startedAt: number) => {
    try { props.plugin.off('solidity', 'compilationFinished') } catch { }

    const onFinished = async (_success: boolean) => {
      if (mySeq !== compileSeq.current || settledSeqRef.current === mySeq) return

      if (compileWatchdog.current) {
        clearTimeout(compileWatchdog.current)
        compileWatchdog.current = null
      }

      const fresh = await waitForFreshCompilationResult(mySeq, path, startedAt)

      if (!fresh) {
        setCompileState('idle')
        await props.plugin.call('manager', 'activatePlugin', 'solidity')
        await props.plugin.call('menuicons', 'select', 'solidity')
      } else {
        const errs = Array.isArray(fresh.errors) ? fresh.errors.filter((e: any) => (e.severity || e.type) === 'error') : []
        if (errs.length > 0) {
          setCompileState('idle')
          await props.plugin.call('manager', 'activatePlugin', 'solidity')
          await props.plugin.call('menuicons', 'select', 'solidity')
        } else {
          setCompileState('compiled')
        }
      }
      settledSeqRef.current = mySeq
      try { props.plugin.off('solidity', 'compilationFinished') } catch { }
    }
    props.plugin.on('solidity', 'compilationFinished', onFinished)
  }

  const handleRunScenario = async () => {
    try {
      const currentFile = await props.plugin.call('fileManager', 'getCurrentFile')
      if (!currentFile) {
        await props.plugin.call('notification', 'toast', 'No file selected.')
        return
      }
      setCompileState('compiling')
      await props.plugin.call('udappTransactions', 'runScenario', currentFile)
      setCompileState('compiled')
    } catch (error) {
      console.error('Error running scenario:', error)
      await props.plugin.call('notification', 'toast', `Error running scenario: ${error.message}`)
      setCompileState('idle')
    }
  }

  const handleCompileClick = async () => {
    if (canRunScenario) {
      await handleRunScenario()
      return
    }

    setCompileState('compiling')
    try {
      const activePathRaw = active()
      if (!activePathRaw || activePathRaw.indexOf('/') === -1) {
        setCompileState('idle')
        props.plugin.call('notification', 'toast', 'No file selected.')
        return
      }
      const path = activePathRaw.substr(activePathRaw.indexOf('/') + 1)

      if (tabsState.currentExt === 'js' || tabsState.currentExt === 'ts') {
        try {
          const content = await props.plugin.call('fileManager', 'readFile', path)
          await props.plugin.call('scriptRunnerBridge', 'execute', content, path)
          setCompileState('compiled')
        } catch (e) {
          console.error(e)
          props.plugin.call('notification', 'toast', `Script error: ${e.message}`)
          setCompileState('idle')
        }
        return
      }

      if (tabsState.currentExt !== 'sol' && tabsState.currentExt !== 'yul') {
        setCompileState('idle')
        return
      }

      await props.plugin.call('fileManager', 'saveCurrentFile')
      await props.plugin.call('manager', 'activatePlugin', 'solidity')

      const mySeq = ++compileSeq.current
      const startedAt = Date.now()

      attachCompilationListener(mySeq, path, startedAt)

      if (compileWatchdog.current) clearTimeout(compileWatchdog.current)
      compileWatchdog.current = window.setTimeout(async () => {
        if (mySeq !== compileSeq.current || settledSeqRef.current === mySeq) return
        const maybe = await props.plugin.call('solidity', 'getCompilationResult').catch(() => null)
        if (maybe) {
          const fresh = await waitForFreshCompilationResult(mySeq, path, startedAt, 400, 120)
          if (fresh) {
            const errs = Array.isArray(fresh.errors) ? fresh.errors.filter((e: any) => (e.severity || e.type) === 'error') : []
            setCompileState(errs.length ? 'idle' : 'compiled')
            if (errs.length) {
              await props.plugin.call('manager', 'activatePlugin', 'solidity')
              await props.plugin.call('menuicons', 'select', 'solidity')
            }
            settledSeqRef.current = mySeq
            return
          }
        }
        setCompileState('idle')
        await props.plugin.call('manager', 'activatePlugin', 'solidity')
        await props.plugin.call('menuicons', 'select', 'solidity')
        settledSeqRef.current = mySeq
        try { props.plugin.off('solidity', 'compilationFinished') } catch { }
      }, 3000)

      await props.plugin.call('solidity', 'compile', path).catch((error) => {
        props.plugin.call('notification', 'toast', error.message)
      })
    } catch (e) {
      console.error(e)
      setCompileState('idle')
    }
  }

  const isScript = tabsState.currentExt === 'js' || tabsState.currentExt === 'ts'
  const isSolidity = tabsState.currentExt === 'sol' || tabsState.currentExt === 'yul'
  const isPlayable = PlayExtList.includes(tabsState.currentExt)
  const isBusy = compileState === 'compiling'

  let mainLabel = ''
  if (canRunScenario) {
    mainLabel = isBusy ? 'Running...' : 'Run'
  } else if (isScript) {
    mainLabel = 'Run script'
  } else {
    mainLabel = isBusy ? 'Compiling...' : compileState === 'compiled' ? 'Compiled' : 'Compile'
  }

  let dropDown
  if (isScript) {
    dropDown = (
      <RunScriptDropdown
        plugin={props.plugin}
        onRun={handleRunScript}
        disabled={isBusy}
      />
    )
  } else if (isSolidity) {
    dropDown = (
      <CompileDropdown
        tabPath={active().substr(active().indexOf('/') + 1, active().length)}
        plugin={props.plugin}
        disabled={isBusy}
        setCompileState={setCompileState}
      />
    )
  } else {
    dropDown = <EmptyDropdown />
  }

  return (
    <div
      className="remix-ui-tabs justify-content-between border-bottom header nav-tabs d-flex"
      data-id="tabs-component"
      onDragOver={handleStripDragOver}
      onDrop={handleStripDrop}
    >
      <div className="d-flex flex-row" style={{ maxWidth: 'fit-content', width: '99%' }}>
        <div className="d-flex flex-row justify-content-center align-items-center m-1 me-0">
          <div className="d-flex align-items-center m-1">
            <div className="btn-group" role="group" data-id="compile_group" aria-label="compile group">
              <CustomTooltip
                placement="bottom"
                tooltipId="overlay-tooltip-run-script"
                tooltipText={
                  <span>
                    {isScript ? (
                      <FormattedMessage id="remixUiTabs.tooltipText1" />
                    ) : isSolidity ? (
                      <FormattedMessage id="remixUiTabs.tooltipText2" />
                    ) : (
                      <FormattedMessage id="remixUiTabs.tooltipText3" />
                    )}
                  </span>
                }
              >
                <button
                  className="btn btn-primary d-flex align-items-center justify-content-center"
                  data-id="compile-action"
                  style={{
                    padding: '4px 8px',
                    height: '1.75rem',
                    fontFamily: 'Nunito Sans, sans-serif',
                    fontSize: '0.75rem',
                    fontWeight: 700,
                    lineHeight: '0.875rem',
                    whiteSpace: 'nowrap',
                    borderRadius: '4px 0 0 4px'
                  }}
                  disabled={isBusy || !(isPlayable || canRunScenario)}
                  onClick={handleCompileClick}
                >
                  <i className={compileState === 'compiled' ? 'fas fa-check' : 'fas fa-play'}></i>
                  <span className="ms-2" style={{ lineHeight: '0.75rem', position: 'relative', top: '1px' }}>
                    {mainLabel}
                  </span>
                </button>
              </CustomTooltip>
            </div>
            {dropDown}
          </div>
          <div className="d-flex align-items-center" style={{ height: "3em" }}>
            <CustomTooltip placement="bottom" tooltipId="overlay-tooltip-zoom-out" tooltipText={<FormattedMessage id="remixUiTabs.zoomOut" />}>
              <span data-id="tabProxyZoomOut" className="btn fas fa-search-minus text-dark d-flex p-2 zoom-icon-btn" onClick={() => props.onZoomOut()}></span>
            </CustomTooltip>
            <CustomTooltip placement="bottom" tooltipId="overlay-tooltip-run-zoom-in" tooltipText={<FormattedMessage id="remixUiTabs.zoomIn" />}>
              <span data-id="tabProxyZoomIn" className="btn fas fa-search-plus text-dark d-flex p-2 zoom-icon-btn" onClick={() => props.onZoomIn()}></span>
            </CustomTooltip>
          </div>
        </div>
        <Tabs
          className="tab-scroll"
          selectedIndex={tabsState.selectedIndex}
          domRef={(domEl) => {
            if (tabsElement.current) return
            tabsElement.current = domEl
            tabsElement.current.addEventListener('wheel', transformScroll)
          }}
          onSelect={(index) => {
            props.onSelect(index)
            currentIndexRef.current = index
            const ext = getExt(props.tabs[currentIndexRef.current].name)
            props.plugin.emit('extChanged', ext)
            dispatch({
              type: 'SELECT_INDEX',
              payload: index,
              ext: getExt(props.tabs[currentIndexRef.current].name)
            })
            setCompileState('idle')
          }}
        >
          <TabList className="d-flex flex-row align-items-center">
            {props.tabs.map((tab, i) => (
              <Tab className={tab.show ? '' : 'd-none'} key={tab.name} data-id={tab.id}>
                {renderTab(tab, i)}
              </Tab>
            ))}
            <NewFileButton
              onClick={async () => {
                await props.plugin.call('menuicons', 'select', 'filePanel')
                await props.plugin.call('filePanel', 'createNewFile')
              }}
            />
            <div style={{ minWidth: '4rem', height: '1rem' }} id="dummyElForLastXVisibility"></div>
          </TabList>
          {props.tabs.map((tab) => (
            <TabPanel className={tab.show ? '' : 'd-none'} key={tab.name}></TabPanel>
          ))}
        </Tabs>
      </div>
    </div>
  )
}

export default TabsUI
