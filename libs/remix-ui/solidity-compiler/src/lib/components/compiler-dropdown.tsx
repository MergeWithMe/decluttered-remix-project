import React from 'react'
import { useIntl } from 'react-intl'
import { Select, SelectOption } from '@remix-ui/helper'
import type { iSolJsonBinDataBuild } from '@remix-project/remix-lib'

interface compilerDropdownProps {
  selectedVersion: string,
  defaultVersion: string,
  builds: iSolJsonBinDataBuild[],
  handleLoadVersion: (path: string) => void,
  disabled: boolean
}

export const CompilerDropdown = ({ selectedVersion, defaultVersion, builds, handleLoadVersion, disabled }: compilerDropdownProps) => {
  const intl = useIntl()
  const latestPath = builds[0]?.path
  const latest = <span className="sc-muted ms-1">({intl.formatMessage({ id: 'solidity.latest' })})</span>
  const current = selectedVersion || defaultVersion

  const options: SelectOption[] = builds.map((build) => ({
    value: build.path,
    label: <>{build.longVersion}{build.path === latestPath && latest}</>,
    searchText: build.longVersion
  }))

  const renderValue = () => {
    const build = builds.find((b) => b.path === current)
    return build && <span><span data-id="selectedVersion">{build.longVersion}</span>{build.path === latestPath && latest}</span>
  }

  return (
    <Select
      id="versionSelector"
      value={current}
      options={options}
      onChange={handleLoadVersion}
      itemDataId={(o) => `dropdown-item-${o.value}`}
      renderValue={renderValue}
      disabled={disabled}
      searchable
      searchPlaceholder={intl.formatMessage({ id: 'solidity.searchVersions' })}
    />
  )
}
