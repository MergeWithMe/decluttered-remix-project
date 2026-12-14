import { ContractWizardAction, TemplateExplorerWizardAction, TemplateExplorerWizardState, TemplateRepository, WizardStep } from '../types/template-explorer-types'
import { templatesRepository } from '../src/utils/helpers'
import { getErc20ContractCode } from '../src/utils/contractWizardUtils'

export const initialState: TemplateExplorerWizardState = {
  workspaceTemplateChosen: '',
  workspaceTemplateGroupChosen: '',
  workspaceName: 'workspace Name',
  initializeAsGitRepo: false,
  searchTerm: '',
  templateRepository: templatesRepository as TemplateRepository || [],
  selectedTag: null,
  wizardStep: 'template',
  contractType: 'erc20',
  contractTag: 'ERC20',
  contractOptions: {
    mintable: false,
    burnable: false,
    pausable: false,
    permit: true,
  },
  contractAccessControl: '',
  contractUpgradability: {
    uups: false,
    transparent: false
  },
  contractCode: getErc20ContractCode('erc20', {
    contractType: 'erc20',
    contractOptions: { mintable: false, burnable: false, pausable: false, permit: true },
    contractAccessControl: '',
    contractUpgradability: { uups: false, transparent: false },
    contractCode: '',
    initializeAsGitRepo: false,
    tokenName: 'MyToken'
  }),
  tokenName: 'MyToken',
  contractName: 'MyToken',
  manageCategory: 'Template',
  creating: false
}

export const templateExplorerReducer = (state: TemplateExplorerWizardState, action: any) => {
  switch (action.type) {
  case TemplateExplorerWizardAction.RESET_STATE:
    return { ...state, contractCode: getErc20ContractCode('erc20', state) }
  case TemplateExplorerWizardAction.SET_TEMPLATE_REPOSITORY:
    return { ...state, templateRepository: action.payload }
  case TemplateExplorerWizardAction.SELECT_TEMPLATE:{
    return { ...state, workspaceTemplateChosen: action.payload }
  }
  case TemplateExplorerWizardAction.SET_WORKSPACE_TEMPLATE:{
    return { ...state, workspaceTemplateChosen: action.payload }
  }
  case TemplateExplorerWizardAction.SET_WORKSPACE_TEMPLATE_GROUP:{
    return { ...state, workspaceTemplateGroupChosen: action.payload }
  }
  case TemplateExplorerWizardAction.SET_WORKSPACE_NAME:{
    return { ...state, workspaceName: action.payload }
  }
  case TemplateExplorerWizardAction.SET_MANAGE_CATEGORY:{
    return { ...state, manageCategory: action.payload }
  }
  case TemplateExplorerWizardAction.MODIFY_WORKSPACE: {
    return { ...state, wizardStep: action.payload as WizardStep }
  }
  case TemplateExplorerWizardAction.SET_SELECTED_TAG: {
    return { ...state, selectedTag: action.payload }
  }
  case TemplateExplorerWizardAction.SET_SEARCH_TERM: {
    return { ...state, searchTerm: action.payload }
  }
  case TemplateExplorerWizardAction.SET_WIZARD_STEP: {
    return { ...state, wizardStep: action.payload }
  }
  case ContractWizardAction.CONTRACT_TYPE_UPDATED: {
    return { ...state, contractType: action.payload }
  }
  case ContractWizardAction.CONTRACT_UPGRADABILITY_UPDATE: {
    return { ...state, contractUpgradability: action.payload }
  }
  case ContractWizardAction.CONTRACT_ACCESS_CONTROL_UPDATE: {
    return { ...state, contractAccessControl: action.payload }
  }
  case ContractWizardAction.CONTRACT_OPTIONS_UPDATE: {
    return { ...state, contractOptions: action.payload }
  }
  case ContractWizardAction.UPDATE_ERC20_PERMIT: {
    return { ...state, contractOptions: { ...state.contractOptions, permit: action.payload } }
  }
  case ContractWizardAction.CONTRACT_CODE_UPDATE: {
    return { ...state, contractCode: action.payload }
  }
  case ContractWizardAction.INITIALIZE_AS_GIT_REPO_UPDATE: {
    return { ...state, initializeAsGitRepo: action.payload }
  }
  case ContractWizardAction.TOKEN_NAME_UPDATE: {
    return { ...state, tokenName: action.payload }
  }
  case ContractWizardAction.CONTRACT_NAME_UPDATE: {
    return { ...state, contractName: action.payload }
  }
  case ContractWizardAction.CONTRACT_TAG_UPDATE: {
    return { ...state, contractTag: action.payload }
  }
  case TemplateExplorerWizardAction.SET_CREATING: {
    return { ...state, creating: action.payload }
  }
  default: {
    return { ...state, contractCode: getErc20ContractCode('erc20', state) }
  }
  }
}
