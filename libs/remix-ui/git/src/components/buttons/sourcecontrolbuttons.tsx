import { faArrowRotateRight } from '@fortawesome/free-solid-svg-icons'
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome'
import React from 'react'
import { FormattedMessage } from 'react-intl'
import { gitActionsContext } from '../../state/context'
import { defaultGitState, gitUIPanels } from '../../types'
import GitUIButton from './gituibutton'

export interface SourceControlButtonsProps {
  panel: string
}

export const SourceControlButtons = (props: SourceControlButtonsProps) => {
  const actions = React.useContext(gitActionsContext)

  const refresh = async () => {
    await actions.getFileStatusMatrix(null)
    if (props.panel === gitUIPanels.BRANCHES) {
      await actions.getBranches()
    }
    if (props.panel === gitUIPanels.COMMITS) {
      await actions.gitlog(defaultGitState.gitLogCount)
    }
    actions.setStateGitLogCount(defaultGitState.gitLogCount)
  }

  return (
    <span className="d-flex justify-content-end align-items-center">
      <GitUIButton
        onClick={refresh}
        className="btn btn-sm"
        tooltip={<FormattedMessage id="git.refresh" />}
      >
        <FontAwesomeIcon icon={faArrowRotateRight} className="" />
      </GitUIButton>
    </span>
  )
}
