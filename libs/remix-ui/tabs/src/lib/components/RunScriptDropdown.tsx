import React, { useState } from 'react'
import DropdownMenu, { MenuItem } from './DropdownMenu'
import { ArrowRightBig, NewScript } from '@remix-ui/tabs'

interface RunScriptDropdownProps {
  disabled?: boolean
  plugin?: any
  onRun: (runnerKey: string) => void
}

interface ScriptRunner {
  name: string
  title?: string
}

const RunScriptDropdown: React.FC<RunScriptDropdownProps> = ({ plugin, disabled, onRun }) => {
  const [runners, setRunners] = useState<ScriptRunner[]>([])

  const fetchRunners = async () => {
    try {
      setRunners(await plugin.call('scriptRunnerBridge', 'getConfigurations') || [])
    } catch (e) {
      console.error('Failed to read the script runner configurations:', e)
    }
  }

  const items: MenuItem[] = [
    { label: 'Create a new script', icon: <NewScript />, onClick: () => onRun('new_script'), borderBottom: true, dataId: 'create-new-script-menu-item' },
    ...runners.map((runner) => ({
      label: `Run with ${runner.title || runner.name}`,
      icon: <ArrowRightBig />,
      onClick: () => onRun(runner.name),
      dataId: `run-with-${runner.name}-menu-item`
    }))
  ]

  return (
    <DropdownMenu
      items={items}
      disabled={disabled}
      onOpen={fetchRunners}
      triggerDataId="run-script-dropdown-trigger"
      panelDataId="run-script-dropdown-panel"
    />
  )
}

export default RunScriptDropdown
