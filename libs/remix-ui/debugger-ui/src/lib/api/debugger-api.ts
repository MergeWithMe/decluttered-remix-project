import { init , traceHelper, TransactionDebugger as Debugger, OffsetToLineColumnConverterFn } from '@remix-project/remix-debug'
import { CompilerAbstract } from '@remix-project/remix-solidity'
import { lineText } from '@remix-ui/editor'
import { util } from '@remix-project/remix-lib'
import { toChecksumAddress } from '@ethereumjs/util'
import { BrowserProvider, ethers } from 'ethers'
const { toHexPaddedString } = util

export const DebuggerApiMixin = (Base) => class extends Base {

  offsetToLineColumnConverter: OffsetToLineColumnConverterFn
  initialWeb3: BrowserProvider
  debuggerBackend: Debugger
  web3Provider: any
  currentSourceLocation: any
  panelRendered: Promise<void>
  onPanelRendered: () => void

  initDebuggerApi () {
    const self = this
    this.panelRendered = new Promise((resolve) => { this.onPanelRendered = resolve })
    this.web3Provider = {
      async request (payload) {
        const ret = await self.call('web3Provider', 'sendAsync', payload)
        return ret.result
      }

    }
    this._web3 = new ethers.BrowserProvider(this.web3Provider)
    // this._web3 can be overwritten and reset to initial value in 'debug' method
    this.initialWeb3 = this._web3
    init.extendProvider(this._web3)

    this.offsetToLineColumnConverter = {
      async offsetToLineColumn (rawLocation, file, sources, asts) {
        return await self.call('offsetToLineColumnConverter', 'offsetToLineColumn', rawLocation, file, sources, asts)
      }
    }
  }

  // on()
  // call()
  // onDebugRequested()
  // onRemoveHighlights()

  web3 () {
    return this._web3
  }

  async discardHighlight () {
    await this.call('editor', 'discardHighlight')
    await this.call('editor', 'discardLineTexts' as any)
  }

  getCurrentSourceLocation () {
    return this.currentSourceLocation
  }

  getStackAt (vmtraceIndex: number) {
    return this.debuggerBackend.debugger.traceManager.getStackAt(vmtraceIndex)
  }

  async highlight (lineColumnPos, path, rawLocation, stepDetail, lineGasCost, origin?, step?) {
    // Pass the main contract being debugged as the origin for proper resolution
    await this.call('editor', 'highlight', lineColumnPos, path, '', { focus: true, origin })

    // Get current step index from debugger backend if not provided
    let currentStep = step
    if (currentStep === undefined && this.debuggerBackend && this.debuggerBackend.step_manager) {
      currentStep = this.debuggerBackend.step_manager.currentStepIndex
    }

    const label = `${stepDetail.op} costs ${stepDetail.gasCost} gas - this line costs ${lineGasCost} gas - ${stepDetail.gas} gas left`
    const linetext: lineText = {
      content: label,
      position: lineColumnPos,
      hide: false,
      className: 'text-muted small',
      afterContentClassName: 'text-muted small fas fa-gas-pump ps-4',
      from: 'debugger',
      hoverMessage: [{
        value: label,
      },
      ],
    }
    await this.call('editor', 'addLineText' as any, linetext, path)
    this.currentSourceLocation = {
      line: lineColumnPos.start.line + 1,
      path,
      stepDetail,
      lineGasCost,
      origin,
      step: currentStep
    }
  }

  async getFile (path) {
    return await this.call('fileManager', 'getFile', path)
  }

  async setFile (path, content) {
    await this.call('fileManager', 'setFile', path, content)
  }

  onBreakpointCleared (listener) {
    this.onBreakpointClearedListener = listener
  }

  onBreakpointAdded (listener) {
    this.onBreakpointAddedListener = listener
  }

  onEditorContentChanged (listener) {
    this.onEditorContentChangedListener = listener
  }

  onDebugRequested (listener) {
    this.onDebugRequestedListener = listener
    this.onPanelRendered()
  }

  onRemoveHighlights (listener) {
    this.onRemoveHighlightsListener = listener
  }

  setCache (key: string, value: any) {
    const ttlMs = 1 * 24 * 60 * 60 * 1000 // 1 day
    return this.call('indexedDbCache', 'setWithTTL', key, value, ttlMs, 'debugger')
  }

  getCache (key: string) {
    return this.call('indexedDbCache', 'get', key, 'debugger')
  }

  /**
   * Looks up the compilation result of a contract among everything compiled in this session.
   * Falls back to the last compilation: for internal calls the only available
   * artifact can be the interface, its source still allows to step over the call.
   */
  async getCompilationResult (address, receipt) {
    const target = (address && traceHelper.isContractCreation(address)) ? receipt.contractAddress : address
    const targetAddress = target || receipt.contractAddress || receipt.to
    let output = await this.call('compilerArtefacts', 'get', targetAddress)
    if (!output) {
      const code = await this._web3.getCode(targetAddress)
      const contractData = await this.call('compilerArtefacts', 'getContractDataFromByteCode', code)
      if (contractData) {
        output = await this.call('compilerArtefacts', 'getCompilerAbstract', contractData.file)
        if (output) await this.call('compilerArtefacts', 'addResolvedContract', toChecksumAddress(targetAddress), output)
      } else {
        output = await this.call('compilerArtefacts', 'get', '__last')
      }
    }
    if (output) {
      return new CompilerAbstract(output.languageversion, output.data, output.source, null, this as any)
    }
    return null
  }

  async getTrace (hash) {
    if (!hash) return
    const provider = this.web3()
    const currentReceipt = await provider.getTransactionReceipt(hash)
    const debug = new Debugger({
      web3: provider,
      offsetToLineColumnConverter: this.offsetToLineColumnConverter,
      compilationResult: async (address) => {
        try {
          return await this.getCompilationResult(address, currentReceipt)
        } catch (e) {
          console.error(e)
        }
        return null
      },
      debugWithGeneratedSources: false
    })
    const trace = await debug.debugger.traceManager.getTrace(hash)
    trace.structLogs = trace.structLogs.map((step) => {
      const stack = []
      for (const prop in step.stack) {
        if (prop !== 'length') {
          stack.push(toHexPaddedString(step.stack[prop]))
        }
      }
      step.stack = stack
      return step
    })
    return trace
  }

  async debug (hash, provider?: BrowserProvider) {
    this._web3 = provider || this.initialWeb3
    init.extendProvider(this._web3)
    await this.panelRendered // the first request comes right after the activation, before there is a panel
    this.debuggerBackend = await this.onDebugRequestedListener(hash, this._web3)
  }

  onActivation () {
    this.on('editor', 'breakpointCleared', (fileName, row) => { if (this.onBreakpointClearedListener) this.onBreakpointClearedListener(fileName, row) })
    this.on('editor', 'breakpointAdded', (fileName, row) => { if (this.onBreakpointAddedListener) this.onBreakpointAddedListener(fileName, row) })
    this.on('editor', 'contentChanged', () => { if (this.onEditorContentChangedListener) this.onEditorContentChangedListener() })
    this.currentSourceLocation = null
  }

  onDeactivation () {
    if (this.onRemoveHighlightsListener) this.onRemoveHighlightsListener()
    this.off('editor', 'breakpointCleared')
    this.off('editor', 'breakpointAdded')
    this.off('editor', 'contentChanged')
    this.currentSourceLocation = null
  }

  async onStartDebugging (debuggerBackend: any) {
    this.currentSourceLocation = null
    const pinnedPlugin = await this.call('rightSidePanel', 'currentFocus')

    if (pinnedPlugin === 'debugger') {
      this.call('layout', 'maximiseRightSidePanel')
    } else {
      this.call('layout', 'maximiseSidePanel')
    }
    this.emit('startDebugging')
    this.debuggerBackend = debuggerBackend
  }

  async onStopDebugging () {
    this.currentSourceLocation = null
    const pinnedPlugin = await this.call('rightSidePanel', 'currentFocus')

    if (pinnedPlugin === 'debugger') {
      this.call('layout', 'resetRightSidePanel')
    } else {
      this.call('layout', 'resetSidePanel')
    }
    this.emit('stopDebugging')
    this.debuggerBackend = null
  }
}
