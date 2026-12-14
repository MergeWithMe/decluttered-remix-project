import React, { useEffect, useReducer, useState } from 'react'
import { EnvAppContext } from './contexts'
import { widgetInitialState, widgetReducer } from './reducers'
import EnvironmentPortraitView from './widgets/envPortraitView'
import { addFVSProvider, addProvider, getAccountsList, loadAllDelegations, refreshAccountBalances, refreshForCurrentProvider } from './actions'
import { formatBalance } from '@remix-ui/helper'
// eslint-disable-next-line @nrwl/nx/enforce-module-boundaries
import { EnvironmentPlugin } from 'apps/remix-ide/src/app/udapp/udappEnv'

function EnvironmentWidget({ plugin }: { plugin: EnvironmentPlugin }) {
  const widgetInitializer = plugin.getWidgetState ? plugin.getWidgetState() : null
  const [widgetState, dispatch] = useReducer(widgetReducer, widgetInitializer || widgetInitialState)
  const [themeQuality, setThemeQuality] = useState<string>('dark')

  useEffect(() => {
    if (plugin.setStateGetter) {
      plugin.setStateGetter(() => widgetState)
    }
    if (plugin.setDispatchGetter) {
      plugin.setDispatchGetter(() => dispatch)
    }
  }, [widgetState])

  useEffect(() => {
    plugin.call('theme', 'currentTheme').then((theme) => {
      setThemeQuality(theme.quality)
    })

    plugin.on('theme', 'themeChanged', (theme: any) => {
      setThemeQuality(theme.quality)
    })
  }, [])

  useEffect(() => {
    if (!plugin.isAlreadyInitialized()) {
      (async () => {
        dispatch({ type: 'LOADING_ALL_PROVIDERS', payload: null })
        dispatch({ type: 'LOADING_ALL_ACCOUNTS', payload: null })
        await plugin.call('blockchain', 'resetAndInit')
        // VM
        const titleVM = 'Execution environment is local to Remix.  Data is only saved to browser memory and will vanish upon reload.'
        await addProvider({ position: 1, name: 'vm-osaka', displayName: 'Osaka', category: 'Remix VM', providerConfig: { isVM: true, isRpcForkedState: false, statePath: '.states/vm-osaka/state.json', fork: 'osaka' }, dataId: 'settingsVMOsakaMode', title: titleVM }, plugin, dispatch)
        await addProvider({ position: 2, name: 'vm-prague', displayName: 'Prague', category: 'Remix VM', providerConfig: { isVM: true, isRpcForkedState: false, statePath: '.states/vm-prague/state.json', fork: 'prague' }, dataId: 'settingsVMPectraMode', title: titleVM }, plugin, dispatch)
        await addProvider({ position: 3, name: 'vm-cancun', displayName: 'Cancun', category: 'Remix VM', providerConfig: { isVM: true, isRpcForkedState: false, statePath: '.states/vm-cancun/state.json', fork: 'cancun' }, dataId: 'settingsVMCancunMode', title: titleVM }, plugin, dispatch)
        await addProvider({ position: 50, name: 'vm-shanghai', displayName: 'Shanghai', category: 'Remix VM', providerConfig: { isVM: true, isRpcForkedState: false, statePath: '.states/vm-shanghai/state.json', fork: 'shanghai' }, dataId: 'settingsVMShanghaiMode', title: titleVM }, plugin, dispatch)
        await addProvider({ position: 51, name: 'vm-paris', displayName: 'Paris', category: 'Remix VM', providerConfig: { isVM: true, isRpcForkedState: false, statePath: '.states/vm-paris/state.json', fork: 'paris' }, dataId: 'settingsVMParisMode', title: titleVM }, plugin, dispatch)
        await addProvider({ position: 52, name: 'vm-london', displayName: 'London', category: 'Remix VM', providerConfig: { isVM: true, isRpcForkedState: false, statePath: '.states/vm-london/state.json', fork: 'london' }, dataId: 'settingsVMLondonMode', title: titleVM }, plugin, dispatch)
        await addProvider({ position: 53, name: 'vm-berlin', displayName: 'Berlin', category: 'Remix VM', providerConfig: { isVM: true, isRpcForkedState: false, statePath: '.states/vm-berlin/state.json', fork: 'berlin' }, dataId: 'settingsVMBerlinMode', title: titleVM }, plugin, dispatch)
        await addProvider({ position: 6, name: 'vm-custom-fork', displayName: 'Local archive node', category: 'VM Fork', providerConfig: { isVM: true, isVMStateForked: true, isRpcForkedState: true, fork: '' }, dataId: 'settingsVMCustomMode', title: titleVM }, plugin, dispatch)

        // nodes on this machine or in the private network
        await addProvider({ position: 10, name: 'basic-http-provider', displayName: 'Local HTTP node', providerConfig: { isVM: false, isRpcForkedState: false, fork: '' } }, plugin, dispatch)
        await addProvider({ position: 20, name: 'hardhat-provider', displayName: 'Hardhat Provider', category: 'Dev', providerConfig: { isVM: false, isRpcForkedState: false, fork: '' } }, plugin, dispatch)
        await addProvider({ position: 21, name: 'ganache-provider', displayName: 'Ganache Provider', category: 'Dev', providerConfig: { isVM: false, isRpcForkedState: false, fork: '' } }, plugin, dispatch)
        await addProvider({ position: 22, name: 'foundry-provider', displayName: 'Foundry Provider', category: 'Dev', providerConfig: { isVM: false, isRpcForkedState: false, fork: '' } }, plugin, dispatch)

        dispatch({ type: 'COMPLETED_LOADING_ALL_PROVIDERS', payload: null })

        plugin.on('filePanel', 'workspaceInitializationCompleted', async () => {
          const ssExists = await plugin.call('fileManager', 'exists', '.states/forked_states')
          if (ssExists) {
            const savedStatesDetails = await plugin.call('fileManager', 'readdir', '.states/forked_states')
            const savedStatesFiles = Object.keys(savedStatesDetails)
            let pos = 10
            for (const filePath of savedStatesFiles) {
              pos += 1
              await addFVSProvider(filePath, pos, plugin, dispatch)
            }
          }
        })

        // Mark as initialized at plugin level to prevent re-initialization
        plugin.markAsInitialized()
      })()
    }

    plugin.on('blockchain', 'contextChanged', () => refreshForCurrentProvider(plugin, async isCurrent => {
      await getAccountsList(plugin, dispatch)
      if (!isCurrent()) return
      // Load delegations for all accounts after accounts are loaded
      const currentProvider = await plugin.call('blockchain', 'getProvider')
      const accounts = await plugin.call('blockchain', 'getAccounts')
      if (!isCurrent()) return
      if (accounts && accounts.length > 0) {
        dispatch({ type: 'SET_SELECTED_ACCOUNT', payload: accounts[0] })
        // Convert account addresses to Account objects for loadAllDelegations
        const accountObjects = accounts.map((addr: string) => ({ account: addr } as any))
        await loadAllDelegations(plugin, accountObjects, currentProvider, dispatch)
      }
      if (!isCurrent()) return
      dispatch({ type: 'COMPLETED_LOADING_ALL_ACCOUNTS', payload: null })
    }))

    plugin.on('blockchain', 'networkStatus', async (networkStatus: any) => {
      dispatch({ type: 'SET_NETWORK_STATUS', payload: { chainId: networkStatus.network.id, name: networkStatus.network.name } })
      await refreshAccountBalances(plugin, dispatch)
    })

    plugin.on('udappDeployedContracts', 'deployedInstanceUpdated', async (deployedInstances: any[]) => {

      dispatch({ type: 'SET_DEPLOYED_CONTRACTS_COUNT', payload: deployedInstances.length })
    })

    plugin.on('udappTransactions', 'transactionRecorderUpdated', async (transactions: any[]) => {
      dispatch({ type: 'SET_TRANSACTION_RECORDER_COUNT', payload: transactions.length })
    })

    plugin.on('blockchain', 'transactionExecuted', async (error) => {
      if (error) return
      await refreshAccountBalances(plugin, dispatch)
    })

    // Cleanup function to remove event listeners when component unmounts
    return () => {
      plugin.off('filePanel', 'workspaceInitializationCompleted')
      plugin.off('blockchain', 'contextChanged')
      plugin.off('blockchain', 'networkStatus')
      plugin.off('udappDeployedContracts', 'deployedInstanceUpdated')
      plugin.off('udappTransactions', 'transactionRecorderUpdated')
      plugin.off('blockchain', 'transactionExecuted')
    }
  }, [])

  return (
    <EnvAppContext.Provider value={{ widgetState, dispatch, plugin, themeQuality }}>
      <EnvironmentPortraitView />
    </EnvAppContext.Provider>
  )
}

export default EnvironmentWidget
