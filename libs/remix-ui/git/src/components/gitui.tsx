import React, { useEffect, useReducer, useState, useContext } from 'react'
import { add, addall, checkout, checkoutfile, commit, createBranch, rm, getCommitChanges, diff, resolveRef, getBranchCommits, getBranches, saveAuthor, sendToGitLog, clearGitLog, getFileStatusMatrix, init, showAlert, gitlog, setStateGitLogCount } from '../lib/gitactions'
import { loadFiles, setCallBacks } from '../lib/listeners'
import { openDiff, openFile, openFolderInSameWindow, setModifiedDecorator, setPlugin, setUntrackedDecorator, statusChanged } from '../lib/pluginActions'
import { gitActionsContext, pluginActionsContext } from '../state/context'
import { gitReducer } from '../state/gitreducer'
import { IGitUi, defaultGitState, gitState, gitUIPanels } from '../types'
import { Accordion } from 'react-bootstrap'
import { CommitMessage } from './buttons/commitmessage'
import { Commits } from './panels/commits'
import { Branches } from './panels/branches'
import { SourceControlNavigation } from './navigation/sourcecontrol'
import { BranchesNavigation } from './navigation/branches'
import { CommitsNavigation } from './navigation/commits'
import { SetupNavigation } from './navigation/setup'
import { LogNavigation } from './navigation/log'
import LogViewer from './panels/log'
import { BranchHeader } from './branchHeader'
import { SourceControl } from './panels/sourcontrol'
import { GitCredentials } from './panels/credentials'
import { Setup } from './panels/setup'
import { Init } from './panels/init'
import { Disabled } from './disabled'
import { appActionTypes, AppContext, appPlatformTypes, platformContext } from '@remix-ui/app'
import { Version } from './panels/version'
import '../style/index.css'

export const gitPluginContext = React.createContext<gitState>(defaultGitState)

export const GitUI = (props: IGitUi) => {
  const plugin = props.plugin
  const [gitState, gitDispatch] = useReducer(gitReducer, defaultGitState)
  const [activePanel, setActivePanel] = useState<string>("0")
  const [needsInit, setNeedsInit] = useState<boolean>(true)
  const [appLoaded, setAppLoaded] = useState<boolean>(false)
  const appContext = useContext(AppContext)

  const platform = useContext(platformContext)
  const setup = gitState.author !== null && !(gitState.author.name && gitState.author.email)

  useEffect(() => {
    plugin.emit('statusChanged', {
      key: 'loading',
      type: 'info',
      title: 'Loading Git Plugin'
    })
    setTimeout(() => {
      setAppLoaded(true)
    }, 2000)
  }, [])

  useEffect(() => {
    if (!appLoaded) return
    setCallBacks(plugin, gitDispatch, setActivePanel, platform)
    setPlugin(plugin)
  }, [appLoaded])

  useEffect(() => {
    if (!appLoaded) return
    gitlog(gitState.gitLogCount)
  }, [gitState.timestamp, gitState.gitLogCount])

  useEffect(() => {
    if (!appLoaded) return
    async function setDecorators(gitState: gitState) {
      await plugin.call('fileDecorator', 'clearFileDecorators')
      await setModifiedDecorator(gitState.modified)
      await setUntrackedDecorator(gitState.untracked)
    }

    setTimeout(() => {
      setDecorators(gitState)
    })

  }, [gitState.fileStatusResult])

  useEffect(() => {
    if (!appLoaded) return
    let needsInit = false
    if (!(gitState.currentBranch && gitState.currentBranch.name !== '') && (!gitState.currentHead || gitState.currentHead === '')) {
      needsInit = true
    }

    setNeedsInit(needsInit)
    appContext.appStateDispatch({ type: appActionTypes.setNeedsGitInit, payload: needsInit })
    appContext.appStateDispatch({ type: appActionTypes.setCurrentBranch, payload: gitState.currentBranch || null })

  }, [gitState.currentBranch, gitState.currentHead])

  useEffect(() => {
    appContext.appStateDispatch({ type: appActionTypes.setCanUseGit, payload: gitState.canUseApp })
  },[gitState.canUseApp])

  const gitActionsProviderValue = {
    commit,
    addall,
    add,
    checkoutfile,
    rm,
    checkout,
    createBranch,
    getCommitChanges,
    getBranchCommits,
    diff,
    resolveRef,
    getBranches,
    sendToGitLog,
    clearGitLog,
    getFileStatusMatrix,
    gitlog,
    init,
    setStateGitLogCount
  }

  const pluginActionsProviderValue = {
    statusChanged,
    loadFiles,
    openFile,
    openDiff,
    saveAuthor,
    showAlert,
    openFolderInSameWindow
  }

  return (
    <>{(!gitState.canUseApp) ? <Disabled></Disabled> :
      <div className="px-3">
        <gitPluginContext.Provider value={gitState}>
          <gitActionsContext.Provider value={gitActionsProviderValue}>
            <pluginActionsContext.Provider value={pluginActionsProviderValue}>
              <BranchHeader />
              {setup ? <Setup callback={setActivePanel}></Setup> : null}
              <Accordion activeKey={activePanel} defaultActiveKey="0" className="">
                {!setup && !needsInit ? <>
                  <SourceControlNavigation eventKey={gitUIPanels.SOURCECONTROL} activePanel={activePanel} callback={setActivePanel} />
                  <Accordion.Collapse className='bg-light' eventKey={gitUIPanels.SOURCECONTROL}>
                    <div className="px-2 py-2">
                      <CommitMessage />
                      <SourceControl />
                    </div>
                  </Accordion.Collapse>
                  <hr></hr>
                  <CommitsNavigation title={`COMMITS`} eventKey={gitUIPanels.COMMITS} activePanel={activePanel} callback={setActivePanel} />
                  <Accordion.Collapse className='bg-light' eventKey={gitUIPanels.COMMITS}>
                    <div className="px-2 py-2">
                      <Commits />
                    </div>
                  </Accordion.Collapse>
                  <hr></hr>
                  <BranchesNavigation eventKey={gitUIPanels.BRANCHES} activePanel={activePanel} callback={setActivePanel} />
                  <Accordion.Collapse className='bg-light' eventKey={gitUIPanels.BRANCHES}>
                    <div className="px-2 py-2">
                      <Branches />
                    </div>
                  </Accordion.Collapse>
                  <hr></hr>
                </> : null}
                {needsInit ? <>
                  <Init />
                  <hr></hr>
                </> : null}
                <SetupNavigation eventKey={gitUIPanels.SETUP} activePanel={activePanel} callback={setActivePanel} />
                <Accordion.Collapse className='bg-light' eventKey={gitUIPanels.SETUP}>
                  <div className="px-2 py-2">
                    <GitCredentials />
                  </div>
                </Accordion.Collapse>
                <hr></hr>
                <LogNavigation eventKey={gitUIPanels.LOG} activePanel={activePanel} callback={setActivePanel} />
                <Accordion.Collapse className='bg-light' eventKey={gitUIPanels.LOG}>
                  <div className="px-2 py-2">
                    <LogViewer />
                  </div>
                </Accordion.Collapse>
              </Accordion>
              { platform === appPlatformTypes.desktop &&
                <Version /> }
            </pluginActionsContext.Provider>
          </gitActionsContext.Provider>
        </gitPluginContext.Provider>
      </div>}
    </>
  )
}
