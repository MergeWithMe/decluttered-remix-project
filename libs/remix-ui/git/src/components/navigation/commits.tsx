import { faCaretDown, faCaretRight } from '@fortawesome/free-solid-svg-icons'
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome'
import React from 'react'
import { SourceControlButtons } from '../buttons/sourcecontrolbuttons'
import LoaderIndicator from './loaderindicator'
import { gitUIPanels } from '../../types'

export interface CommitsNavigationProps {
  title: string,
  eventKey: string,
  activePanel: string,
  callback: (eventKey: string) => void
}

export const CommitsNavigation = ({ eventKey, activePanel, callback, title }: CommitsNavigationProps) => {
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
      <div className={`d-flex justify-content-between ${activePanel === eventKey ? 'bg-light' : ''}`}>
        <span data-id='commits-panel' onClick={() => handleClick()} role={'button'} className='nav d-flex justify-content-start align-items-center w-100 ms-1'>
          {
            activePanel === eventKey ? <FontAwesomeIcon className='' icon={faCaretDown}></FontAwesomeIcon> : <FontAwesomeIcon className='' icon={faCaretRight}></FontAwesomeIcon>
          }
          <label className='ps-2 nav form-check-label'>{title}</label>
          <LoaderIndicator></LoaderIndicator>
        </span>
        <SourceControlButtons panel={gitUIPanels.COMMITS} />
      </div>
    </>
  );
}
