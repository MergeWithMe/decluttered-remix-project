import React from 'react' // eslint-disable-line
import { ViewPlugin } from '@remixproject/engine-web'
import * as packageJson from '../../../../../package.json'
import { RemixUiSettings, writeDefaultSettings } from '@remix-ui/settings' //eslint-disable-line

const profile = {
  name: 'settings',
  displayName: 'Settings',
  methods: ['get'],
  events: ['configChanged', 'textWrapChoiceUpdated', 'textSizeChanged', 'codeColorsChanged'],
  icon: 'assets/img/settings.webp',
  description: 'Remix-IDE settings',
  kind: 'settings',
  location: 'mainPanel',
  version: packageJson.version,
  permission: true,
  maintainedBy: 'Remix',
  show: false
}

export default class SettingsTab extends ViewPlugin {
  config: any

  constructor(config) {
    super(profile)
    this.config = config
    writeDefaultSettings(config)
    this.config.events.on('configChanged', (changedConfig) => {
      this.emit('configChanged', changedConfig)
    })
  }

  render() {
    return (
      <div id="settingsTab" className="bg-light h-100 overflow-auto">
        <RemixUiSettings plugin={this} config={this.config} />
      </div>
    )
  }

  get(key) {
    return this.config.get(key)
  }
}
