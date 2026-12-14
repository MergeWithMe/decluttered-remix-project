import React, { useContext } from 'react'
import './remix-ui-template-explorer-modal.css'
import { AppState } from '@remix-ui/app'
import { TemplateExplorerContext } from '../../context/template-explorer-context'
import { ContractWizard } from '../components/contract-wizard'
import { WorkspaceDetails } from '../components/workspaceDetails'
import { TemplateExplorerBody } from '../components/template-explorer-body'
import { GenericWorkspaceTemplate } from '../components/genericWorkspaceTemplate'
import { TemplateExplorerWizardAction } from '../../types/template-explorer-types'

export interface RemixUiTemplateExplorerModalProps {
  dispatch: any
  appState: AppState
}

export function RemixUiTemplateExplorerModal (props: RemixUiTemplateExplorerModalProps) {

  const { setSearchTerm, state, dispatch, facade } = useContext(TemplateExplorerContext)

  return (
    <section data-id="template-explorer-modal-react" data-path={`templateExplorerModal-${state.manageCategory}`}>
      <section className="template-explorer-modal-background" style={{ zIndex: 8888 }}>
        <div className="template-explorer-modal-container border bg-body p-2" style={{ height: "min-content", maxHeight: "85vh", transition: "height 0.15s ease, color 0.15s ease" }}>
          <div className="template-explorer-modal-close-container bg-dark w-100 d-flex flex-row justify-content-between align-items-center">
            {state.wizardStep === 'template' || state.wizardStep === 'reset' ? <div className="d-flex flex-row gap-2 w-100">
              <div className="template-explorer-search-wrapper ms-2">
                <i className="fa-solid fa-magnifying-glass template-explorer-search-icon"></i>
                <input
                  type="text"
                  name="template-explorer-search"
                  data-id="template-explorer-search-input"
                  placeholder="Search"
                  className="form-control template-explorer-modal-search-input fw-light"
                  onChange={(e) => {
                    setSearchTerm(e.target.value)
                  }}
                />
              </div>
            </div> : <div>
              <div className="d-flex flex-row gap-2 w-100">
                <button className="btn tem-btn-back" onClick={() => {
                  if (state.manageCategory === 'Files') {
                    dispatch({ type: TemplateExplorerWizardAction.SET_WIZARD_STEP, payload: 'template' })
                    dispatch({ type: TemplateExplorerWizardAction.SET_MANAGE_CATEGORY, payload: 'Files' })
                  } else {
                    facade.resetExplorerWizard(dispatch as any)
                  }
                }}>
                  <i className="fa-solid fa-chevron-left me-2"></i>
                  {state.manageCategory === 'Template' ? 'Back to Workspace Templates' : 'Back to File Templates'}
                </button>
              </div>
            </div>}
            <button data-id="template-explorer-modal-close-button" className="template-explorer-modal-close-button" onClick={() => facade.closeWizard()}>
              <i className="fa-solid fa-xmark"></i>
            </button>
          </div>
          <div className="tem-body-scroll">
            {state.wizardStep === 'template' || state.wizardStep === 'reset' ? <TemplateExplorerBody /> : null}
            {state.wizardStep === 'generic' ? <GenericWorkspaceTemplate /> : null}
            {state.wizardStep === 'wizard' ? <ContractWizard /> : null}
            {state.wizardStep === 'remixdefault' ? <WorkspaceDetails strategy={state} /> : null}
          </div>
        </div>
      </section>
    </section>
  )
}
