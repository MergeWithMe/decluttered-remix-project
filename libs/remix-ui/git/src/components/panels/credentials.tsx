import React, { useContext, useEffect, useState } from 'react'
import { pluginActionsContext } from '../../state/context'
import { gitPluginContext } from '../gitui'
import { useIntl, FormattedMessage } from 'react-intl'

export const GitCredentials = () => {
  const { author } = useContext(gitPluginContext)
  const pluginactions = useContext(pluginActionsContext)
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const intl = useIntl()

  useEffect(() => {
    setName(author?.name || '')
    setEmail(author?.email || '')
  }, [author])

  return (
    <>
      <label><FormattedMessage id="gitui.gitUsernameLabel" />&nbsp;<small><FormattedMessage id="gitui.gitUsernameRequired" /></small></label>
      <input data-id='gitubUsername' name='githubUsername' onChange={e => setName(e.target.value)} value={name} className="form-control mb-3" placeholder={intl.formatMessage({ id: 'gitui.gitUsernamePlaceholder' })} type="text" id="githubUsername" />
      <label><FormattedMessage id="gitui.gitEmailLabel" />&nbsp;<small><FormattedMessage id="gitui.gitUsernameRequired" /></small></label>
      <input data-id='githubEmail' name='githubEmail' onChange={e => setEmail(e.target.value)} value={email} className="form-control mb-3" placeholder={intl.formatMessage({ id: 'gitui.gitEmailPlaceholder' })} type="text" id="githubEmail" />
      <div className="d-flex justify-content-between">
        <button data-id='saveGitHubCredentials' className="btn btn-primary w-100" onClick={() => pluginactions.saveAuthor({ name, email })}>
          <FormattedMessage id="save" defaultMessage="Save" />
        </button>
        <button className="btn btn-danger far fa-trash-alt" onClick={() => pluginactions.saveAuthor({ name: '', email: '' })}>
        </button>
      </div>
      <hr />
    </>
  );
}
