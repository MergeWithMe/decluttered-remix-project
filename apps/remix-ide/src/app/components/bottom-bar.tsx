import React, { useState, useEffect } from 'react'
import { Plugin } from '@remixproject/engine'
import './styles/bottom-bar.css'

interface BottomBarProps {
  plugin: Plugin
}

export const BottomBar = ({ plugin }: BottomBarProps) => {
  const [isDebugging, setIsDebugging] = useState(false)
  const [isDebuggerActive, setIsDebuggerActive] = useState(false)
  const [stepManager, setStepManager] = useState<any>(null)
  const [stepState, setStepState] = useState<'initial' | 'middle' | 'end'>('initial')
  const [hasRevert, setHasRevert] = useState(false)

  useEffect(() => {
    // Check if debugger is currently active
    const checkDebuggerActive = async () => {
      try {
        const active = await plugin.call('sidePanel', 'currentFocus')
        const isDebugger = active === 'debugger'
        setIsDebuggerActive(isDebugger)
      } catch (err) {
        console.error('Failed to check debugger active state', err)
      }
    }

    checkDebuggerActive()

    // Listen for plugin activation/deactivation
    const onPluginActivated = (name: string) => {
      const isDebugger = name === 'debugger'
      setIsDebuggerActive(isDebugger)
    }

    // Listen for debugger events
    const onDebuggingStarted = async (data: any) => {
      setIsDebugging(true)
      setStepManager(data.stepManager)

      // Re-check if debugger is active when debugging starts
      try {
        // Add a small delay to allow the debugger to activate
        await new Promise(resolve => setTimeout(resolve, 100))
        const active = await plugin.call('sidePanel', 'currentFocus')
        setIsDebuggerActive(active === 'debugger')
      } catch (err) {
        console.error('Failed to check debugger active state on debugging start', err)
      }

      // When debugging starts, always start from 'initial' state (step 0)
      // The stepChanged event will update the state if needed
      setStepState('initial')

      // Register for step changes if available
      if (data.stepManager?.registerEvent) {
        data.stepManager.registerEvent('stepChanged', (step: number) => {
          // Get the latest traceLength
          const length = data.stepManager.traceLength || 0

          if (step === 0) {
            setStepState('initial')
          } else if (length > 0 && step >= length - 1) {
            setStepState('end')
          } else {
            setStepState('middle')
          }
        })

        // Register for revert warnings
        data.stepManager.registerEvent('revertWarning', (message: string) => {
          if (message && message !== '') {
            setHasRevert(true)
          } else {
            setHasRevert(false)
          }
        })
      }
    }

    const onDebuggingStopped = () => {
      setIsDebugging(false)
      setStepManager(null)
      setStepState('initial')
      setHasRevert(false)
    }

    const onShowOpcodesChanged = (showOpcodes: boolean) => {
      setStepManager((prevStepManager: any) => {
        if (!prevStepManager) return null
        return { ...prevStepManager, showOpcodes }
      })
    }

    plugin.on('sidePanel', 'pluginDisabled', onPluginActivated)
    plugin.on('sidePanel', 'focusChanged', onPluginActivated)
    plugin.on('debugger', 'debuggingStarted', onDebuggingStarted)
    plugin.on('debugger', 'debuggingStopped', onDebuggingStopped)
    plugin.on('debugger', 'showOpcodesChanged', onShowOpcodesChanged)

    return () => {
      plugin.off('sidePanel', 'pluginDisabled')
      plugin.off('sidePanel', 'focusChanged')
      plugin.off('debugger', 'debuggingStarted')
      plugin.off('debugger', 'debuggingStopped')
      plugin.off('debugger', 'showOpcodesChanged')
    }
  }, [plugin])

  // Show debugger controls when debugging AND debugger plugin is active
  if (isDebugging && isDebuggerActive) {
    return (
      <div className="bottom-bar border-top border-bottom" data-id="bottomBarPanel">
        <div className="debug-controls">
          <button
            className="btn btn-sm btn-secondary debug-btn"
            onClick={() => {
              stepManager?.jumpPreviousBreakpoint && stepManager.jumpPreviousBreakpoint()
            }
            }
            disabled={stepState === 'initial'}
            data-id="btnJumpPreviousBreakpoint"
          >
            <i className="fas fa-step-backward"></i>
            <span className="btn-label">Previous Breakpoint</span>
          </button>
          <button
            className="btn btn-sm btn-secondary debug-btn"
            onClick={() => {
              stepManager?.stepOverBack && stepManager.stepOverBack(!stepManager.showOpcodes)
            }
            }
            disabled={stepState === 'initial'}
            data-id="btnStepBackward"
          >
            <i className="fas fa-reply"></i>
            <span className="btn-label">Step Backward</span>
          </button>
          <button
            className="btn btn-sm btn-primary debug-btn"
            onClick={() => {
              stepManager?.stepIntoBack && stepManager.stepIntoBack(!stepManager.showOpcodes)
            }
            }
            disabled={stepState === 'initial'}
            data-id="btnStepBack"
          >
            <i className="fas fa-level-up-alt"></i>
            <span className="btn-label">Step Back</span>
          </button>
          <button
            className="btn btn-sm btn-primary debug-btn"
            onClick={() => {
              stepManager?.stepIntoForward && stepManager.stepIntoForward(!stepManager.showOpcodes)
            }
            }
            disabled={stepState === 'end'}
            data-id="btnStepInto"
          >
            <i className="fas fa-level-down-alt"></i>
            <span className="btn-label">Step Into</span>
          </button>
          <button
            className="btn btn-sm btn-secondary debug-btn"
            onClick={() => {
              stepManager?.stepOverForward && stepManager.stepOverForward(!stepManager.showOpcodes)
            }
            }
            disabled={stepState === 'end'}
            data-id="btnStepForward"
          >
            <i className="fas fa-share"></i>
            <span className="btn-label">Step Forward</span>
          </button>
          <button
            className="btn btn-sm btn-secondary debug-btn"
            onClick={() => {
              stepManager?.jumpNextBreakpoint && stepManager.jumpNextBreakpoint()
            }
            }
            disabled={stepState === 'end'}
            data-id="btnJumpNextBreakpoint"
          >
            <i className="fas fa-step-forward"></i>
            <span className="btn-label">Next Breakpoint</span>
          </button>
          {hasRevert && (
            <button
              className="btn btn-sm btn-warning debug-btn"
              onClick={() => {
                stepManager?.jumpToException && stepManager.jumpToException()
              }
              }
              data-id="btnJumpToRevert"
            >
              <i className="fas fa-undo"></i>
              <span className="btn-label">Jump to Revert</span>
            </button>
          )}
        </div>
      </div>
    )
  }

  return null
}

export default BottomBar
