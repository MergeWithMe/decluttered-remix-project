/* eslint-disable @nrwl/nx/enforce-module-boundaries */
import { WorkspaceTemplate } from 'libs/remix-ui/workspace/src/lib/types'
import { TemplateExplorerModalFacade } from '../src/utils/workspaceUtils'
import { TemplateCategoryStrategy } from '../stategies/templateCategoryStrategy'
import { TemplateExplorerModalPlugin } from 'apps/remix-ide/src/app/plugins/template-explorer-modal'

export interface TemplateExplorerWizardState {
  workspaceTemplateChosen: any
  workspaceTemplateGroupChosen: string
  workspaceName: string
  initializeAsGitRepo: boolean
  searchTerm: string
  templateRepository: TemplateCategory[]
  selectedTag: string | null
  wizardStep: WizardStep
  contractType: ContractType
  contractTag: 'ERC20' | 'ERC721' | 'ERC1155'
  contractOptions: {
    mintable?: boolean
    burnable?: boolean
    pausable?: boolean
    permit?: boolean
  }
  contractAccessControl: AccessControlType
  contractUpgradability: {
    uups?: boolean
    transparent?: boolean
  }
  contractCode: string
  contractName?: string
  tokenName?: string
  manageCategory: 'Template' | 'Files'
  creating: boolean
}

export type WizardStep = 'template' | 'wizard' | 'generic' | 'remixdefault' | 'reset' | 'ModifyWorkspace'

export interface TemplateExplorerContextType {
  plugin: TemplateExplorerModalPlugin
  templateRepository: TemplateCategory[]
  selectedTag: string | null
  dedupedTemplates: TemplateCategory[]
  setSearchTerm: (term: string) => void
  handleTagClick: (tag: string) => void
  clearFilter: () => void
  allTags: string[]
  dispatch: (action: any) => void
  state: TemplateExplorerWizardState
  theme: any
  facade: TemplateExplorerModalFacade
  templateCategoryStrategy: TemplateCategoryStrategy
  generateUniqueWorkspaceName: (name: string) => Promise<string>
  fileMode: boolean
}

export enum TemplateExplorerWizardAction {
  SET_WORKSPACE_TEMPLATE = 'SET_WORKSPACE_TEMPLATE',
  SET_WORKSPACE_TEMPLATE_GROUP = 'SET_WORKSPACE_TEMPLATE_GROUP',
  SET_WORKSPACE_NAME = 'SET_WORKSPACE_NAME',
  SET_SELECTED_TAG = 'SET_SELECTED_TAG',
  SET_TEMPLATE_REPOSITORY = 'SET_TEMPLATE_REPOSITORY',
  SELECT_TEMPLATE = 'SELECT_TEMPLATE',
  MODIFY_WORKSPACE = 'MODIFY_WORKSPACE',
  SET_SEARCH_TERM = 'SET_SEARCH_TERM',
  SET_WIZARD_STEP = 'SET_WIZARD_STEP',
  RESET_STATE = 'RESET_STATE',
  SET_MANAGE_CATEGORY = 'SET_MANAGE_CATEGORY',
  SET_CREATING = 'SET_CREATING'
}

export interface TemplateItem {
  value: string
  displayName?: string
  description?: string
  tagList?: string[]
  opts?: {
    upgradeable?: string
    mintable?: boolean
    burnable?: boolean
    pausable?: boolean
    permit?: boolean
  }
  requiresCustomization?: boolean // If true, show customization UI in Files mode instead of immediately adding artifacts
}

export interface TemplateCategory {
  name: string
  description?: string
  items: TemplateItem[]
}

export type TemplateRepository = TemplateCategory[]

export enum ContractWizardAction {
  CONTRACT_TYPE_UPDATED = 'CONTRACT_TYPE_UPDATED',
  CONTRACT_OPTIONS_UPDATE = 'CONTRACT_OPTIONS_UPDATE',
  CONTRACT_ACCESS_CONTROL_UPDATE = 'CONTRACT_ACCESS_CONTROL_UPDATE',
  CONTRACT_UPGRADABILITY_UPDATE = 'CONTRACT_UPGRADABILITY_UPDATE',
  CONTRACT_CODE_UPDATE = 'CONTRACT_CODE_UPDATE',
  INITIALIZE_AS_GIT_REPO_UPDATE = 'INITIALIZE_AS_GIT_REPO_UPDATE',
  TOKEN_NAME_UPDATE = 'TOKEN_NAME_UPDATE',
  CONTRACT_NAME_UPDATE = 'CONTRACT_NAME_UPDATE',
  CONTRACT_TAG_UPDATE = 'CONTRACT_TAG_UPDATE',
  UPDATE_ERC20_PERMIT = 'UPDATE_ERC20_PERMIT'
}

export interface ContractTypeStrategy {
  contractType: ContractType
  contractOptions: {
    mintable?: boolean
    burnable?: boolean
    pausable?: boolean
    permit?: boolean
  }
  contractAccessControl: AccessControlType
  contractUpgradability: {
    uups?: boolean
    transparent?: boolean
  }
  contractCode: string
  initializeAsGitRepo: boolean
  contractName?: string
  tokenName?: string
}

export type AccessControlType = 'ownable' | 'roles' | 'managed' | ''
export type ContractType = 'erc20' | 'erc721' | 'erc1155'

export interface CreateWorkspaceDeps {
  workspaceName: string,
  workspaceTemplateName: WorkspaceTemplate,
  opts?: { mintable?: boolean, burnable?: boolean, pausable?: boolean, uups?: boolean, transparent?: boolean },
  isEmpty?: boolean,
  cb?: (err: Error, result?: string | number | boolean | Record<string, any>) => void,
  isGitRepo?: boolean,
  createCommit?: boolean,
  contractContent?: string,
  contractName?: string,
}
