import React, { useState } from 'react'
import DropdownMenu, { MenuItem } from './DropdownMenu'
import { ArrowRightBig, SettingsLogo, TsLogo } from '@remix-ui/tabs'

interface CompileDropdownProps {
  tabPath?: string
  plugin?: any
  disabled?: boolean
  setCompileState: (state: 'idle' | 'compiling' | 'compiled') => void
}

export const CompileDropdown: React.FC<CompileDropdownProps> = ({ tabPath, plugin, disabled, setCompileState }) => {
  const [scriptFiles, setScriptFiles] = useState<string[]>([])

  const compileThen = async (nextAction: () => void, actionName: string) => {
    setCompileState('compiling')

    try {
      await plugin.call('fileManager', 'saveCurrentFile')
      await plugin.call('manager', 'activatePlugin', 'solidity')

      const startedAt = Date.now()
      const targetPath = tabPath || ''

      const waitForFreshCompilationResult = async (
        path: string,
        startMs: number,
        maxWaitMs = 1500,
        intervalMs = 120
      ) => {
        const norm = (p: string) => p.replace(/^\/+/, '')
        const fileName = (norm(path).split('/').pop() || norm(path)).toLowerCase()
        const hasFile = (res: any) => {
          if (!res) return false
          const inContracts =
            res.contracts && typeof res.contracts === 'object' &&
            Object.keys(res.contracts).some(k => k.toLowerCase().endsWith(fileName) || norm(k).toLowerCase() === norm(path).toLowerCase())
          const inSources =
            res.sources && typeof res.sources === 'object' &&
            Object.keys(res.sources).some(k => k.toLowerCase().endsWith(fileName) || norm(k).toLowerCase() === norm(path).toLowerCase())
          return inContracts || inSources
        }

        let last: any = null
        const until = startMs + maxWaitMs
        while (Date.now() < until) {
          try {
            const res = await plugin.call('solidity', 'getCompilationResult')
            last = res
            const ts = (res && (res.timestamp || res.timeStamp || res.time || res.generatedAt)) || null
            const isFreshTime = typeof ts === 'number' ? ts >= startMs : true
            if (res && hasFile(res) && isFreshTime) return res
          } catch {}
          await new Promise(r => setTimeout(r, intervalMs))
        }
        return last
      }

      let settled = false
      let watchdog: NodeJS.Timeout | null = null
      const cleanup = () => {
        try { plugin.off('solidity', 'compilationFinished', onFinished) } catch {}
        if (watchdog) { clearTimeout(watchdog); watchdog = null }
      }

      const finishWithErrorUI = async () => {
        setCompileState('idle')
        await plugin.call('manager', 'activatePlugin', 'solidity')
        await plugin.call('menuicons', 'select', 'solidity')
        plugin.call('notification', 'toast', `Compilation failed, skipping '${actionName}'.`)
      }

      const onFinished = async () => {
        if (settled) return
        settled = true
        cleanup()

        const fresh = await waitForFreshCompilationResult(targetPath, startedAt).catch(() => null)
        if (!fresh) {
          await finishWithErrorUI()
          return
        }

        const errs = Array.isArray(fresh.errors)
          ? fresh.errors.filter((e: any) => (e.severity || e.type) === 'error')
          : []

        if (errs.length > 0) {
          await finishWithErrorUI()
          return
        }

        setCompileState('compiled')
        nextAction()
      }

      plugin.on('solidity', 'compilationFinished', onFinished)

      watchdog = setTimeout(() => { onFinished() }, 10000)

      await plugin.call('solidity', 'compile', targetPath)

    } catch (e) {
      console.error(e)
      setCompileState('idle')
    }
  }

  const fetchScripts = async () => {
    try {
      let files = {}
      const exists = await plugin.call('fileManager', 'exists', 'scripts')
      if (exists) {
        files = await plugin.call('fileManager', 'readdir', 'scripts')
      }
      const tsFiles = Object.keys(files).filter(f => f.endsWith('.ts'))
      setScriptFiles(tsFiles)
    } catch (err) {
      console.error("Failed to read scripts directory:", err)
    }
  }

  const runScript = async (path: string) => {
    await compileThen(async () => {
      const content = await plugin.call('fileManager', 'readFile', path)
      await plugin.call('scriptRunnerBridge', 'execute', content, path)
    }, 'Run Script')
  }

  const runRemixAnalysis = async () => {
    await compileThen(async () => {
      const isStaticAnalyzersActive = await plugin.call('manager', 'isActive', 'solidityStaticAnalysis')
      if (!isStaticAnalyzersActive) {
        await plugin.call('manager', 'activatePlugin', 'solidityStaticAnalysis')
      }
      await plugin.call('menuicons', 'select', 'solidityStaticAnalysis')
      setTimeout(() => plugin.call('solidityStaticAnalysis', 'analyze'), 500)
    }, 'Run Remix Analysis')
  }

  const openConfiguration = async () => {
    const isSolidityCompilerActive = await plugin.call('manager', 'isActive', 'solidity')
    if (!isSolidityCompilerActive) {
      await plugin.call('manager', 'activatePlugin', 'solidity')
    }
    plugin.call('menuicons', 'select', 'solidity')
  }

  const items: MenuItem[] = [
    {
      label: 'Compile and run script',
      icon: <ArrowRightBig />,
      dataId: 'compile-run-script-menu-item',
      submenu: scriptFiles.length > 0
        ? scriptFiles.map(f => ({
          label: f, icon: <TsLogo />,
          onClick: () => runScript(f),
          dataId: `run-script-${f.replace(/[^a-zA-Z0-9-]/g, '_')}-submenu-item` }))
        : [{ label: 'No scripts found', onClick: () => {}, dataId: 'no-scripts-found-item' }]
    },
    {
      label: 'Compile and run analysis',
      icon: <ArrowRightBig />,
      dataId: 'compile-run-analysis-menu-item',
      submenu: [
        { label: 'Run Remix Analysis', icon: <SettingsLogo />, onClick: runRemixAnalysis, dataId: 'run-remix-analysis-submenu-item' },
      ]
    },
    {
      label: 'Open compiler configuration',
      icon: <SettingsLogo />,
      onClick: openConfiguration,
      borderTop: true,
      dataId: 'open-compiler-configuration-menu-item'
    }
  ]

  return (
    <DropdownMenu
      items={items}
      disabled={disabled}
      onOpen={fetchScripts}
      triggerDataId="compile-dropdown-trigger"
      panelDataId="compile-dropdown-panel"
    />
  )
}

export default CompileDropdown
