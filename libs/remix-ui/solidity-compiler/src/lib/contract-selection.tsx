import React, {useState, useEffect, useContext} from 'react' // eslint-disable-line
import { FormattedMessage, useIntl } from 'react-intl'
import { ContractPropertyName, ContractSelectionProps } from './types'
import {TreeView, TreeViewItem} from '@remix-ui/tree-view' // eslint-disable-line
import {CopyToClipboard} from '@remix-ui/clipboard' // eslint-disable-line
import { saveAs } from 'file-saver'
import './css/style.css'
import { CustomTooltip } from '@remix-ui/helper'
import { ContractPicker } from './components/contract-picker'
import { CopyLink } from './components/copy-link'

export const ContractSelection = (props: ContractSelectionProps) => {
  const { api, compiledFileName, contractsDetails, contractList, compilerInput } = props
  const [selectedContract, setSelectedContract] = useState('')
  const intl = useIntl()

  useEffect(() => {
    if (contractList.length) {
      const compiledPathArr = compiledFileName.split('/')
      const compiledFile = compiledPathArr[compiledPathArr.length - 1]
      const contractsInCompiledFile = contractList.filter((obj) => obj.file === compiledFile)
      if (contractsInCompiledFile.length) setSelectedContract(contractsInCompiledFile[0].name)
      else setSelectedContract(contractList[0].name)
    }
  }, [contractList])

  const handleContractChange = (contractName: string) => {
    setSelectedContract(contractName)
  }

  const copyABI = () => {
    return copyContractProperty('abi')
  }

  const copyContractProperty = (property) => {
    let content = getContractProperty(property)
    if (!content) {
      return
    }

    try {
      if (typeof content !== 'string') {
        content = JSON.stringify(content, null, '\t')
      }
    } catch (e) {}

    return content
  }

  const getContractProperty = (property) => {
    if (!selectedContract) return
    const contractProperties = contractsDetails[selectedContract]
    if (contractProperties && contractProperties[property]) return contractProperties[property]
    return null
  }

  const renderData = (item, key: string | number, keyPath: string) => {
    const data = extractData(item)
    const children = (data.children || []).map((child) => renderData(child.value, child.key, keyPath + '/' + child.key))

    if (children && children.length > 0) {
      return (
        <TreeViewItem
          id={`treeViewItem${key}`}
          key={keyPath}
          label={
            <div className="d-flex mt-2 flex-row remixui_label_item">
              <label className="fw-bold pe-1 remixui_label_key">{key}:</label>
              <label className="m-0 remixui_label_value">{typeof data.self === 'boolean' ? `${data.self}` : data.self}</label>
            </div>
          }
        >
          <TreeView id={`treeView${key}`} key={keyPath}>
            {children}
          </TreeView>
        </TreeViewItem>
      )
    } else {
      return (
        <TreeViewItem
          id={key.toString()}
          key={keyPath}
          label={
            <div className="d-flex mt-2 flex-row remixui_label_item">
              <label className="fw-bold pe-1 remixui_label_key">{key}:</label>
              <label className="m-0 remixui_label_value">{typeof data.self === 'boolean' ? `${data.self}` : data.self}</label>
            </div>
          }
        />
      )
    }
  }

  const extractData = (item) => {
    const ret = { children: null, self: null }

    if (item instanceof Array) {
      ret.children = item.map((item, index) => ({ key: index, value: item }))
      ret.self = ''
    } else if (item instanceof Object) {
      ret.children = Object.keys(item).map((key) => ({
        key: key,
        value: item[key]
      }))
      ret.self = ''
    } else {
      ret.self = item
      ret.children = []
    }
    return ret
  }

  const insertValue = (details, propertyName: ContractPropertyName) => {
    let node
    if (propertyName === 'web3Deploy' || propertyName === 'name' || propertyName === 'Assembly') {
      node = <pre>{details[propertyName]}</pre>
    } else if (details[propertyName] && (propertyName === 'abi' || propertyName === 'metadata' || propertyName === 'compilerInput')) {
      if (details[propertyName] !== '') {
        try {
          node = (
            <div>
              {typeof details[propertyName] === 'object' ? (
                <TreeView id="treeView">{Object.keys(details[propertyName]).map((innerkey) => renderData(details[propertyName][innerkey], innerkey, innerkey))}</TreeView>
              ) : (
                <TreeView id="treeView">
                  {Object.keys(JSON.parse(details[propertyName])).map((innerkey) => renderData(JSON.parse(details[propertyName])[innerkey], innerkey, innerkey))}
                </TreeView>
              )}
            </div>
          ) // catch in case the parsing fails.
        } catch (e) {
          node = (
            <div>
              <FormattedMessage id="solidity.unableToDisplay" /> "${propertyName}": ${e.message}
            </div>
          )
        }
      } else {
        node = <div> - </div>
      }
    } else {
      node = <div>{JSON.stringify(details[propertyName], null, 4)}</div>
    }
    return <pre className="remixui_value">{node || ''}</pre>
  }

  const payload = {
    saveAs: saveAs,
    contractProperties: {},
    selectedContract: '',
    help: {},
    insertValue: insertValue
  }

  const details = () => {
    if (!selectedContract) throw new Error('No contract compiled yet')

    const help = {
      'Assembly': 'Assembly opcodes describing the contract including corresponding solidity source code',
      'Opcodes': 'Assembly opcodes describing the contract',
      'Runtime Bytecode': 'Bytecode storing the state and being executed during normal contract call',
      'bytecode': 'Bytecode being executed during contract creation',
      'compilerInput': 'Input to the Solidity compiler',
      'functionHashes': 'List of declared function and their corresponding hash',
      'gasEstimates': 'Gas estimation for each function call',
      'metadata': 'Contains all information related to the compilation',
      'metadataHash': 'Hash representing all metadata information',
      'abi': 'ABI: describing all the functions (input/output params, scope, ...)',
      'name': 'Name of the compiled contract',
      'storageLayout': 'See the Storage Layout documentation.',
      'devdoc': 'Developer documentation (natspec)',
      'userdoc': 'User documentation (natspec)',
      'web3Deploy': 'Copy/paste this code to any JavaScript/Web3 console to deploy this contract'
    }
    let contractProperties: any = {}
    // Make 'compilerInput' first field to display it as first item in 'Compilation Details' modal
    if (compilerInput) contractProperties.compilerInput = compilerInput
    contractProperties = Object.assign(contractProperties, contractsDetails[selectedContract])
    payload.contractProperties = contractProperties
    payload.selectedContract = selectedContract
    payload.help = help
    payload.insertValue = insertValue
  }

  const copyBytecode = () => {
    const bytecode = copyContractProperty('bytecode')
    return bytecode && JSON.parse(bytecode).object
  }

  return (
    <>
      {contractList.length ? (
        <section className="sc-section sc-bordered" data-id="compilerContractSection">
          <div className="sc-label-row">
            <label className="sc-label" htmlFor="compiledContracts"><FormattedMessage id="solidity.contract" /></label>
          </div>
          <ContractPicker contracts={contractList} value={selectedContract} onChange={handleContractChange} />
          <div className="sc-copy-row" role="group" aria-label={intl.formatMessage({ id: 'solidity.copyToClipboard' })}>
            <CopyLink label="ABI" title={intl.formatMessage({ id: 'solidity.copyABI' })} dataId="compilerCopyABI" getContent={copyABI} />
            <CopyLink label="Bytecode" title={intl.formatMessage({ id: 'solidity.copyBytecode' })} dataId="compilerCopyBytecode" getContent={copyBytecode} />
          </div>
          <div className="d-grid">
            <CustomTooltip placement="auto" tooltipId="CompilationDetailsTooltip" tooltipText={<FormattedMessage id="solidity.displayContractDetails" />}>
              <button
                data-id="compilation-details"
                className="btn sc-btn-quiet"
                onClick={async () => {
                  details()
                  await (api as any).call('compilationDetails', 'showDetails', payload)
                }}
              >
                <i className="fa-regular fa-memo-pad" aria-hidden="true"></i>
                <span className="text-truncate"><FormattedMessage id="solidity.details" /></span>
              </button>
            </CustomTooltip>
          </div>
        </section>
      ) : (
        <section className="sc-section sc-bordered">
          <span className="sc-muted" role="alert">
            <FormattedMessage id="solidity.noContractCompiled" />
          </span>
        </section>
      )}
    </>
  )
}

export default ContractSelection
