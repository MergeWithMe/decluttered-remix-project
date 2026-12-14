/* eslint-disable @typescript-eslint/no-non-null-assertion */
import React from "react"
import { Actions, Provider, WidgetState, Account } from "../types"
import { addFVSProvider } from "./providers"
import { BrowserProvider, BaseWallet, SigningKey, isAddress } from "ethers"
import { toChecksumAddress, bytesToHex, isZeroAddress } from '@ethereumjs/util'
import { isAccountDeleted, getAccountAlias, deleteAccount as deleteAccountFromStorage, setAccountAlias, clearAccountPreferences, getNextAvailableAccountNumber } from '../utils/accountStorage'
import { eip7702Constants } from '@remix-project/remix-lib'
import { formatBalance } from '@remix-ui/helper'
export * from "./providers"
// eslint-disable-next-line @nrwl/nx/enforce-module-boundaries
import { EnvironmentPlugin } from 'apps/remix-ide/src/app/udapp/udappEnv'

export async function resetVmState (plugin: EnvironmentPlugin, widgetState: WidgetState, dispatch: React.Dispatch<Actions>) {
  const context = widgetState.providers.selectedProvider
  const contextExists = await plugin.call('fileManager', 'exists', `.states/${context}/state.json`)

  if (!contextExists) {
    plugin.call('notification', 'toast', `State not available to reset, as no transactions have been made for selected environment & selected workspace.`)
    throw new Error('State not available to reset')
  }

  const currentProvider = await plugin.call('blockchain', 'getCurrentProvider')
  // Reset environment blocks and account data
  await currentProvider.resetEnvironment()
  // Remove deployed and pinned contracts from UI
  await plugin.call('udappDeployedContracts', 'clearDeployedContracts')
  // Delete environment state file
  await plugin.call('fileManager', 'remove', `.states/${context}/state.json`)
  // If there are pinned contracts, delete pinned contracts folder
  const isPinnedContracts = await plugin.call('fileManager', 'exists', `.deploys/pinned-contracts/${context}`)
  if (isPinnedContracts) await plugin.call('fileManager', 'remove', `.deploys/pinned-contracts/${context}`)
  // Clear account preferences (aliases and deleted accounts)
  clearAccountPreferences()
  // Refresh account list to show default names and all accounts
  await getAccountsList(plugin, dispatch)
  plugin.call('notification', 'toast', `VM state reset successfully.`)
}

export async function forkState (plugin: EnvironmentPlugin, dispatch: React.Dispatch<Actions>, currentProvider: Provider, forkName: string) {
  const provider = currentProvider

  if (!provider) {
    plugin.call('notification', 'toast', `Provider not found.`)
    throw new Error('Provider not found')
  }
  let context = provider.name
  context = context.replace('vm-fs-', '')

  let currentStateDb
  try {
    currentStateDb = JSON.parse(await plugin.call('blockchain', 'getStateDetails'))
  } catch (e) {
    plugin.call('notification', 'toast', `State not available to fork.`)
    throw e
  }

  if (Object.keys(currentStateDb.db).length === 0) {
    plugin.call('notification', 'toast', `State not available to fork, as no transactions have been made for selected environment & selected workspace.`)
    throw new Error('State not available to fork')
  }

  currentStateDb.stateName = forkName
  currentStateDb.forkName = provider.config.fork
  currentStateDb.nodeUrl = provider.config.nodeUrl
  currentStateDb.savingTimestamp = Date.now()
  await plugin.call('fileManager', 'writeFile', `.states/forked_states/${currentStateDb.stateName}.json`, JSON.stringify(currentStateDb, null, 2))
  await addFVSProvider(`.states/forked_states/${currentStateDb.stateName}.json`, 20, plugin, dispatch)
  const name = `vm-fs-${currentStateDb.stateName}`

  await plugin.call('blockchain', 'changeExecutionContext', { context: name })
  plugin.call('notification', 'toast', `New environment '${currentStateDb.stateName}' created with forked state.`)

  // we also need to copy the pinned contracts:
  if (await plugin.call('fileManager', 'exists', `.deploys/pinned-contracts/${provider.name}`)) {
    const files = await plugin.call('fileManager', 'readdir', `.deploys/pinned-contracts/${provider.name}`)
    if (files && Object.keys(files).length) {
      await plugin.call('fileManager', 'copyDir', `.deploys/pinned-contracts/${provider.name}`, `.deploys/pinned-contracts`, 'vm-fs-' + currentStateDb.stateName)
    }
  }
  dispatch({ type: 'SET_CURRENT_PROVIDER', payload: name })
  plugin.emit('providersChanged', { name })
}

export async function setExecutionContext (provider: Provider, plugin: EnvironmentPlugin, dispatch: React.Dispatch<Actions>) {
  try {
    plugin.blockchain.discardPreviousConnectionAttempt()
  } catch (e) {}
  await plugin.call('blockchain', 'changeExecutionContext', { context: provider.name, fork: provider.config.fork })
  dispatch({ type: 'SET_CURRENT_PROVIDER', payload: provider.name })
  plugin.emit('providersChanged', provider)
}

/**
 * Switch to the environment picked in the UI, which may ask for its settings first.
 * @returns false if the user closed that dialog, or if the environment isn't available
 */
export async function selectProvider (provider: Provider, plugin: EnvironmentPlugin, dispatch: React.Dispatch<Actions>): Promise<boolean> {
  try {
    await setExecutionContext(provider, plugin, dispatch)
    return true
  } catch (error) {
    if (!['Canceled', 'Hide'].includes(error.message) && error.name !== 'AbortError') plugin.call('notification', 'toast', error.message)
    return false
  }
}

export async function getAccountsList (plugin: EnvironmentPlugin, dispatch: React.Dispatch<Actions>) {
  return refreshForCurrentProvider(plugin, isCurrent => loadAccountsList(plugin, dispatch, isCurrent))
}

async function loadAccountsList (plugin: EnvironmentPlugin, dispatch: React.Dispatch<Actions>, isCurrent: () => boolean) {
  let accounts = await plugin.call('blockchain', 'getAccounts')
  if (!isCurrent()) return
  if (!accounts) accounts = []

  // Filter out deleted accounts
  accounts = accounts.filter((account: string) => !isAccountDeleted(account))
  const defaultAccounts = []
  for (const account of accounts) {
    const balance = await plugin.blockchain.getBalanceInEther(account)
    if (!isCurrent()) return
    let alias = getAccountAlias(account)

    if (!alias) {
      const accountNumber = getNextAvailableAccountNumber()

      alias = `Account ${accountNumber}`
      setAccountAlias(account, alias)
    }

    defaultAccounts.push({
      alias: alias,
      account: account,
      balance: formatBalance(balance, 3),
      symbol: 'ETH'
    })
  }
  if (!isCurrent()) return
  dispatch({ type: 'SET_ACCOUNTS', payload: defaultAccounts })
}

export async function loadAllDelegations (plugin: EnvironmentPlugin, accounts: Account[], currentProvider: string, dispatch: React.Dispatch<Actions>) {
  // Only load delegations for EIP-7702 compatible environments
  if (currentProvider !== 'vm-prague' && currentProvider !== 'vm-osaka') return

  try {
    const web3 = await plugin.call('blockchain', 'web3')
    if (!web3) {
      return
    }

    for (const account of accounts) {
      try {
        const code = await web3.getCode(account.account)
        if (code && code.startsWith(eip7702Constants.EIP7702_CODE_INDICATOR_FLAG)) {
          const address = '0x' + code.replace(eip7702Constants.EIP7702_CODE_INDICATOR_FLAG, '')
          if (address !== '0x0000000000000000000000000000000000000000') {
            dispatch({ type: 'SET_DELEGATION', payload: { account: account.account, address } })
          }
        }
      } catch (error) {
        console.error(`Error loading delegation for account ${account.account}:`, error)
      }
    }
  } catch (error) {
    console.error('Error loading delegations:', error)
  }
}

export async function createNewAccount (plugin: EnvironmentPlugin, dispatch: React.Dispatch<Actions>) {
  try {
    const address = await plugin.call('blockchain', 'newAccount')

    plugin.call('notification', 'toast', `account ${address} created`)
    await getAccountsList(plugin, dispatch)
  } catch (error) {
    return plugin.call('notification', 'toast', 'Cannot create an account: ' + error)
  }
}

export async function authorizeDelegation (contractAddress: string, plugin: EnvironmentPlugin, selectedAccount: string, allAccounts: Account[], dispatch?: React.Dispatch<Actions>) {
  try {
    if (!isAddress(toChecksumAddress(contractAddress))) {
      await plugin.call('terminal', 'log', { type: 'info', value: `Please use an ethereum address of a contract deployed in the current chain.` })
      throw new Error('Invalid contract address')
    }
  } catch (e) {
    throw new Error(`Error while validating the provided contract address. \n ${e.message}`)
  }

  const provider = {
    request: async (query: any) => {
      const ret = await plugin.call('web3Provider', 'sendAsync', query)
      return ret.result
    }
  }

  plugin.call('terminal', 'log', { type: 'info', value: !isZeroAddress(contractAddress) ? 'Signing and activating delegation...' : 'Removing delegation...' })

  const ethersProvider = new BrowserProvider(provider)
  const pKey = await ethersProvider.send('eth_getPKey', [selectedAccount])
  const authSignerPKey = new BaseWallet(new SigningKey(bytesToHex(pKey)), ethersProvider)
  const auth = await authSignerPKey.authorize({ address: contractAddress, chainId: 0 });
  const signerForAuth = allAccounts.find((a) => a.account !== selectedAccount)?.account
  const signer = await ethersProvider.getSigner(signerForAuth)
  let tx: any

  try {
    tx = await signer.sendTransaction({
      type: 4,
      to: selectedAccount,
      authorizationList: [auth]
    });
  } catch (e) {
    console.error(e)
    throw e
  }

  let receipt: any
  try {
    receipt = await tx.wait()
  } catch (e) {
    console.error(e)
    throw e
  }

  if (!isZeroAddress(contractAddress)) {
    const artefact = await plugin.call('compilerArtefacts', 'getContractDataFromAddress', contractAddress)
    if (artefact) {
      const data = await plugin.call('compilerArtefacts', 'getCompilerAbstract', artefact.file)
      const contractObject = {
        name: artefact.name,
        abi: artefact.contract.abi,
        compiler: data,
        contract: {
          file : artefact.file,
          object: artefact.contract
        }
      }
      await plugin.call('udappDeployedContracts', 'addInstance', selectedAccount, artefact.contract.abi, 'Delegated ' + artefact.name, contractObject)
      await plugin.call('compilerArtefacts', 'addResolvedContract', selectedAccount, data)
      plugin.call('terminal', 'log', { type: 'info',
        value: `Contract interaction with ${selectedAccount} has been added to the deployed contracts. Please make sure the contract is pinned.` })
    }
    plugin.call('terminal', 'log', { type: 'info',
      value: `Delegation for ${selectedAccount} activated. This account will be running the code located at ${contractAddress} .` })

    // Update delegation state
    if (dispatch) {
      dispatch({ type: 'SET_DELEGATION', payload: { account: selectedAccount, address: contractAddress } })
    }
  } else {
    plugin.call('terminal', 'log', { type: 'info',
      value: `Delegation for ${selectedAccount} removed.` })

    // Remove delegation from state
    if (dispatch) {
      dispatch({ type: 'REMOVE_DELEGATION', payload: selectedAccount })
    }
  }

  await plugin.call('blockchain', 'dumpState')
  return { txHash: receipt.hash }
}

export async function signMessageWithAddress (
  plugin: EnvironmentPlugin,
  account: string,
  message: string,
  passphrase?: string
): Promise<{ msgHash: string, signedData: string }> {
  try {
    const result = await plugin.call('blockchain', 'signMessage', message, account, passphrase)
    return result
  } catch (err) {
    console.error(err)
    const errorMsg = typeof err === 'string' ? err : err.message
    plugin.call('notification', 'toast', errorMsg)
    throw err
  }
}

export async function deleteAccountAction (
  accountAddress: string,
  plugin: EnvironmentPlugin,
  widgetState: WidgetState,
  dispatch: React.Dispatch<Actions>
) {
  // If this is the selected account, switch to the first available account
  if (widgetState.accounts.selectedAccount === accountAddress) {
    const remainingAccounts = widgetState.accounts.defaultAccounts.filter(
      acc => acc.account !== accountAddress
    )
    if (remainingAccounts.length > 0) {
      dispatch({ type: 'SET_SELECTED_ACCOUNT', payload: remainingAccounts[0].account })
    }
  }

  // Mark account as deleted in localStorage
  deleteAccountFromStorage(accountAddress)

  // Refresh accounts list
  await getAccountsList(plugin, dispatch)

  plugin.call('notification', 'toast', `Account ${accountAddress} deleted`)
}

export async function updateAccountAlias (
  accountAddress: string,
  newAlias: string,
  plugin: EnvironmentPlugin,
  dispatch: React.Dispatch<Actions>
) {
  // Save alias to localStorage
  setAccountAlias(accountAddress, newAlias)

  // Refresh accounts list to show updated alias
  await getAccountsList(plugin, dispatch)

  plugin.call('notification', 'toast', `Account alias updated to "${newAlias}"`)
}

export async function refreshAccountBalances (plugin: EnvironmentPlugin, dispatch: React.Dispatch<Actions>) {
  return refreshForCurrentProvider(plugin, async isCurrent => {
    const widgetState = plugin.getWidgetState()
    const allAccounts = widgetState.accounts?.defaultAccounts || []

    for (const account of allAccounts) {
      const balance = await plugin.call('blockchain', 'getBalanceInEther', account.account)
      if (!isCurrent()) return

      dispatch({ type: 'SET_ACCOUNT_BALANCE', payload: { address: account.account, balance: formatBalance(balance, 3) } })
    }
  })
}

export async function refreshForCurrentProvider (plugin: EnvironmentPlugin, refresh: (isCurrent: () => boolean) => Promise<void>) {
  const web3 = plugin.blockchain.web3()
  const isCurrent = () => !web3?.destroyed && plugin.blockchain.web3() === web3
  try {
    await refresh(isCurrent)
  } catch (error) {
    // A switch may cancel an in-flight read. The new provider starts its own refresh.
    if (isCurrent()) throw error
  }
}
