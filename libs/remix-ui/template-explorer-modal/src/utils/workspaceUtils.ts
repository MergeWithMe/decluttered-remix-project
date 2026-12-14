/* eslint-disable @nrwl/nx/enforce-module-boundaries */
import { WizardStrategy, GenericStrategy, RemixDefaultStrategy, TemplateCategoryStrategy, ScriptsStrategy } from '../../stategies/templateCategoryStrategy'
import { TemplateExplorerWizardAction, TemplateItem, TemplateCategory, TemplateExplorerWizardState, ContractWizardAction } from '../../types/template-explorer-types'
import { createWorkspace } from 'libs/remix-ui/workspace/src/lib/actions/workspace'
import { CreateWorkspaceDeps } from '../../types/template-explorer-types'
import { appActionTypes } from 'libs/remix-ui/app/src/lib/remix-app/actions/app'
import { appProviderContextType } from 'libs/remix-ui/app/src/lib/remix-app/context/context'
import { TemplateExplorerModalPlugin } from 'apps/remix-ide/src/app/plugins/template-explorer-modal'

export class TemplateExplorerModalFacade {
  plugin: TemplateExplorerModalPlugin
  state: TemplateExplorerWizardState
  appContext: appProviderContextType
  dispatch: (action: any) => void
  uniqueWorkspaceName: string

  constructor(plugin: any, appContext: appProviderContextType,
    dispatch: (action: any) => void, state: TemplateExplorerWizardState) {
    this.plugin = plugin
    this.appContext = appContext
    this.dispatch = dispatch
    this.state = state
    this.uniqueWorkspaceName = state.workspaceName
  }
  async createWorkspace(deps: CreateWorkspaceDeps) {
    const workspaceExists = await this.plugin.call('filePanel', 'workspaceExists', deps.workspaceName)
    if (workspaceExists) {
      this.closeWizard()
      await this.plugin.call('notification', 'alert', {
        id: 'workspaceAlreadyExistsError',
        title: 'Workspace already exists',
        message: 'Please choose a different workspace name',
        type: 'error'
      })
      return
    }
    this.dispatch({ type: TemplateExplorerWizardAction.SET_CREATING, payload: true })
    try {
      const { workspaceName, workspaceTemplateName, opts, isEmpty, cb, isGitRepo, createCommit, contractContent, contractName } = deps
      await createWorkspace(workspaceName, workspaceTemplateName, opts, isEmpty, cb, isGitRepo, createCommit, contractContent, contractName)
    } finally {
      this.dispatch({ type: TemplateExplorerWizardAction.SET_CREATING, payload: false })
    }
  }

  getUniqueWorkspaceName() {
    return this.uniqueWorkspaceName
  }

  setManageCategory(category: 'Template' | 'Files') {
    this.dispatch({ type: TemplateExplorerWizardAction.SET_MANAGE_CATEGORY, payload: category })
  }

  async closeWizard() {
    this.appContext.appStateDispatch({
      type: appActionTypes.showGenericModal,
      payload: false
    })
    this.dispatch({ type: TemplateExplorerWizardAction.RESET_STATE })
    await this.plugin.call('templateexplorermodal', 'resetFileMode')
  }

  async switchWizardScreen(dispatch: (action: any) => void, item: TemplateItem, template: TemplateCategory, templateCategoryStrategy: TemplateCategoryStrategy) {
    dispatch({ type: TemplateExplorerWizardAction.SET_WORKSPACE_NAME, payload: item.displayName })
    dispatch({ type: ContractWizardAction.CONTRACT_TYPE_UPDATED, payload: item.tagList?.[0] })
    dispatch({ type: ContractWizardAction.CONTRACT_TAG_UPDATE, payload: item.tagList?.[0] })
    dispatch({ type: TemplateExplorerWizardAction.SET_WORKSPACE_TEMPLATE, payload: item })
    dispatch({ type: TemplateExplorerWizardAction.SET_WORKSPACE_TEMPLATE_GROUP, payload: template.name })

    // If in Files mode, add to current workspace instead of creating new one
    if (this.state.manageCategory === 'Files') {
      // Exception: Templates that require customization should show UI before adding artifacts
      if (item.requiresCustomization) {
        templateCategoryStrategy.setStrategy(new WizardStrategy())
        templateCategoryStrategy.switchScreen(dispatch)
        // Don't close wizard - let user interact with customization UI
        return
      }

      // For templates without customization, add artifacts and close immediately
      templateCategoryStrategy.setStrategy(new ScriptsStrategy())
      templateCategoryStrategy.switchScreen(dispatch)
      await this.plugin.call('templateexplorermodal', 'addArtefactsToWorkspace', item.value, {}, false, (err: Error) => {
        if (err) {
          console.error(err)
        }
      })
      this.closeWizard()
      return
    }

    const category = template.name.toLowerCase()
    if (category === 'openzeppelin') {
      templateCategoryStrategy.setStrategy(new WizardStrategy())
    } else if (category === 'generic' && item.value === 'remixDefault') {
      templateCategoryStrategy.setStrategy(new RemixDefaultStrategy())
    } else {
      templateCategoryStrategy.setStrategy(new GenericStrategy())
    }
    templateCategoryStrategy.switchScreen(dispatch)
  }

  async resetExplorerWizard(dispatch: (action: any) => TemplateExplorerWizardState) {
    dispatch({ type: TemplateExplorerWizardAction.SET_WIZARD_STEP, payload: 'reset' })
    dispatch({ type: TemplateExplorerWizardAction.SELECT_TEMPLATE, payload: '' })
    dispatch({ type: TemplateExplorerWizardAction.SET_WORKSPACE_TEMPLATE_GROUP, payload: '' })
    dispatch({ type: TemplateExplorerWizardAction.SET_WORKSPACE_NAME, payload: '' })
    await this.plugin.call('templateexplorermodal', 'resetFileMode')
  }

  async getTemplateReadMeFile(templateName: string) {
    const readMe = await this.plugin.call('remix-templates', 'getTemplateReadMeFile', templateName)
    return { readMe: readMe.readMe, type: readMe.type }
  }
}
