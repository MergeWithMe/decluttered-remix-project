import React, { useEffect, useState } from 'react'
import { gitActionsContext } from '../../state/context'
import GitUIButton from '../buttons/gituibutton'
import { gitPluginContext } from '../gitui'
import { LocalBranchDetails } from './branches/localbranchdetails'
import { branch } from '@remix-api'
import { FormattedMessage, useIntl } from 'react-intl'

const pageLength = 5;

export const Branches = () => {
  const context = React.useContext(gitPluginContext)
  const actions = React.useContext(gitActionsContext)
  const intl = useIntl()
  const [localBranchPage, setLocalBranchPage] = useState(1);
  const [newBranch, setNewBranch] = useState({ value: "" });
  const [localBranches, setLocalBranches] = useState<branch[]>([]);
  const [currentBranch, setCurrentBranch] = useState<branch | null>(null);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setNewBranch({ value: e.currentTarget.value });
  };

  useEffect(() => {
    if (context.branches) {
      if (context.currentBranch && context.currentBranch.name !== '') {
        setCurrentBranch(context.branches.find((branch) => branch.name === context.currentBranch.name));
        setLocalBranches(context.branches.filter((branch) => branch.name !== context.currentBranch.name));
      } else {
        setLocalBranches(context.branches);
      }
    } else {
      setLocalBranches([]);
    }
  }, [context.branches, context.currentBranch]);

  return (
    <>
      <div data-id='branches-panel-content' className="pt-2">
        {context.branches && context.branches.length ?
          <div>
            <div data-id='branches-panel-content-local-branches'>
              <label className="text-uppercase"><FormattedMessage id="gitui.localBranches" /> </label><div className="badge text-bg-info rounded-pill ms-2">{context.branches.length}</div>
              {currentBranch && <LocalBranchDetails branch={currentBranch}></LocalBranchDetails>}
              {context.branches && localBranches.slice(0, localBranchPage * pageLength).map((branch, index) => {
                return (
                  <LocalBranchDetails key={index} branch={branch}></LocalBranchDetails>
                );
              })}
              {context.branches && localBranches.length > localBranchPage * pageLength && <GitUIButton className="btn btn-sm" onClick={() => {
                setLocalBranchPage(localBranchPage + 1)
              }}><FormattedMessage id="gitui.showMore" /></GitUIButton>}
            </div>
            <hr />
          </div> : null}
        {context.currentBranch
          && context.currentBranch.name !== ''
          && (!context.branches || context.branches.length === 0) ?
          <div className="text-muted"><FormattedMessage id="gitui.currentBranchNoCommits" values={{ name: <strong className="text-dark">{`${context.currentBranch.name}`}</strong> }} /></div>
          : null}
        <label className="text-uppercase pt-2 pb-1"><FormattedMessage id="gitui.createBranch" /></label>
        <div className="mb-3">

          <input
            placeholder={intl.formatMessage({ id: 'gitui.branchNamePlaceholder' })}
            onChange={handleChange}
            className="form-control w-md-25 w-100"
            data-id="newbranchname"
            type="text"
            id="newbranchname"
          />
        </div>
        <GitUIButton
          data-id="sourcecontrol-create-branch"
          onClick={async () => actions.createBranch(newBranch.value)}
          className="btn w-md-25 w-100 btn-primary mb-3"
          id="createbranch-btn"
        >
          <FormattedMessage id="gitui.createNewBranch" />
        </GitUIButton>
      </div>
    </>
  );
}
