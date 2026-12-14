import type { ViewPlugin } from '@remixproject/engine-web'
import React, { useState, useEffect } from 'react'
import Fuse from 'fuse.js'
import { FormattedMessage, useIntl } from 'react-intl'
import { Registry } from '@remix-project/remix-lib'
import { CODE_COLORS } from '@remix-ui/editor'
import { readSettings } from './settings-state'
import { SettingsSectionUI } from './settings-section'
import { SettingName, SettingsSection, SettingsState, SettingValue } from '../types'
import './remix-ui-settings.css'

export interface RemixUiSettingsProps {
  plugin: ViewPlugin
  config: any
}

const settingsConfig = Registry.getInstance().get('settingsConfig').api
const settingsSections: SettingsSection[] = [
  {
    key: 'general',
    label: 'settings.generalSettings',
    description: 'settings.generalSettingsDescription',
    subSections: [
      {
        title: 'settings.appearanceSection',
        options: [{
          name: 'theme',
          label: 'settings.theme',
          type: 'select',
          selectOptions: settingsConfig.themes.map((theme) => ({
            label: theme.name + ' (' + theme.quality + ')',
            value: theme.name
          }))
        }, {
          name: 'text-size',
          label: 'settings.textSize',
          type: 'select',
          selectOptions: ['100%', '112.5%', '125%', '137.5%', '150%'].map((size) => ({ label: size, value: size }))
        }, {
          name: 'code-colors',
          label: 'settings.codeColors',
          type: 'select',
          selectOptions: CODE_COLORS.map((name) => ({ label: name, value: name }))
        }, {
          name: 'locale',
          label: 'settings.locales',
          type: 'select',
          selectOptions: settingsConfig.locales.map((locale) => ({
            label: locale.localeName,
            value: locale.code
          }))
        }]
      },
      {
        title: 'settings.codeEditorSection',
        options: [{
          name: 'generate-contract-metadata',
          label: 'settings.generateContractMetadataText',
          description: 'settings.generateContractMetadataTooltip',
          type: 'toggle'
        }, {
          name: 'auto-completion',
          label: 'settings.useAutoCompleteText',
          type: 'toggle'
        }, {
          name: 'show-gas',
          label: 'settings.useShowGasInEditorText',
          type: 'toggle'
        }, {
          name: 'display-errors',
          label: 'settings.displayErrorsText',
          type: 'toggle'
        }, {
          name: 'text-wrap',
          label: 'settings.wordWrapText',
          type: 'toggle'
        }, {
          name: 'personal-mode',
          label: 'settings.enablePersonalModeText',
          labelIcon: 'ms-1 fa fa-exclamation-triangle text-warning',
          labelIconTooltip: 'settings.enablePersonalModeTooltip',
          type: 'toggle'
        }, {
          name: 'save-evm-state',
          label: 'settings.enableSaveEnvState',
          type: 'toggle'
        }]
      }
    ]
  },
  {
    key: 'git',
    label: 'settings.gitAuthor',
    description: 'gitui.setupCredentialsInfo',
    subSections: [{
      options: [{
        name: 'github-user-name',
        label: 'gitui.gitUsernameLabel',
        type: 'text'
      }, {
        name: 'github-email',
        label: 'gitui.gitEmailLabel',
        type: 'text'
      }]
    }]
  }
]

export const RemixUiSettings = ({ plugin, config }: RemixUiSettingsProps) => {
  const intl = useIntl()
  const [settings, setSettings] = useState<SettingsState>(() => readSettings(config))
  const [selected, setSelected] = useState(settingsSections[0].key)
  const [search, setSearch] = useState('')
  const [filteredSections, setFilteredSections] = useState<SettingsSection[]>(settingsSections)
  const [filteredSection, setFilteredSection] = useState<SettingsSection>(settingsSections[0])
  const [isDark, setIsDark] = useState(false)

  const update = (name: SettingName, value: SettingValue) => setSettings((current) => ({ ...current, [name]: value }))

  const handleChange = async (name: SettingName, value: SettingValue) => {
    config.set(`settings/${name}`, value)
    update(name, value)
    if (name === 'theme') await plugin.call('theme', 'switchTheme', value as string)
    if (name === 'text-size') {
      document.documentElement.style.fontSize = value as string
      plugin.emit('textSizeChanged')
    }
    if (name === 'code-colors') plugin.emit('codeColorsChanged', value)
    if (name === 'locale') await plugin.call('locale', 'switchLocale', value as string)
    if (name === 'text-wrap') plugin.emit('textWrapChoiceUpdated', value)
    if (name === 'github-user-name' || name === 'github-email') {
      await plugin.call('notification', 'toast', intl.formatMessage({ id: 'settings.settingsUpdated' }))
    }
  }

  useEffect(() => {
    plugin.call('theme', 'currentTheme').then((theme) => setIsDark(theme.quality === 'dark'))
    plugin.call('locale', 'currentLocale').then((locale) => update('locale', locale.code))

    plugin.on('theme', 'themeChanged', (theme: any) => {
      setIsDark(theme.quality === 'dark')
      update('theme', theme.name)
    })
    // the git author can be changed in the git plugin as well
    plugin.on('settings', 'configChanged', ({ key, content }: { key: string, content: string }) => {
      if (key === 'settings/github-user-name') update('github-user-name', content || '')
      if (key === 'settings/github-email') update('github-email', content || '')
    })

    return () => {
      plugin.off('theme', 'themeChanged')
      plugin.off('settings', 'configChanged')
    }
  }, [])

  useEffect(() => {
    if (!search) {
      setFilteredSections(settingsSections)
      setFilteredSection(settingsSections[0])
      setSelected(settingsSections[0].key)
      return
    }

    const sectionResults = new Fuse(settingsSections, {
      threshold: 0.1,
      keys: ['label', 'description', 'subSections.title', 'subSections.options.label', 'subSections.options.description', 'subSections.options.selectOptions.label']
    }).search(search).map((result) => result.item)
    setFilteredSections(sectionResults)
    if (!sectionResults.length) return

    const [firstSection] = sectionResults
    const subSections = new Fuse(firstSection.subSections, {
      threshold: 0.1,
      keys: ['title', 'options.label', 'options.description', 'options.selectOptions.label']
    }).search(search).map((result) => result.item)
    setFilteredSection({ ...firstSection, subSections })
    setSelected(firstSection.key)
  }, [search])

  const activeClass = isDark ? 'active text-white' : 'active text-black'

  return (
    <div className="container-fluid bg-light h-100 d-flex flex-column">
      <div className='pt-5'></div>
      <div className='d-flex flex-row pb-4 gap-4'>
        <div data-id="settings-sidebar-header" className="ps-3 remix-settings-sidebar" style={{ flex: '1 1 0', minWidth: '8em', maxWidth: '18em' }}>
          <h3 className={`fw-semibold ${isDark ? 'text-white' : 'text-black'}`} style={{ fontSize: '1.5rem' }}><FormattedMessage id="settings.displayName" /></h3>
        </div>
        <div className='d-flex flex-grow-1 remix-settings-search' style={{ maxWidth: '53.5em', minHeight: '4em' }}>
          <span className="input-group-text rounded-0 border-end-0 pe-0" style={{ backgroundColor: isDark ? 'var(--custom-onsurface-layer-4)' : 'var(--bs-body-bg)' }}><i className="fa fa-search"></i></span>
          <input type="text" className="form-control shadow-none h-100 rounded-0 border-start-0 no-outline w-100" placeholder={intl.formatMessage({ id: 'settings.searchSettings' })} style={{ minWidth: '21.5em' }} value={search} onChange={(e) => setSearch(e.target.value)} />
        </div>
      </div>
      {filteredSections.length === 0 ? <div className="text-info text-center"><FormattedMessage id="settings.noMatchFound" /></div> :
        <div className="d-flex align-items-stretch flex-fill gap-4" style={{ minHeight: 0, overflow: 'hidden' }}>
          <div
            className="flex-column bg-transparent p-0 px-3 remix-settings-sidebar overflow-auto"
            style={{ flex: '1 1 0', minWidth: '8em', maxWidth: '18em', height: '100%' }}
            data-id="settings-sidebar-nav"
          >
            <ul className="list-unstyled" data-id="settings-sidebar-nav-ul">
              {filteredSections.map((section, index) => (
                <li
                  className={`nav-item ${index !== filteredSections.length - 1 ? 'border-bottom' : ''} px-0 py-3 ${selected === section.key ? activeClass : 'text-secondary'}`}
                  key={section.key}
                  style={{ cursor: 'pointer' }}
                  data-id={`settings-sidebar-${section.key}-li`}
                >
                  <a
                    data-id={`settings-sidebar-${section.key}`}
                    className="nav-link p-0 cursor-pointer"
                    onClick={() => {
                      setSelected(section.key)
                      setFilteredSection(section)
                    }}
                  >
                    <h5 className={`fw-semibold mb-2 ${selected === section.key ? activeClass : 'text-secondary'}`} style={{ fontSize: '1rem' }} data-id={`settings-sidebar-${section.key}-h5`}><FormattedMessage id={section.label} /></h5>
                  </a>
                </li>
              ))}
            </ul>
          </div>
          <div
            className="flex-column p-0"
            style={{ flex: '3 1 0', minWidth: 0, height: '100%' }}
          >
            <div className="remix-settings-main h-100 overflow-auto" style={{ maxWidth: '53.5em' }}>
              <SettingsSectionUI section={filteredSection} state={settings} isDark={isDark} onChange={handleChange} />
            </div>
          </div>
        </div>}
    </div>
  )
}
