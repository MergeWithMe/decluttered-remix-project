export const ROOT_PATH = '/'

export type TemplateOption = {
  mintable?: boolean
  burnable?: boolean
  pausable?: boolean
  upgradeable?: 'uups' | 'transparent' | 'uupds'
}

export type Template = {
  value: string
  displayName: string
  opts?: TemplateOption
  tagList?: string[],
  IsArtefact?: boolean
  description?: string
  name?: string
}

export type TemplateGroup = {
  name: string
  items: Array<Template>
  tooltip?: string
  description?: string
  IsArtefact?: boolean
  hasOptions?: boolean
}

