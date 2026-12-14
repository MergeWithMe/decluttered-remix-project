import { ReadCommitResult } from 'isomorphic-git'
import React, { useEffect, useState } from 'react'
import { Accordion } from 'react-bootstrap'
import { CommitDetailsNavigation } from '../../navigation/commitdetails'
import { gitPluginContext } from '../../gitui'
import { CommitDetailsItems } from './commitdetailsitem'

export interface CommitDetailsProps {
  commit: ReadCommitResult;
  getCommitChanges: (commit: ReadCommitResult) => void;
}

export const CommitDetails = (props: CommitDetailsProps) => {
  const { commit, getCommitChanges } = props;
  const context = React.useContext(gitPluginContext)
  const [activePanel, setActivePanel] = useState<string>("");

  useEffect(() => {
    if (activePanel === "0") {
      getCommitChanges(commit)
    }
  }, [activePanel])

  return (<Accordion activeKey={activePanel} defaultActiveKey="">
    <CommitDetailsNavigation commit={commit} eventKey="0" activePanel={activePanel} callback={setActivePanel} />
    <Accordion.Collapse className="ps-2 border-start ms-1" eventKey="0">
      <>
        {context.commitChanges && context.commitChanges.filter(
          (change) => change.hashModified === commit.oid && change.hashOriginal === commit.commit.parent[0]
        ).map((change, index) => {
          return (<CommitDetailsItems key={index} commitChange={change}></CommitDetailsItems>)
        })}

      </>
    </Accordion.Collapse>
  </Accordion>)
}
