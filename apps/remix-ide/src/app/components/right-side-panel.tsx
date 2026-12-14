// eslint-disable-next-line no-use-before-define
import React from 'react'
import { AbstractPanel } from './panel'
import { RemixPluginPanel } from '@remix-ui/panel'
import packageJson from '../../../../../package.json'
import { RemixUIPanelHeader } from '@remix-ui/panel'
import { PluginViewWrapper } from '@remix-ui/helper'
const rightSidePanel = {
  name: 'rightSidePanel',
  displayName: 'Right Side Panel',
  description: 'Remix Web3 right side panel',
  version: packageJson.version,
  methods: ['addView', 'removeView', 'currentFocus', 'pinView', 'unPinView', 'highlight',
    'getHiddenPlugin', 'togglePanel', 'isPanelHidden', 'maximizePanel', 'isRightSidePanelMaximized'
  ],
  events: []
}

export class RightSidePanel extends AbstractPanel {
  dispatch: React.Dispatch<any> = () => {}
  loggedState: Record<string, any> = {}
  rightSidePanelState: Record<string, any> = {} // pluginProfile, isHidden
  highlightStamp: number = 0
  hiddenPlugin: any = null
  isHidden: boolean = true
  isMaximized: boolean = false
  maximizedState: { leftPanelHidden: boolean, terminalPanelHidden: boolean }

  constructor() {
    super(rightSidePanel)
    this.isHidden = true
    this.hiddenPlugin = null
    this.isMaximized = false
    this.maximizedState = { leftPanelHidden: false, terminalPanelHidden: false }
  }

  async onActivation() {
    this.renderComponent()

    const panelStatesStr = window.localStorage.getItem('panelStates')
    const panelStates = panelStatesStr ? JSON.parse(panelStatesStr) : {}

    // a saved session may have pinned a plugin that is not part of this build
    const pinnedProfile = panelStates.rightSidePanel?.pluginProfile
    if (pinnedProfile && !(await this.call('manager', 'getProfile', pinnedProfile.name))) {
      panelStates.rightSidePanel = { isHidden: true, pluginProfile: null }
      window.localStorage.setItem('panelStates', JSON.stringify(panelStates))
    }

    this.on('sidePanel', 'pluginDisabled', (name: string) => {
      if (this.plugins[name] && this.plugins[name].active) {
        this.emit('unPinnedPlugin', name)
        this.events.emit('unPinnedPlugin', name)
        super.remove(name)
      }
    })

    // Generic maximize hides the terminal; showing it again restores.
    this.on('terminal', 'terminalPanelShown', () => {
      if (this.isMaximized) {
        this.maximizePanel() // This will toggle and restore the panel
      }
    })

    // Listen for file changes - auto-restore right panel if maximized when main panel is used
    this.on('fileManager', 'currentFileChanged', () => {
      if (this.isMaximized) {
        this.maximizePanel() // This will toggle and restore the panel
      }
    })

    // Listen for tab/app switches - auto-restore right panel if maximized (includes home tab, file tabs, etc.)
    this.on('tabs', 'switchApp', () => {
      if (this.isMaximized) {
        this.maximizePanel() // This will toggle and restore the panel
      }
    })

    // Initialize isHidden state from panelStates in localStorage
    if (panelStates.rightSidePanel) {
      // If no plugin profile exists, ensure the panel is hidden
      if (!panelStates.rightSidePanel.pluginProfile) {
        this.isHidden = true
        this.hiddenPlugin = null
      } else {
        this.isHidden = panelStates.rightSidePanel.isHidden || false
        // Apply d-none class to hide the panel on reload if it was hidden
        if (this.isHidden) {
          this.hiddenPlugin = panelStates.rightSidePanel.pluginProfile
        } else {
          this.hiddenPlugin = null
        }
      }

      // Sync DOM state with localStorage state
      const pinnedPanel = document.querySelector('#right-side-panel')
      if (this.isHidden) {
        pinnedPanel?.classList.add('d-none')
        this.emit('rightSidePanelHidden')
        this.events.emit('rightSidePanelHidden')
      } else {
        // Explicitly remove d-none class when panel should be visible
        pinnedPanel?.classList.remove('d-none')
        if (panelStates.rightSidePanel.pluginProfile) {
          this.emit('rightSidePanelShown')
          this.events.emit('rightSidePanelShown')
        }
      }

      // Notify vertical-icons about the pinned plugin on load
      if (panelStates.rightSidePanel.pluginProfile) {
        this.events.emit('pinnedPlugin', panelStates.rightSidePanel.pluginProfile, this.isHidden)
        this.emit('pinnedPlugin', panelStates.rightSidePanel.pluginProfile, this.isHidden)
      }
    } else {
      // Initialize with default state if not found - no plugin pinned means hidden
      this.isHidden = true
      this.hiddenPlugin = null
      // Note: pluginProfile will be set when a plugin is pinned
      panelStates.rightSidePanel = {
        isHidden: this.isHidden,
        pluginProfile: null
      }
      window.localStorage.setItem('panelStates', JSON.stringify(panelStates))
      const pinnedPanel = document.querySelector('#right-side-panel')
      pinnedPanel?.classList.add('d-none')
      this.emit('rightSidePanelHidden')
      this.events.emit('rightSidePanelHidden')
    }
  }

  async pinView (profile: any, view: any) {
    const activePlugin = this.currentFocus()

    if (activePlugin === profile.name) throw new Error(`Plugin ${profile.name} already pinned`)

    // Restore first if a different plugin is being pinned in while maximized —
    // otherwise the newly-pinned plugin's view would show up in an already-
    // hidden/maximized panel instead of a normal one.
    if (this.isMaximized) {
      await this.maximizePanel()
    }

    if (activePlugin) {
      await this.call('sidePanel', 'unPinView', this.plugins[activePlugin].profile, this.plugins[activePlugin].view)
      this.remove(activePlugin)
    }
    this.loggedState = await this.call('pluginStateLogger', 'getPluginState', profile.name)
    this.addView(profile, view)
    this.plugins[profile.name].pinned = true
    this.plugins[profile.name].active = true

    // Determine if we should show the panel when pinning
    const pinnedPanel = document.querySelector('#right-side-panel')

    // Keep panel hidden only if we're re-pinning the exact same plugin that was explicitly hidden
    const shouldStayHidden = this.isHidden && this.hiddenPlugin && this.hiddenPlugin.name === profile.name

    if (shouldStayHidden) {
      // Keep the panel hidden for the same plugin
      pinnedPanel?.classList.add('d-none')
      this.hiddenPlugin = profile
      this.isHidden = true
    } else {
      // Show the panel for any new plugin or when switching plugins
      pinnedPanel?.classList.remove('d-none')
      this.hiddenPlugin = null
      this.isHidden = false
      this.events.emit('rightSidePanelShown')
      this.emit('rightSidePanelShown')
    }
    // Save pinned plugin profile to panelStates
    const updatedPanelStates = JSON.parse(window.localStorage.getItem('panelStates') || '{}')
    updatedPanelStates.rightSidePanel = {
      isHidden: this.isHidden,
      pluginProfile: profile
    }
    window.localStorage.setItem('panelStates', JSON.stringify(updatedPanelStates))
    this.renderComponent()
    this.events.emit('pinnedPlugin', profile, this.isHidden)
    this.emit('pinnedPlugin', profile, this.isHidden)
  }

  async unPinView (profile: any) {
    const activePlugin = this.currentFocus()

    if (activePlugin !== profile.name) throw new Error(`Plugin ${profile.name} is not pinned`)

    if (this.isMaximized) {
      await this.maximizePanel()
    }

    await this.call('sidePanel', 'unPinView', profile, this.plugins[profile.name].view)
    super.remove(profile.name)
    // Clear hiddenPlugin and set panel to hidden state when no plugin is pinned
    this.hiddenPlugin = null
    this.isHidden = true
    const pinnedPanel = document.querySelector('#right-side-panel')
    pinnedPanel?.classList.add('d-none')
    const panelStates = JSON.parse(window.localStorage.getItem('panelStates') || '{}')
    panelStates.rightSidePanel = {
      isHidden: true,
      pluginProfile: null
    }
    window.localStorage.setItem('panelStates', JSON.stringify(panelStates))
    this.renderComponent()
    this.events.emit('unPinnedPlugin', profile)
    this.emit('unPinnedPlugin', profile)
    this.emit('rightSidePanelHidden')
    this.events.emit('rightSidePanelHidden')
  }

  getHiddenPlugin() {
    return this.hiddenPlugin
  }

  async togglePanel () {
    const pinnedPanel = document.querySelector('#right-side-panel')
    // Persist the hidden state to panelStates, preserving pluginProfile
    const panelStates = JSON.parse(window.localStorage.getItem('panelStates') || '{}')
    const currentPlugin = this.currentFocus()
    const pluginProfile = currentPlugin && this.plugins[currentPlugin] ? this.plugins[currentPlugin].profile : null

    // Check if no plugin is pinned
    if (!pluginProfile) {
      // Ensure the panel is hidden and toggle icon is off
      if (!this.isHidden) {
        this.isHidden = true
        pinnedPanel?.classList.add('d-none')
        this.emit('rightSidePanelHidden')
        this.events.emit('rightSidePanelHidden')
        panelStates.rightSidePanel = {
          isHidden: this.isHidden,
          pluginProfile: null
        }
        window.localStorage.setItem('panelStates', JSON.stringify(panelStates))
        this.renderComponent()
      }
      return
    }

    if (this.isHidden) {
      this.isHidden = false
      pinnedPanel?.classList.remove('d-none')
      this.emit('rightSidePanelShown')
      this.events.emit('rightSidePanelShown')
    } else {
      // Generic maximize: restore first so hiding doesn't leave the
      // editor/left-panel/terminal stuck.
      if (this.isMaximized) {
        await this.maximizePanel()
      }

      this.isHidden = true
      this.hiddenPlugin = pluginProfile
      pinnedPanel?.classList.add('d-none')
      this.emit('rightSidePanelHidden')
      this.events.emit('rightSidePanelHidden')
    }
    panelStates.rightSidePanel = {
      isHidden: this.isHidden,
      pluginProfile: pluginProfile
    }
    window.localStorage.setItem('panelStates', JSON.stringify(panelStates))
    // Re-render to update the toggle icon
    this.renderComponent()
  }

  isPanelHidden() {
    return this.isHidden
  }

  isRightSidePanelMaximized() {
    return this.isMaximized
  }

  async maximizePanel() {
    if (!this.isMaximized) {
      const leftPanelHidden = await this.call('sidePanel', 'isPanelHidden')
      const terminalPanelHidden = await this.call('terminal', 'isPanelHidden')
      this.maximizedState = { leftPanelHidden, terminalPanelHidden }
      if (!leftPanelHidden) await this.call('sidePanel', 'togglePanel')
      if (!terminalPanelHidden) await this.call('terminal', 'togglePanel')
      document.querySelector('#main-panel')?.classList.add('d-none')
      document.querySelector('#right-side-panel')?.classList.add('right-panel-maximized')
      this.isMaximized = true
      this.emit('rightSidePanelMaximized')
      this.events.emit('rightSidePanelMaximized')
    } else {
      const leftPanelHidden = await this.call('sidePanel', 'isPanelHidden')
      const terminalPanelHidden = await this.call('terminal', 'isPanelHidden')
      if (!this.maximizedState.leftPanelHidden && leftPanelHidden) await this.call('sidePanel', 'togglePanel')
      if (!this.maximizedState.terminalPanelHidden && terminalPanelHidden) await this.call('terminal', 'togglePanel')
      document.querySelector('#main-panel')?.classList.remove('d-none')
      document.querySelector('#right-side-panel')?.classList.remove('right-panel-maximized')
      this.isMaximized = false
      this.emit('rightSidePanelRestored')
      this.events.emit('rightSidePanelRestored')
    }

    this.renderComponent()
  }

  highlight () {
    // If the right side panel is hidden, unhide it when a pinned icon is clicked
    const pinnedPanel = document.querySelector('#right-side-panel')
    const isPanelHiddenInDOM = pinnedPanel?.classList.contains('d-none')

    // Check both the state variable and actual DOM state to ensure proper visibility
    if (this.isHidden || isPanelHiddenInDOM) {
      this.isHidden = false
      this.hiddenPlugin = null
      pinnedPanel?.classList.remove('d-none')
      this.emit('rightSidePanelShown')
      this.events.emit('rightSidePanelShown')

      // Update localStorage
      const panelStates = JSON.parse(window.localStorage.getItem('panelStates') || '{}')
      const currentPlugin = this.currentFocus()

      // If no plugin in panel yet, try to get from localStorage
      let pluginProfile = currentPlugin && this.plugins[currentPlugin] ? this.plugins[currentPlugin].profile : null
      if (!pluginProfile && panelStates.rightSidePanel?.pluginProfile) {
        pluginProfile = panelStates.rightSidePanel.pluginProfile
      }

      panelStates.rightSidePanel = {
        isHidden: false,
        pluginProfile: pluginProfile
      }
      window.localStorage.setItem('panelStates', JSON.stringify(panelStates))
    }

    this.highlightStamp = Date.now()
    this.renderComponent()
  }

  setDispatch (dispatch: React.Dispatch<any>) {
    this.dispatch = dispatch
  }

  render() {
    return (
      <section className='panel right-side-panel'> <PluginViewWrapper plugin={this} /></section>
    )
  }

  updateComponent(state: any) {
    const hasPlugins = state.plugins && Object.keys(state.plugins).length > 0
    return (
      <>
        {!hasPlugins && (
          <div className="d-flex justify-content-center align-items-center h-100">
            <div className="fas fa-spinner fa-pulse fa-2x text-secondary" role="status" data-id="right-side-panel-loading-spinner">
              <span className="visually-hidden">Loading...</span>
            </div>
          </div>
        )}
        <RemixPluginPanel
          header={
            !hasPlugins ? null : (
              <RemixUIPanelHeader
                sourcePlugin={this}
                plugins={state.plugins}
                pinView={this.pinView.bind(this)}
                unPinView={this.unPinView.bind(this)}
                togglePanel={this.togglePanel.bind(this)}
                maximizePanel={this.maximizePanel.bind(this)}
                isMaximized={this.isMaximized}
              />
            )
          }
          {...state}
        />
      </>
    )
  }

  renderComponent() {
    this.dispatch({
      plugins: this.plugins,
      pluginState: this.loggedState,
      highlightStamp: this.highlightStamp
    })
  }
}
