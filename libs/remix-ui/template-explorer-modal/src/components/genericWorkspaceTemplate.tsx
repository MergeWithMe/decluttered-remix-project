/* eslint-disable @nrwl/nx/enforce-module-boundaries */
import React, { useContext, useEffect, useState } from 'react'
import { ContractWizardAction, TemplateExplorerWizardAction } from '../../types/template-explorer-types'
import { TemplateExplorerContext } from '../../context/template-explorer-context'
import { RemixMdRenderer } from 'libs/remix-ui/helper/src/lib/components/remix-md-renderer'

export function GenericWorkspaceTemplate() {

  const { state, theme, dispatch, facade, generateUniqueWorkspaceName } = useContext(TemplateExplorerContext)
  const [readMe, setReadMe] = useState(null)
  const [uniqueWorkspaceName, setUniqueWorkspaceName] = useState(facade.getUniqueWorkspaceName())
  useEffect(() => {
    const run = async () => {
      const readMe = await facade.getTemplateReadMeFile(state.workspaceTemplateChosen.value)
      setReadMe(readMe)
    }
    run()
  }, [state.workspaceTemplateChosen.value])

  useEffect(() => {
    const run = async () => {
      const result = await generateUniqueWorkspaceName(state.workspaceName)
      setUniqueWorkspaceName(result)
      dispatch({ type: TemplateExplorerWizardAction.SET_WORKSPACE_NAME, payload: uniqueWorkspaceName })
    }
    run()
  }, [state.workspaceTemplateChosen.value, state.wizardStep])

  return (
    <section data-id={`generic-template-section-${state.workspaceTemplateChosen.value}`} className="tem-form-body">
      <div className="d-flex flex-column gap-1" style={{ position: 'sticky', top: 0, background: 'var(--bs-body-bg)', padding: '0.5rem' }}>
        <label className="tem-form-label">Workspace name</label>
        <input
          name="workspaceName"
          data-id={`workspace-name-${state.workspaceTemplateChosen.value}-input`}
          type="text"
          className="form-control tem-form-input"
          value={uniqueWorkspaceName}
          onChange={(e) => {
            setUniqueWorkspaceName(e.target.value)
            dispatch({ type: TemplateExplorerWizardAction.SET_WORKSPACE_NAME, payload: e.target.value })
          }}
        />
      </div>
      {readMe?.readMe && (
        <div style={{ flex: 1, overflowY: 'auto', minHeight: 0 }}>
          {readMe.type === 'md'
            ? <RemixMdRenderer markDownContent={readMe.readMe} theme={theme.name} />
            : <p style={{ color: 'var(--bs-body-color)' }}>{readMe.readMe}</p>
          }
        </div>
      )}
      <div className="tem-form-footer">
        <div className="form-check m-0">
          <input data-id={`initializeAsGitRepo-${state.workspaceTemplateChosen.value}`} className="form-check-input" type="checkbox" id="initGit" checked={state.initializeAsGitRepo}
            onChange={(e) => dispatch({ type: ContractWizardAction.INITIALIZE_AS_GIT_REPO_UPDATE, payload: e.target.checked })} />
          <label className="form-check-label" htmlFor="initGit">Initialize as a Git repository</label>
        </div>
        <button className="btn btn-primary btn-sm" data-id={`validate-${state.workspaceTemplateChosen.value}workspace-button`} disabled={state.creating} onClick={async () => {
          await facade.createWorkspace({
            workspaceName: uniqueWorkspaceName,
            workspaceTemplateName: state.workspaceTemplateChosen.value,
            opts: state.contractOptions,
            isEmpty: false,
            isGitRepo: state.initializeAsGitRepo,
            createCommit: true,
            contractContent: state.contractCode,
            contractName: state.tokenName
          })
          facade.closeWizard()
        }}>
          {state.creating ? <><i className="fas fa-spinner fa-spin me-2"></i>Creating...</> : <><i className="far fa-plus me-1"></i>Create workspace</>}
        </button>
      </div>
    </section>
  )
}
