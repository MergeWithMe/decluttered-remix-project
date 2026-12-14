import React, { useContext, useEffect, useState } from 'react'
import { Select } from '@remix-ui/helper'
import { Provider } from '../types'
import { getAccountsList, selectProvider } from '../actions'
import { EnvAppContext } from '../contexts'
// value of the "select" row, which clears the choice of a Dev provider
const SELECT_OPTION = 'select'

export const EnvCategoryUI: React.FC = () => {
  const { plugin, widgetState, dispatch } = useContext(EnvAppContext)
  const [subCategories, setSubCategories] = useState<Provider[]>([])
  const [provider, setProvider] = useState<Provider | null>(null)
  const [enforceSelect, setEnforceSelect] = useState(false)
  const [selectedOption, setSelectedOption] = useState<string>(null)

  const handleCategorySelection = async (provider: Provider) => {
    dispatch({ type: 'CLEAR_ALL_ACCOUNTS', payload: null })
    if (!await selectProvider(provider, plugin, dispatch)) return getAccountsList(plugin, dispatch)
    setEnforceSelect(false)
    setSelectedOption(provider.name)
  }

  useEffect(() => {
    const provider = widgetState.providers.providerList.find(provider => provider.name === widgetState.providers.selectedProvider)

    setProvider(provider)
    if (provider && provider.category) {
      setSubCategories(widgetState.providers.providerList.filter(item => item.category === provider.category))
    }
    if (provider?.category === 'Dev') {
      if (provider?.name !== selectedOption) {
        setEnforceSelect(true)
        dispatch({ type: 'CLEAR_ALL_ACCOUNTS', payload: null })
      }
    } else {
      setEnforceSelect(false)
    }
  }, [widgetState.providers.providerList, widgetState.providers.selectedProvider])

  const canResetSelection = provider?.category === 'Dev'

  return provider?.category && subCategories.length > 0 ? (
    <Select
      id="settingsSelectEnvCategoryOptions"
      align="end"
      value={enforceSelect ? SELECT_OPTION : provider.name}
      options={[
        // Dev providers need an explicit choice: "select" goes back to that state
        ...(canResetSelection ? [{ value: SELECT_OPTION, label: 'select' }] : []),
        ...subCategories.map((provider) => ({ value: provider.name, label: provider.displayName }))
      ]}
      itemDataId={(o) => `dropdown-item-${o.value}`}
      renderValue={() => <span data-id="selectedVersion">{enforceSelect ? '<select>' : provider?.displayName}</span>}
      onChange={(name) => {
        if (name === SELECT_OPTION) {
          setEnforceSelect(true)
          dispatch({ type: 'CLEAR_ALL_ACCOUNTS', payload: null })
        } else {
          handleCategorySelection(subCategories.find((provider) => provider.name === name))
        }
      }}
    />
  ) : null
}
