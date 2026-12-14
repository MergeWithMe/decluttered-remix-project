import { faCaretDown, faCaretRight, faToggleOff, faToggleOn } from '@fortawesome/free-solid-svg-icons'
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome'
import React from 'react'
import { branch } from '@remix-api'
import GitUIButton from '../buttons/gituibutton'
import { gitPluginContext } from '../gitui'
import { useIntl } from 'react-intl'

interface BrancheDetailsNavigationProps {
  eventKey: string;
  activePanel: string;
  callback: (eventKey: string) => void;
  branch: branch;
  checkout: (branch: branch) => void;
}

export const BrancheDetailsNavigation = (props: BrancheDetailsNavigationProps) => {
  const { eventKey, activePanel, callback, branch, checkout } = props;
  const context = React.useContext(gitPluginContext)
  const intl = useIntl()
  const isCurrent = context.currentBranch && context.currentBranch.name === branch.name

  const handleClick = () => {
    if (!callback) return
    if (activePanel === eventKey) {
      callback('')
    } else {
      callback(eventKey)
    }
  }

  if (branch.name === 'HEAD'){
    return null;
  }

  return (
    <>
      <div className="d-flex flex-row w-100 mb-2 mt-2">
        <div data-type='branches-branch' data-id={`branches-${isCurrent ? 'current-' : ''}branch-${branch.name}`} onClick={() => handleClick()} role={'button'} className='pointer d-flex flex-row w-100 commit-navigation'>
          {
            activePanel === eventKey ? <FontAwesomeIcon className='' icon={faCaretDown}></FontAwesomeIcon> : <FontAwesomeIcon className='' icon={faCaretRight}></FontAwesomeIcon>
          }
          <i className="fa fa-code-branch ms-2"></i>
          <div className={`ms-1 ${isCurrent ? 'text-success' : ''}`}>{branch.name}</div>

        </div>
        {isCurrent ?
          <GitUIButton data-id={`branches-toggle-current-branch-${branch.name}`} className="btn btn-sm p-0 me-1" onClick={() => { }}>
            <FontAwesomeIcon className='pointer text-success' icon={faToggleOn} ></FontAwesomeIcon>
          </GitUIButton>
          :
          <GitUIButton tooltip={intl.formatMessage({ id: 'gitui.checkoutBranch' })} data-id={`branches-toggle-branch-${branch.name}`} className="btn btn-sm p-0 me-1" onClick={() => checkout(branch)}>
            <FontAwesomeIcon icon={faToggleOff}></FontAwesomeIcon>
          </GitUIButton>
        }
      </div>
    </>
  );
}
