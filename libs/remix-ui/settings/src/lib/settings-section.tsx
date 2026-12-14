import React, { useEffect, useState } from 'react'
import { FormattedMessage } from 'react-intl'
import { ToggleSwitch } from '@remix-ui/toggle'
import { CustomTooltip, Select } from '@remix-ui/helper'
import { SettingName, SettingsOption, SettingsSection, SettingsState, SettingValue } from '../types'

type SettingsSectionUIProps = {
  section: SettingsSection
  state: SettingsState
  isDark: boolean
  onChange: (name: SettingName, value: SettingValue) => void
}

const TextSetting = ({ name, value, onSave }: { name: string, value: string, onSave: (value: string) => void }) => {
  const [text, setText] = useState(value)

  useEffect(() => setText(value), [value])

  const save = () => {
    if (text.trim() !== value) onSave(text.trim())
  }

  return (
    <input
      type="text"
      name={name}
      data-id={`settingsTab${name}`}
      className="form-control form-control-sm"
      style={{ minWidth: '18em' }}
      value={text}
      onChange={(e) => setText(e.target.value)}
      onBlur={save}
      onKeyDown={(e) => e.key === 'Enter' && save()}
    />
  )
}

export const SettingsSectionUI: React.FC<SettingsSectionUIProps> = ({ section, state, isDark, onChange }) => {
  const textClass = isDark ? 'text-white' : 'text-black'

  const renderControl = ({ name, type, selectOptions }: SettingsOption) => {
    if (type === 'toggle') return <ToggleSwitch id={name} isOn={state[name] as boolean} onClick={() => onChange(name, !state[name])} />
    if (type === 'text') return <TextSetting name={name} value={state[name] as string} onSave={(value) => onChange(name, value)} />
    return (
      <div style={{ minWidth: '110px' }}>
        <Select
          id={`settingsTabDropdownToggle${name}`}
          value={state[name] as string}
          options={selectOptions}
          onChange={(value) => onChange(name, value)}
          itemDataId={(option) => `settingsTabDropdownItem${option.value}`}
          placeholder={state[name] as string}
        />
      </div>
    )
  }

  return (
    <>
      <h4 className={`${textClass} py-3`} style={{ fontSize: '1.5rem' }}><FormattedMessage id={section.label} /></h4>
      <span className={textClass} style={{ fontSize: '0.95rem' }}><FormattedMessage id={section.description} /></span>
      {section.subSections.map((subSection, subSectionIndex) => (
        <div key={subSectionIndex} className="pt-3">
          {subSection.title && <h5 className={textClass} style={{ fontSize: '1.2rem' }}><FormattedMessage id={subSection.title} /></h5>}
          <div className={`card ${isDark ? 'text-light' : 'text-dark'} border-0 ${subSectionIndex === section.subSections.length - 1 ? 'mb-4' : ''}`}>
            <div className="card-body" style={{ padding: '0.75rem' }}>
              {subSection.options.map((option, optionIndex) => {
                const isLastOption = optionIndex === subSection.options.length - 1
                const paddingClass = isLastOption ? 'pt-2 pb-0' : optionIndex === 0 ? 'border-bottom pb-2' : 'border-bottom py-2'

                return (
                  <div className={`card border-0 rounded-0 ${paddingClass}`} key={option.name}>
                    <div className="d-flex align-items-center">
                      <h6 data-id={`settingsTab${option.name}Label`} className={`${textClass} m-0`} style={{ fontSize: '1rem' }}>
                        <FormattedMessage id={option.label} />
                        {option.labelIconTooltip &&
                          <CustomTooltip tooltipText={<FormattedMessage id={option.labelIconTooltip} />}><i className={option.labelIcon}></i></CustomTooltip>
                        }
                      </h6>
                      <div className="ms-auto">{renderControl(option)}</div>
                    </div>
                    {option.description && <span className="text-secondary mt-1" style={{ fontSize: '0.9rem' }}><FormattedMessage id={option.description} /></span>}
                  </div>
                )
              })}
            </div>
          </div>
        </div>
      ))}
    </>
  )
}
