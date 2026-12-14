import React from 'react'
import * as remixLib from '@remix-project/remix-lib'
import { FuncABI } from '@remix-project/core-plugin'
// eslint-disable-next-line @nrwl/nx/enforce-module-boundaries
import { DeployedContractsPlugin } from 'apps/remix-ide/src/app/udapp/udappDeployedContracts'
import { Actions, DeployedContract, DeployedContractsWidgetState } from '../types'

const txFormat = remixLib.execution.txFormat

/** Adds the instance at `address`. Errors are shown as toasts here, never thrown. */
export async function loadAddress (plugin: DeployedContractsPlugin, dispatch: React.Dispatch<Actions>, address: string, currentFile: string, loadType: DeployedContractsWidgetState['loadType']) {
  if (loadType === 'abi') {
    await plugin.call('notification', 'modal', {
      id: 'deployedContractsAtAddress',
      title: 'At Address',
      message: `Do you really want to interact with ${address} using the current ABI definition?`,
      okLabel: 'OK',
      cancelLabel: 'Cancel',
      okFn: async () => {
        try {
          const content = await plugin.call('fileManager', 'readFile', currentFile)
          let abi: any[]

          try {
            abi = JSON.parse(content)
          } catch (e) {
            await plugin.call('notification', 'toast', '⚠️ Failed to parse ABI file')
            return
          }
          if (!Array.isArray(abi)) {
            await plugin.call('notification', 'toast', '⚠️ ABI should be an array')
            return
          }
          await plugin.addInstance(address, abi, '<at address>')
          dispatch({ type: 'SET_ADDRESS_INPUT', payload: '' })
        } catch (e) {
          console.error('Error loading ABI:', e)
          await plugin.call('notification', 'toast', `⚠️ Error: ${e.message}`)
        }
      },
      cancelFn: () => {
        plugin.call('notification', 'toast', 'Cancelled by user')
      }
    })
  } else if (['sol', 'contract'].includes(loadType)) {
    try {
      const contract: DeployedContract = await plugin.call('udappDeploy', 'getSelectedContractItem')
      const contractData = contract?.contractData

      if (!contractData) {
        await plugin.call('notification', 'toast', '⚠️ Contract not compiled')
        return
      }

      await plugin.addInstance(address, contractData.abi, contractData.name, contractData)
      dispatch({ type: 'SET_ADDRESS_INPUT', payload: '' })
    } catch (e) {
      console.error('Error loading contract:', e)
      await plugin.call('notification', 'toast', `⚠️ Error loading contract: ${e.message}`)
    }
  } else {
    plugin.call('notification', 'toast', '⚠️ Please open a contract ABI file or compile a contract')
  }
}

export async function loadPinnedContracts (plugin: DeployedContractsPlugin, dispatch: React.Dispatch<Actions>, dirName: string) {
  dispatch({ type: 'CLEAR_ALL_CONTRACTS', payload: null })
  const isPinnedAvailable = await plugin.call('fileManager', 'exists', `.deploys/pinned-contracts/${dirName}`)

  if (isPinnedAvailable) {
    try {
      const list = await plugin.call('fileManager', 'readdir', `.deploys/pinned-contracts/${dirName}`)
      const filePaths = Object.keys(list)
      for (const file of filePaths) {
        const pinnedContract = await plugin.call('fileManager', 'readFile', file)
        const pinnedContractObj = JSON.parse(pinnedContract)
        if (pinnedContractObj) await plugin.addInstance(pinnedContractObj.address, pinnedContractObj.abi, pinnedContractObj.name, null, pinnedContractObj.pinnedAt, pinnedContractObj.timestamp)
      }
    } catch (err) {
      console.log(err)
    }
  }
}

export async function pinContract (plugin: DeployedContractsPlugin, dispatch: React.Dispatch<Actions>, contract: DeployedContract, index: number): Promise<boolean> {
  const network = await plugin.call('udappEnv', 'getNetwork')
  const chainId = network?.chainId
  const providerName = network?.name === 'VM' ? await plugin.call('udappEnv', 'getSelectedProvider') : chainId
  const provider = await plugin.call('blockchain', 'getProviderObject')

  if (!provider.config.statePath && provider.config.isRpcForkedState) {
    plugin.call('notification', 'toast', 'Cannot pin this contract in the current context: state is not persisted. Please fork this provider to start pinning a contract to it.')
    return false
  }

  const workspace = await plugin.call('filePanel', 'getCurrentWorkspace')

  const objToSave = {
    name: contract.name,
    address: contract.address,
    timestamp: contract.timestamp,
    abi: contract.abi || contract.contractData?.abi,
    filePath: contract.filePath || `${workspace.name}/${contract.contractData?.contract?.file}`,
    pinnedAt: Date.now()
  }

  await plugin.call('fileManager', 'writeFile', `.deploys/pinned-contracts/${providerName}/${contract.address}.json`, JSON.stringify(objToSave, null, 2))

  dispatch({ type: 'PIN_CONTRACT', payload: { index, pinnedAt: objToSave.pinnedAt, filePath: objToSave.filePath } })
  return true
}

export async function refreshDeployedContractBalances (plugin: DeployedContractsPlugin, dispatch: React.Dispatch<Actions>) {
  const deployedContracts = plugin.getWidgetState?.()?.deployedContracts || []

  for (const contract of deployedContracts) {
    if (!contract.address) continue
    try {
      const balance = await plugin.call('blockchain', 'getBalanceInEther', contract.address)

      if (balance !== undefined && balance !== null) {
        dispatch({ type: 'UPDATE_CONTRACT_BALANCE', payload: { address: contract.address, balance } })
      }
    } catch (e) {
      console.error(`Failed to update balance for ${contract.address}:`, e)
    }
  }
}

export async function runTransactions (
  plugin: DeployedContractsPlugin,
  dispatch: React.Dispatch<Actions>,
  instanceIndex: number,
  lookupOnly: boolean,
  funcABI: FuncABI,
  inputsValues: string,
  contract: any,
  funcIndex: number,
  sendParams?: { value: bigint, gasLimit: string }
) {
  // Destructure contract properties
  const { name: contractName, abi, contractData, address } = contract
  const contractABI = abi || contractData?.abi

  const params = funcABI.type !== 'fallback' ? inputsValues : ''
  const result = await plugin.call('blockchain', 'runOrCallContractMethod', contractName, contractABI, funcABI, contractData, inputsValues, address, params, sendParams)

  if (lookupOnly) {
    const response = txFormat.decodeResponse(result.returnValue, funcABI)

    dispatch({ type: 'SET_DECODED_RESPONSE',
      payload: {
        instanceIndex,
        funcIndex,
        response
      }
    })
  }
}
