import React, { useContext, useRef, useState } from 'react'
import { FileExplorerMenuProps } from '../types'
import { FileSystemContext } from '../contexts'
import { appActionTypes, AppContext, appPlatformTypes, platformContext } from '@remix-ui/app'
import { Button, Dropdown } from 'react-bootstrap'

export const FileExplorerMenu = (props: FileExplorerMenuProps) => {
  const global = useContext(FileSystemContext)
  const platform = useContext(platformContext)
  const appContext = useContext(AppContext)
  const fileInputRef = useRef<HTMLInputElement>(null)
  const folderInputRef = useRef<HTMLInputElement>(null)
  const [isCreateMenuOpen, setIsCreateMenuOpen] = useState(false)

  const showTemplateExplorer = () => {
    appContext.appStateDispatch({
      type: appActionTypes.showGenericModal,
      payload: true
    })
  }

  // The menu stays open until a file is selected, it is closed by the inputs.
  const openFileDialog = (e: React.SyntheticEvent, input: HTMLInputElement) => {
    e.preventDefault()
    e.stopPropagation()
    input.click()
  }

  const createItems = [
    {
      action: 'newBlankFile',
      title: 'New file',
      icon: 'far fa-plus',
      onClick: async () => {
        props.createNewFile()
        await global.plugin.call('notification', 'toast', 'File created successfully')
      }
    },
    {
      action: 'createNewFolder',
      title: 'New folder',
      icon: 'far fa-folder',
      onClick: () => props.createNewFolder()
    },
    {
      action: 'createNewFile',
      title: 'Import Template',
      icon: 'far fa-file',
      onClick: async () => {
        await global.plugin.call('templateexplorermodal', 'updateTemplateExplorerInFileMode', true)
        showTemplateExplorer()
      }
    },
    {
      action: 'createNewWorkspace',
      title: 'New workspace',
      icon: 'far fa-folder-plus',
      onClick: async () => {
        await global.plugin.call('templateexplorermodal', 'resetFileMode')
        showTemplateExplorer()
      }
    }
  ]

  const uploadItems = platform === appPlatformTypes.desktop ? [] : [
    {
      action: 'localFileSystem',
      title: 'Upload files',
      icon: 'fa-solid fa-upload',
      onClick: (e: React.SyntheticEvent) => openFileDialog(e, fileInputRef.current)
    },
    {
      action: 'uploadFolder',
      title: 'Upload folders',
      icon: 'fa-solid fa-folder-upload',
      onClick: (e: React.SyntheticEvent) => openFileDialog(e, folderInputRef.current)
    }
  ]

  const renderItem = ({ action, title, icon, onClick }: { action: string, title: string, icon: string, onClick: (e: React.SyntheticEvent) => void }) => (
    <Dropdown.Item data-id={`fileExplorerCreateButton-${action}`} key={action} onClick={onClick}>
      <span className="text-decoration-none">
        <i className={icon}></i>
        <span className="ps-2">{title}</span>
      </span>
    </Dropdown.Item>
  )

  const enableDirUpload = { directory: '', webkitdirectory: '' }

  return (
    <>
      <input
        ref={fileInputRef}
        id="localFileSystemUpload"
        data-id="fileExplorerLocalFileSystemUpload"
        type="file"
        onChange={(e) => {
          e.stopPropagation()
          props.uploadFile(e.target)
          e.target.value = null
          setIsCreateMenuOpen(false)
        }}
      />
      <input
        ref={folderInputRef}
        id="uploadFolderInput"
        data-id="fileExplorerUploadFolder"
        type="file"
        multiple
        {...enableDirUpload}
        onChange={(e) => {
          e.stopPropagation()
          props.uploadFolder(e.target)
          e.target.value = null
          setIsCreateMenuOpen(false)
        }}
      />
      {global.fs.browser.isSuccessfulWorkspace && (
        <span data-id="spanContaining" className="ps-0 pb-1 w-50">
          <Dropdown show={isCreateMenuOpen} onToggle={(next) => setIsCreateMenuOpen(next)}>
            <Dropdown.Toggle
              as={Button}
              variant="primary"
              className="remixui_createBtn btn-sm w-100 mb-1 d-flex flex-row align-items-center justify-content-center"
              data-id="fileExplorerCreateButton"
              onClick={() => {
                setIsCreateMenuOpen((prev) => !prev)
              }}
            >
              <i className="far fa-plus me-2"></i>
              <span className="fw-semibold">Create</span>
              <i className="fas fa-caret-down remixui_createBtnChevron ms-2"></i>
            </Dropdown.Toggle>
            <Dropdown.Menu className="w-100 custom-dropdown-items mt-1">
              {createItems.map(renderItem)}
              {uploadItems.length > 0 && <Dropdown.Divider />}
              {uploadItems.map(renderItem)}
            </Dropdown.Menu>
          </Dropdown>
        </span>
      )}
    </>
  )
}

export default FileExplorerMenu
