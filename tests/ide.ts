import { test as base, expect, Locator, Page } from '@playwright/test'

/** Drives the IDE the way a user does */
export class Ide {
  /** every request that left the page for another address than the IDE itself */
  readonly otherRequests: string[] = []
  /** hosts of local nodes the test connects to */
  readonly nodes = ['127.0.0.1']
  readonly errors: string[] = []

  constructor (readonly page: Page) {
    page.on('request', (request) => {
      const { protocol, origin } = new URL(request.url())
      if (!['data:', 'blob:'].includes(protocol) && origin !== new URL(page.url()).origin && page.url() !== 'about:blank') this.otherRequests.push(request.url())
    })
    // those never reach the network
    page.on('requestfailed', (request) => {
      if (request.failure()?.errorText === 'csp') this.otherRequests.splice(this.otherRequests.indexOf(request.url()), 1)
    })
    page.on('pageerror', (error) => this.errors.push(error.stack || error.message))
    page.on('console', (message) => { if (message.type() === 'error') this.errors.push(message.text()) })
  }

  async open (path = '/') {
    await this.page.goto(path)
    await this.waitUntilLoaded()
    await this.id('toggleBottomPanelIcon').click()
    await expect(this.id('terminalCli')).toBeVisible()
  }

  async waitUntilLoaded () {
    for (const part of ['apploaded', 'workspaceloaded', 'compilerloaded']) await this.id(part).waitFor({ state: 'attached' })
  }

  id (dataId: string): Locator {
    return this.page.locator(`[data-id="${dataId}"]`)
  }

  get terminal (): Locator {
    return this.id('terminalJournal')
  }

  async showPanel (plugin: string) {
    await this.page.locator(`#icon-panel div[plugin="${plugin}"]`).click()
    await this.page.mouse.move(0, 0) // else the tooltip of the icon covers the panel
  }

  /** Types a script into the terminal; everything it logs ends up in `terminal` */
  async run (script: string) {
    await this.id('terminalCliInput').fill(script)
    await this.id('terminalCliInput').press('Escape') // closes the suggestions
    await this.id('terminalCliInput').press('Enter')
  }

  /** @returns what `remix.call` of the script runner answers */
  async call (plugin: string, method: string, ...args: unknown[]) {
    const marker = `result-${Math.random().toString(36).slice(2)}`
    await this.run(`console.log('${marker}' + JSON.stringify([await remix.call(${[plugin, method, ...args].map((arg) => JSON.stringify(arg)).join(', ')})]) + '${marker}')`)
    const pattern = new RegExp(`${marker}(.*)${marker}`, 's')
    await expect(this.terminal).toContainText(pattern)
    return JSON.parse((await this.terminal.innerText()).match(pattern)[1])[0]
  }

  async addFile (path: string, content: string) {
    await this.call('fileManager', 'writeFile', path, content)
    await this.openFile(path)
  }

  async openFile (path: string) {
    await this.call('fileManager', 'open', path)
    await expect(this.page.locator('#editorView .d-block .view-lines').first()).toBeVisible()
  }

  async compile () {
    await this.showPanel('solidity')
    await this.id('compilerContainerCompileBtn').click()
  }

  /** Picks an entry of the context menu of a file */
  async fileAction (path: string, action: string) {
    await this.id(`treeViewLitreeViewItem${path}`).click({ button: 'right' })
    await this.page.locator('#menuItemsContainer').getByText(action, { exact: true }).click()
  }

  async createWorkspace (template: string) {
    await this.id('workspacesSelect').click()
    await this.id('workspacecreate').click()
    await this.id(template).click()
  }

  async deploy (contract?: string) {
    await this.showPanel('udapp')
    await this.id('udappDeployTab').click()
    if (contract) await expect(this.id('contractDropdownToggle')).toContainText(contract)
    await this.id('deployButton').click()
  }

  async selectFork (nodeUrl: string, block: string) {
    await this.showPanel('udapp')
    await this.id('settingsSelectEnvOptions').click()
    await this.id('dropdown-item-VM_Fork').click()
    await this.id('CustomForkNodeUrl').fill(nodeUrl)
    await this.id('CustomForkBlockNumber').fill(block)
  }
}

export const test = base.extend<{ ide: Ide }>({
  ide: async ({ page }, use) => {
    const ide = new Ide(page)
    await use(ide)
    // the point of this build: nothing but the IDE itself and local nodes is ever contacted
    expect(ide.otherRequests.filter((url) => !ide.nodes.includes(new URL(url).hostname))).toEqual([])
  }
})

export { expect }
