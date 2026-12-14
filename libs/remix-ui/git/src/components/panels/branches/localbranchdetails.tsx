import { ReadCommitResult } from 'isomorphic-git'
import React, { useEffect, useState } from 'react'
import { Accordion } from 'react-bootstrap'
import { gitActionsContext } from '../../../state/context'
import { gitPluginContext } from '../../gitui'
import { branch } from '@remix-api'
import { BrancheDetailsNavigation } from '../../navigation/branchedetails'
import { CommitDetails } from '../commits/commitdetails'

export interface BrancheDetailsProps {
  branch: branch;
}

export const LocalBranchDetails = (props: BrancheDetailsProps) => {
  const { branch } = props;
  const actions = React.useContext(gitActionsContext)
  const context = React.useContext(gitPluginContext)
  const [activePanel, setActivePanel] = useState<string>("");
  const commits = (context.localBranchCommits && context.localBranchCommits[branch.name]) || []

  useEffect(() => {
    if (activePanel === "0") {
      actions.getBranchCommits(branch)
    }
  }, [activePanel])

  const checkout = async (branch: branch) => {
    await actions.checkout({
      ref: branch.name,
      refresh: true
    });
  }

  const getCommitChanges = async (commit: ReadCommitResult) => {
    await actions.getCommitChanges(commit.oid, commit.commit.parent[0])
  }

  return (<Accordion activeKey={activePanel} defaultActiveKey="">
    <BrancheDetailsNavigation checkout={checkout} branch={branch} eventKey="0" activePanel={activePanel} callback={setActivePanel} />
    <Accordion.Collapse className="ps-2 border-start ms-1" eventKey="0">
      <div className="ms-1">
        <div data-id={`local-branch-commits-${branch.name}`}>
          {commits.map((commit, index) => (
            <CommitDetails key={index} getCommitChanges={getCommitChanges} commit={commit}></CommitDetails>
          ))}
        </div>
      </div>
    </Accordion.Collapse>
  </Accordion>)
}
