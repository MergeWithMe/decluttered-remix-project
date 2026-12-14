import { faCaretDown, faCaretRight } from '@fortawesome/free-solid-svg-icons'
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome'
import React from 'react'
import { FormattedMessage } from 'react-intl'
import { SourceControlButtons } from '../buttons/sourcecontrolbuttons'
import LoaderIndicator from './loaderindicator'
import { gitUIPanels } from '../../types'

export const SourceControlNavigation = ({ eventKey, activePanel, callback }) => {
  const handleClick = () => {
    if (!callback) return
    if (activePanel === eventKey) {
      callback('')
    } else {
      callback(eventKey)
    }
  }

  return (
    <>
      <div className={'d-flex align-items-center justify-content-between ' + (activePanel === eventKey ? 'bg-light' : '')}>
        <span data-id='sourcecontrol-panel' onClick={() => handleClick()} role={'button'} className='nav d-flex justify-content-start align-items-center w-75 ms-1'
        >
          {
            activePanel === eventKey ? <FontAwesomeIcon className='' icon={faCaretDown}></FontAwesomeIcon> : <FontAwesomeIcon className='' icon={faCaretRight}></FontAwesomeIcon>
          }
          <label className="nav ps-2 form-check-label"><FormattedMessage id="gitui.sourceControl" /></label>
          <LoaderIndicator></LoaderIndicator>

        </span>

        <SourceControlButtons panel={gitUIPanels.SOURCECONTROL}/>

      </div>
    </>
  );
}
