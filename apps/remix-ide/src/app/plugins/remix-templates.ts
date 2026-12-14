import { Plugin } from '@remixproject/engine'
import * as templateWithContent from '@remix-project/remix-ws-templates'

const profile = {
  name: 'remix-templates',
  displayName: 'remix-templates',
  description: 'Remix Templates plugin',
  methods: ['getTemplate', 'loadTemplateInNewWindow', 'addToCurrentElectronFolder', 'loadFilesInNewWindow', 'getTemplateReadMeFile'],
}

export class TemplatesPlugin extends Plugin {

  constructor() {
    super(profile)
  }

  async getTemplate(template: string, opts?: any) {
    const templateList = Object.keys(templateWithContent)
    if (!templateList.includes(template)) return
    opts = {
      ...opts || {},
      isElectron: true,
    }
    return await templateWithContent[template](opts, this)
  }

  async getTemplateReadMeFile(templateName: string) {
    const files = typeof templateWithContent[templateName] === 'function' ? await templateWithContent[templateName]({}, this) : { 'README.md': `# ${templateName} template` }
    const readMe = files?.['README.md'] || files?.['README.txt'] || 'No ReadMe file found'
    return { readMe, type: files['README.md'] ? 'md' : files['README.txt'] ? 'txt' : 'none' }
  }

  // electron only method

  async addToCurrentElectronFolder(template: string, opts?: any) {
    const files = await this.getTemplate(template, opts)
    this.call('electronTemplates', 'addToCurrentElectronFolder', files)
  }

  async loadTemplateInNewWindow(template: string, opts?: any) {
    const files = await this.getTemplate(template, opts)
    this.call('electronTemplates', 'loadTemplateInNewWindow', files)
  }

  async loadFilesInNewWindow(files: any) {
    this.call('electronTemplates', 'loadTemplateInNewWindow', files)
  }
}

