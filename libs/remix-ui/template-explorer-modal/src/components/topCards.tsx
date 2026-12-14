/* eslint-disable @nrwl/nx/enforce-module-boundaries */
import isElectron from 'is-electron'
import React, { useContext, useState, useRef } from 'react'
import { TemplateExplorerContext } from '../../context/template-explorer-context'
import { ContractWizardAction, TemplateExplorerWizardAction } from '../../types/template-explorer-types'
import { createWorkspace, switchToWorkspace, uploadFile, uploadFolder, uploadFolderExcludingRootFolder } from 'libs/remix-ui/workspace/src/lib/actions/workspace'
import { getErc20ContractCode } from '../utils/contractWizardUtils'
import { useOnClickOutside } from '../utils/useOnClickOutside'
import { createNewFile } from 'libs/remix-ui/workspace/src/lib/actions'

export function TopCards() {
  const { dispatch, facade, templateCategoryStrategy, plugin, generateUniqueWorkspaceName, state } = useContext(TemplateExplorerContext)
  const enableDirUpload = { directory: '', webkitdirectory: '' }
  const [importFiles, setImportFiles] = useState(false)
  const importCardRef = useRef<HTMLDivElement>(null)
  const importFileInputRef = useRef(null)
  const importFolderInputRef = useRef<HTMLInputElement>(null)
  useOnClickOutside(importCardRef, () => setImportFiles(false))

  const ImportOptions = () => {

    return (
      <ul
        className="list-unstyled d-flex flex-column gap-1"
        onClick={(e) => e.stopPropagation()}
        style={{
          position: 'absolute',
          top: 'calc(100% + 4px)',
          left: 0,
          right: 0,
          zIndex: 1000,
          borderRadius: '8px',
          background: 'var(--custom-onsurface-layer-1)',
          border: '1px solid var(--bs-border-color)',
          padding: '0.25rem',
        }}
        data-id="importOptionsMenu"
      >
        <li
          className="d-flex flex-row align-items-center import-option-item"
          onClick={() => {
            importFileInputRef.current?.click()
          }}
          data-id="importOptionsMenuLocalFileSystem"
        >
          <i className="me-2 fa-solid fa-upload"></i>
          <input
            ref={importFileInputRef}
            type="file"
            id="importFilesInput"
            className="d-none"
            onChange={async (e) => {
              e.stopPropagation()
              if (e.target.files.length === 0 || !e.target.files) return
              await uploadFile(e.target, '/')
              setImportFiles(false)
              facade.closeWizard()
              await plugin.call('notification', 'toast', 'Files imported successfully')
            }}
          />
          <span className="fw-light">Upload files</span>
        </li>
        <li
          className="d-flex flex-row align-items-center import-option-item"
          onClick={() => {
            importFolderInputRef.current?.click()
          }}
          data-id="importOptionsMenuLocalFileSystem"
        >
          <i className="me-2 fa-solid fa-folder-upload"></i>
          <input
            ref={importFolderInputRef}
            type="file"
            id="importFoldersInput"
            multiple
            {...enableDirUpload}
            className="d-none"
            onChange={async (e) => {
              e.stopPropagation()
              if (e.target.files.length === 0 || !e.target.files) return
              await uploadFolder(e.target, '/')
              setImportFiles(false)
              facade.closeWizard()
              await plugin.call('notification', 'toast', 'Folders imported successfully')
            }}
          />
          <span className="fw-light">Upload folders</span>
        </li>
      </ul>
    )
  }

  return (
    <div className="tem-topcard-grid">
      <div
        data-id="create-blank-workspace-topcard"
        className="tem-topcard"
        onClick={async () => {
          if (state.manageCategory === 'Template') {
            dispatch({ type: TemplateExplorerWizardAction.SET_WORKSPACE_TEMPLATE, payload: { value: 'blank', displayName: 'Blank', tagList: ["Blank", "Solidity"], description: 'A blank project' } })
            dispatch({ type: TemplateExplorerWizardAction.SET_WORKSPACE_TEMPLATE_GROUP, payload: 'Generic' })
            dispatch({ type: TemplateExplorerWizardAction.SET_WORKSPACE_NAME, payload: 'Blank' })
            dispatch({ type: TemplateExplorerWizardAction.SET_WIZARD_STEP, payload: 'generic' })
          } else {
            await createNewFile('blank', '/')
            facade.closeWizard()
            plugin.call('notification', 'toast', 'File created successfully')
          }
        }}
      >
        <span className="tem-topcard-icon">
          <i className="fas fa-plus"></i>
        </span>
        <span className="tem-topcard-text">
          <strong>Create blank</strong>
          <span>{state.manageCategory === 'Template' ? 'Create an empty workspace' : 'Create a blank file'}</span>
        </span>
      </div>

      <div
        data-id="contract-wizard-topcard"
        className="tem-topcard"
        onClick={() => {
          if (state.manageCategory === 'Template') {
            dispatch({ type: ContractWizardAction.CONTRACT_CODE_UPDATE, payload: getErc20ContractCode('erc20', state) })
            facade.switchWizardScreen(dispatch, { value: 'ozerc20', displayName: 'ERC20', tagList: ["ERC20", "Solidity"], description: 'A customizable fungible token contract' }, { name: 'OpenZeppelin', items: []}, templateCategoryStrategy)
          } else {
            dispatch({ type: ContractWizardAction.CONTRACT_CODE_UPDATE, payload: getErc20ContractCode('erc20', state) })
            facade.switchWizardScreen(dispatch, { value: 'ozerc20', displayName: 'ERC20', tagList: ["ERC20", "Solidity"], description: 'A customizable fungible token contract', requiresCustomization: true }, { name: 'OpenZeppelin', items: []}, templateCategoryStrategy)
          }
        }}
      >
        <span className="tem-topcard-icon">
          <img src={'assets/img/openzeppelin-logo.png'} style={{ width: '16px', height: '16px' }} />
        </span>
        <span className="tem-topcard-text">
          <strong>Contract Wizard</strong>
          <span>{state.manageCategory === 'Template' ? 'Create a new workspace with the OpenZeppelin Wizard' : 'Create a contract file with the OpenZeppelin Wizard'}</span>
        </span>
      </div>

      {(!isElectron() || state.manageCategory !== 'Template') && (
        <div
          ref={importCardRef}
          data-id="import-project-topcard"
          className="tem-topcard tem-topcard--import"
          onClick={() => {
            if (state.manageCategory === 'Template') {
              document.getElementById('importProjectInput')?.click()
            } else {
              setImportFiles(!importFiles)
            }
          }}
        >
          {state.manageCategory === 'Template' ? (
            <input
              type="file"
              id="importProjectInput"
              multiple
              className="d-none"
              onChange={async (e) => {
                e.stopPropagation()
                if (e.target.files.length === 0 || !e.target.files) return
                const targetFolder = e.target.files[0].webkitRelativePath.split('/')[0]
                const workspaceName = await generateUniqueWorkspaceName(targetFolder)
                await createWorkspace(workspaceName, 'blank', {}, true, undefined, false, false)
                await switchToWorkspace(workspaceName)
                await uploadFolderExcludingRootFolder(e.target, '/')
                facade.closeWizard()
              }}
              {...enableDirUpload}
            />
          ) : null}
          <span className="tem-topcard-icon">
            <i className="fas fa-upload"></i>
          </span>
          <span className="tem-topcard-text">
            <strong>{state.manageCategory === 'Template' ? 'Import Project' : 'Import Files'}</strong>
            <span>{state.manageCategory === 'Template' ? 'Import an existing project' : 'Import existing files'}</span>
          </span>
          {importFiles && <ImportOptions />}
        </div>
      )}
    </div>
  )
}
