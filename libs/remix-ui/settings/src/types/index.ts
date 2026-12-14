export type SettingName =
  | 'theme'
  | 'text-size'
  | 'code-colors'
  | 'locale'
  | 'generate-contract-metadata'
  | 'auto-completion'
  | 'show-gas'
  | 'display-errors'
  | 'text-wrap'
  | 'personal-mode'
  | 'save-evm-state'
  | 'github-user-name'
  | 'github-email'

export type SettingValue = boolean | string

export type SettingsState = Record<SettingName, SettingValue>

export interface SettingsOption {
  name: SettingName
  label: string
  labelIcon?: string
  labelIconTooltip?: string
  description?: string
  type: 'toggle' | 'select' | 'text'
  selectOptions?: {
    label: string
    value: string
  }[]
}

export interface SettingsSection {
  key: string
  label: string
  description: string
  subSections: {
    title?: string
    options: SettingsOption[]
  }[]
}
