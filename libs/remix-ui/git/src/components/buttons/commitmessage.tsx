import React, { useState } from 'react'
import { gitActionsContext } from '../../state/context'
import { gitPluginContext } from '../gitui'
import { faCheck } from '@fortawesome/free-solid-svg-icons'
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome'
import { FormattedMessage, useIntl } from 'react-intl'

export const CommitMessage = () => {
  const context = React.useContext(gitPluginContext)
  const actions = React.useContext(gitActionsContext)
  const intl = useIntl()

  const [message, setMessage] = useState({ value: '' })

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setMessage({ value: e.currentTarget.value })
  }

  const commit = async () => {
    if (context.staged.length === 0 && context.allchangesnotstaged.length == 0) return
    if (context.staged.length === 0)
      await actions.addall(context.allchangesnotstaged)
    await actions.commit(message.value)
    setMessage({ value: '' })
  }

  const commitNotAllowed = () => {
    return context.canCommit === false || message.value === "" || (context.staged.length === 0 && context.allchangesnotstaged.length == 0)
  }

  const commitMessagePlaceholder = () => {
    if (context.currentBranch === undefined || context.currentBranch.name === "")
      return intl.formatMessage({ id: 'git.commit' })
    return intl.formatMessage({ id: 'git.commit' }) + ` ( commit on ${context.currentBranch.name} )`
  }

  const messageEnabled = () => {
    return context.canCommit && (context.allchangesnotstaged.length > 0 || context.staged.length > 0)
  }

  return (
    <>
      <div className="mb-3 pt-3">
        <input placeholder={commitMessagePlaceholder()} data-id='commitMessage' disabled={!messageEnabled()} className="form-control" type="text" onChange={handleChange} value={message.value} />
      </div>
      <button data-id='commitButton' className="btn btn-primary w-100" disabled={commitNotAllowed()} onClick={async () => await commit()} >
        <FontAwesomeIcon icon={faCheck} className="me-1" />
        <FormattedMessage id="gitui.commitButton" />
      </button>
      <hr></hr>
    </>
  );
}
