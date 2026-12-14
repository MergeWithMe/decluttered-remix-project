import { Plugin } from '@remixproject/engine'
import { Profile } from '@remixproject/plugin-utils'
import { EventEmitter } from 'events'
import { QueryParams } from '@remix-project/remix-lib'

const profile: Profile = {
  name: 'layout',
  description: 'layout',
  methods: ['minimize', 'minimizeSidePanel', 'maximiseSidePanel', 'resetSidePanel', 'maximizeTerminal', 'maximiseRightSidePanel', 'resetRightSidePanel']
}

interface panelState {
  active: boolean
  plugin: Plugin
  minimized?: boolean
}
interface panels {
  tabs: panelState
  editor: panelState
  main: panelState
  bottomBar: panelState
  terminal: panelState
}

export type PanelConfiguration = {
  minimizeterminal: boolean,
  minimizesidepanel: boolean,
  embed: boolean
}

export class Layout extends Plugin {
  event: any
  // @ts-ignore
  panels: panels
  // Plugins that open the side panel wider than its default: a share of the window (coeff) or a fixed width in px
  enhanced: { [key: string]: boolean | { coeff?: number, width?: number } }
  maximized: { [key: string]: {
    maximized: boolean
    coeff?: number
  } }
  constructor () {
    super(profile)
    this.maximized = {}
    this.enhanced = {
      'dgit': true,
      'udapp': true,
      'solidity': { width: 320 }
    }
    this.event = new EventEmitter()
  }

  private showEditor() {
    this.panels.editor.active = true
    this.panels.main.active = false
    this.event.emit('change', null)
  }

  private isEnhancedPanel(name: string) {
    return Boolean(this.enhanced[name])
  }

  private getEnhancedCoeff(name: string, defaultCoeff = 0.25) {
    const config = this.enhanced[name]
    if (!config) return undefined
    if (typeof config === 'object' && typeof config.coeff === 'number') return config.coeff
    return defaultCoeff
  }

  private getEnhancedWidth(name: string) {
    const config = this.enhanced[name]
    return typeof config === 'object' && typeof config.width === 'number' ? config.width : undefined
  }

  async onActivation (): Promise<void> {
    this.on('fileManager', 'currentFileChanged', () => {
      this.showEditor()
    })
    this.on('fileManager', 'openDiff', () => {
      this.showEditor()
    })
    this.on('tabs', 'openFile', () => {
      this.showEditor()
    })
    this.on('tabs', 'switchApp', async (name: string) => {
      // 'switchApp' fires for every tab switch, including file tabs, but showContent
      // only knows about plugins rendered in mainPanel (e.g. the home tab). Skip anything else.
      const targetProfile = await this.call('manager', 'getProfile', name)
      if (targetProfile && targetProfile.location === 'mainPanel') {
        this.call('mainPanel', 'showContent', name)
        this.panels.editor.active = false
        this.panels.main.active = true
        this.event.emit('change', null)
      }
    })
    this.on('tabs', 'closeApp', (name: string) => {
      this.showEditor()
    })
    this.on('tabs', 'openDiff', () => {
      this.showEditor()
    })
    this.on('manager', 'activate', (profile: Profile) => {
      switch (profile.name) {
      case 'filePanel':
        this.call('menuicons', 'select', 'filePanel')
        break
      }
    })
    this.on('sidePanel', 'focusChanged', async (name: any) => {
      const current = await this.call('sidePanel', 'currentFocus')
      const isMaxed = await this.call('rightSidePanel', 'isRightSidePanelMaximized')
      if (isMaxed) {
        this.enhanced[current] = false
      } else {
        if (this.isEnhancedPanel(current)) {
          this.event.emit('enhancesidepanel', this.getEnhancedCoeff(current), this.getEnhancedWidth(current))
        }
      }

      if (this.maximized[current] && this.maximized[current].maximized) {
        this.event.emit('maximisesidepanel', this.maximized[current].coeff)
      }

      if (!this.enhanced[current] && (!this.maximized[current] || !this.maximized[current].maximized)) {
        this.event.emit('resetsidepanel')
      }
    })

    this.on('rightSidePanel', 'pinnedPlugin', async (name: any) => {
      const current = await this.call('rightSidePanel', 'currentFocus')
      if (this.isEnhancedPanel(current)) {
        this.event.emit('enhanceRightSidePanel', this.getEnhancedCoeff(current), this.getEnhancedWidth(current))
      }

      if (this.maximized[current] && this.maximized[current].maximized) {
        this.event.emit('maximiseRightSidePanel', this.maximized[current].coeff)
      }

      if (!this.enhanced[current] && (!this.maximized[current] || !this.maximized[current].maximized)) {
        this.event.emit('resetRightSidePanel')
      }
    })

    this.on('rightSidePanel', 'rightSidePanelShown', async () => {
      const current = await this.call('rightSidePanel', 'currentFocus')
      if (this.isEnhancedPanel(current)) {
        this.event.emit('enhanceRightSidePanel', this.getEnhancedCoeff(current), this.getEnhancedWidth(current))
      }

      if (this.maximized[current] && this.maximized[current].maximized) {
        this.event.emit('maximiseRightSidePanel', this.maximized[current].coeff)
      }

      if (!this.enhanced[current] && (!this.maximized[current] || !this.maximized[current].maximized)) {
        this.event.emit('resetRightSidePanel')
      }
    })

    this.on('settings', 'textSizeChanged', () => this.event.emit('textSizeChanged'))

    document.addEventListener('keypress', e => {
      if (e.shiftKey && e.ctrlKey) {
        if (e.code === 'KeyF') {
          // Ctrl+Shift+F
          this.call('menuicons', 'select', 'filePanel')
        }
        e.preventDefault()
      }
    })
    const queryParams = new QueryParams()
    const params = queryParams.get() as PanelConfiguration
    if (params.minimizeterminal || params.embed) {
      this.panels.terminal.minimized = true
      this.event.emit('change', this.panels)
      this.emit('change', this.panels)
    }
    if (params.minimizesidepanel || params.embed) {
      this.event.emit('minimizesidepanel')
    }
  }

  minimize (name: string, minimized:boolean): void {
    // @ts-ignore
    this.panels[name].minimized = minimized
    this.event.emit('change', this.panels)
    this.emit('change', this.panels)
  }

  async minimizeSidePanel () {
    this.event.emit('minimizesidepanel')
  }

  async maximiseSidePanel (coeff?: number) {
    const current = await this.call('sidePanel', 'currentFocus')
    this.maximized[current] = {
      maximized: true,
      coeff
    }
    this.event.emit('maximisesidepanel', coeff)
  }

  async maximiseRightSidePanel (coeff?: number) {
    const current = await this.call('rightSidePanel', 'currentFocus')
    this.maximized[current] = {
      maximized: true,
      coeff
    }
    this.event.emit('maximiseRightSidePanel', coeff)
  }

  async maximizeTerminal() {
    this.panels.terminal.minimized = false
    this.event.emit('change', this.panels)
    this.emit('change', this.panels)
  }

  async resetSidePanel () {
    const current = await this.call('sidePanel', 'currentFocus')
    this.enhanced[current] = false
    this.event.emit('resetsidepanel')
  }

  async resetRightSidePanel () {
    const current = await this.call('rightSidePanel', 'currentFocus')
    this.enhanced[current] = false
    this.event.emit('resetRightSidePanel')
  }
}
