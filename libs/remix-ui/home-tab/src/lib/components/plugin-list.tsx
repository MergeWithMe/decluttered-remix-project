import React, { useEffect, useState } from 'react'
import { FormattedMessage, useIntl } from 'react-intl'

const BUNDLED_PLUGINS = [
  { name: 'solidity', icon: 'fa-solid fa-code' },
  { name: 'udapp', icon: 'fa-solid fa-rocket' },
  { name: 'debugger', icon: 'fa-solid fa-bug' },
  { name: 'solidityStaticAnalysis', icon: 'fa-solid fa-magnifying-glass-chart' },
  { name: 'solidityUnitTesting', icon: 'fa-solid fa-vial' },
  { name: 'dgit', icon: 'fa-solid fa-code-branch' },
  { name: 'doc-gen', icon: 'fa-solid fa-book' }
]

interface BundledPlugin {
  name: string
  icon: string
  displayName: string
  description: string
}

export const PluginList = ({ plugin }: { plugin: any }) => {
  const [plugins, setPlugins] = useState<BundledPlugin[]>([])
  const intl = useIntl()

  useEffect(() => {
    const loadProfiles = async () => {
      const known: BundledPlugin[] = []
      for (const { name, icon } of BUNDLED_PLUGINS) {
        const profile = await plugin.appManager.getProfile(name)
        if (profile) known.push({ name, icon, displayName: profile.displayName || name, description: profile.description })
      }
      setPlugins(known)
    }
    loadProfiles()
  }, [])

  const open = async (name: string) => {
    await plugin.appManager.activatePlugin([name])
    plugin.verticalIcons.select(name)
  }

  return (
    <div className="ht-section">
      <div className="ht-section-header">
        <span className="ht-section-title"><FormattedMessage id="home.plugins" defaultMessage="Plugins" /></span>
      </div>
      <div className="d-flex flex-column">
        {plugins.map(({ name, icon, displayName, description }) => (
          <button className="ht-row ht-row-compact" key={name} data-id={`homeTabPlugin-${name}`} onClick={() => open(name)}>
            <span className="ht-row-icon"><i className={icon}></i></span>
            <span className="ht-row-text">
              <strong>{intl.formatMessage({ id: `${name}.displayName`, defaultMessage: displayName })}</strong>
              <small>{description}</small>
            </span>
          </button>
        ))}
      </div>
    </div>
  )
}
