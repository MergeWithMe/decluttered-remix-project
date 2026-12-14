import { ReadCommitResult } from 'isomorphic-git'
import React from 'react'
import { gitActionsContext } from '../../state/context'
import GitUIButton from '../buttons/gituibutton'
import { gitPluginContext } from '../gitui'
import { CommitDetails } from './commits/commitdetails'
import { FormattedMessage } from 'react-intl'

export const Commits = () => {
  const context = React.useContext(gitPluginContext)
  const actions = React.useContext(gitActionsContext)
  const hasNextPage = context.commits && context.commits.length >= context.gitLogCount

  const loadNextPage = async () => {
    await actions.setStateGitLogCount(context.gitLogCount + 5)
  }

  const getCommitChanges = async (commit: ReadCommitResult) => {
    await actions.getCommitChanges(commit.oid, commit.commit.parent[0])
  }

  return (
    <>
      {context.commits && context.commits.length ?
        <><div>
          <div data-id={`commits-current-branch-${context.currentBranch && context.currentBranch.name}`} className="pt-1">
            {context.commits && context.commits.map((commit, index) => {
              return (
                <CommitDetails getCommitChanges={getCommitChanges} key={index} commit={commit}></CommitDetails>
              );
            })}
          </div>
        </div>
        {hasNextPage && <GitUIButton data-id='load-more-commits' className="mb-1 ms-2 btn btn-sm" onClick={loadNextPage}><FormattedMessage id="gitui.loadMore" /></GitUIButton>}
        </>
        : <div className="text-muted"><FormattedMessage id="gitui.noCommits" /></div>}
    </>
  )
}
