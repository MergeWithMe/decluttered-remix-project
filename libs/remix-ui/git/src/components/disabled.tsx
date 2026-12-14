import { appPlatformTypes, platformContext } from '@remix-ui/app'
import React, { useContext } from 'react'
import { FormattedMessage } from 'react-intl'
import { openFolderInSameWindow } from '../lib/pluginActions'

export const Disabled = () => {
  const platform = useContext(platformContext)

  const openFolderElectron = async (path: string) => {
    await openFolderInSameWindow(path)
  }

  return (
    (platform === appPlatformTypes.desktop) ?
      <div className='p-1'>
        <div><FormattedMessage id="gitui.openFolderMessage"/></div>
        <div data-id="openFolderButtonInDisabled" onClick={async () => { await openFolderElectron(null) }} className='btn btn-primary w-100 my-1'><FormattedMessage id="electron.openFolder" /></div>
      </div>
      :
      <div data-id='disabled' className='text-sm w-100 alert alert-warning'>
        Git is currently disabled.<br></br>
        If you are using RemixD you can use git on the terminal.<br></br>
      </div>)
}
