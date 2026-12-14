import { Registry } from '@remix-project/remix-lib'
import { DEFAULT_CODE_COLORS } from '@remix-ui/editor'
import { SettingName, SettingsState } from '../types'

const ENABLED_BY_DEFAULT: SettingName[] = [
  'generate-contract-metadata',
  'auto-completion',
  'show-gas',
  'display-errors',
  'save-evm-state'
]

/** Other plugins read these settings from the config, so the defaults have to be written there at startup. */
export const writeDefaultSettings = (config) => {
  ENABLED_BY_DEFAULT.forEach((name) => {
    if (typeof config.get(`settings/${name}`) !== 'boolean') config.set(`settings/${name}`, true)
  })
}

export const readSettings = (config): SettingsState => {
  const { themes } = Registry.getInstance().get('settingsConfig').api
  const savedTheme = (config.get('settings/theme') || '').toLowerCase()
  return {
    'theme': (themes.find((theme) => theme.name.toLowerCase() === savedTheme) || themes[0]).name,
    'text-size': document.documentElement.style.fontSize, // set by pre-splash.js
    'code-colors': config.get('settings/code-colors') || DEFAULT_CODE_COLORS,
    'locale': config.get('settings/locale') || 'en',
    'generate-contract-metadata': config.get('settings/generate-contract-metadata'),
    'auto-completion': config.get('settings/auto-completion'),
    'show-gas': config.get('settings/show-gas'),
    'display-errors': config.get('settings/display-errors'),
    'text-wrap': config.get('settings/text-wrap') || false,
    'personal-mode': config.get('settings/personal-mode') || false,
    'save-evm-state': config.get('settings/save-evm-state'),
    'github-user-name': config.get('settings/github-user-name') || '',
    'github-email': config.get('settings/github-email') || ''
  }
}
