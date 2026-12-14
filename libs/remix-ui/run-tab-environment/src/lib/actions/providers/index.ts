import { Engine, Plugin } from "@remixproject/engine"
import { Actions, ProviderDetails } from "../../types"
import { PROVIDER_DESCRIPTIONS, PROVIDER_LOGOS } from "../../constants"
import { ProviderWrapper } from "./providerWrapper"
import { ForkedVMStateProvider } from "./vm-provider"
// eslint-disable-next-line @nrwl/nx/enforce-module-boundaries
import { EnvironmentPlugin } from 'apps/remix-ide/src/app/udapp/udappEnv'
import { isLocalUrl, LOCAL_ONLY_MESSAGE } from '@remix-project/remix-lib'
import * as packageJson from '../../../../../../../package.json'

export async function addProvider (providerDetails: ProviderDetails, plugin: EnvironmentPlugin, dispatch: React.Dispatch<Actions>) {
  const { position, name, displayName, category, providerConfig, dataId = '', title = '' } = providerDetails
  const provider = {
    position,
    options: {},
    dataId,
    name,
    displayName,
    description: PROVIDER_DESCRIPTIONS[name] || displayName,
    logos: PROVIDER_LOGOS[name],
    config: providerConfig,
    title,
    category,
    init: async function () {
      const options = await plugin.call(name, 'init')
      if (options) {
        this.options = options
        if (options['fork']) this.config.fork = options['fork']
        if (options['nodeUrl']) this.config.nodeUrl = options['nodeUrl']
        if (options['blockNumber']) this.config.blockNumber = options['blockNumber']
      }
    },
    provider: new ProviderWrapper(plugin, name)
  }
  await plugin.call('blockchain', 'addProvider', provider)
  dispatch({ type: 'ADD_PROVIDER', payload: provider })
  plugin.emit('providerAdded', {
    name,
    displayName,
    description: PROVIDER_DESCRIPTIONS[name] || displayName,
    logos: PROVIDER_LOGOS[name],
    isVM: providerConfig.isVM,
    isForkedState: providerConfig.isRpcForkedState,
  })
}

// Forked VM States
export async function addFVSProvider (stateFilePath: string, pos: number, plugin: EnvironmentPlugin, dispatch: React.Dispatch<Actions>) {
  let stateDetail = await plugin.call('fileManager', 'readFile', stateFilePath)
  stateDetail = JSON.parse(stateDetail)
  if (stateDetail.nodeUrl && !isLocalUrl(stateDetail.nodeUrl)) {
    await plugin.call('terminal', 'log', { type: 'warn', value: `Saved state "${stateDetail.stateName}" was skipped because it depends on ${stateDetail.nodeUrl}. ${LOCAL_ONLY_MESSAGE}` })
    return
  }
  const providerName = 'vm-fs-' + stateDetail.stateName
  PROVIDER_DESCRIPTIONS[providerName] = JSON.stringify({
    name: providerName,
    latestBlock: stateDetail.latestBlockNumber,
    timestamp: stateDetail.savingTimestamp
  })
  // Create and register provider plugin for saved states
  const fvsProvider = new ForkedVMStateProvider({
    name: providerName,
    displayName: stateDetail.stateName,
    kind: 'provider',
    description: PROVIDER_DESCRIPTIONS[providerName],
    methods: ['sendAsync', 'init'],
    version: packageJson.version
  }, plugin.blockchain, stateDetail.forkName, stateDetail.nodeUrl, stateDetail.blockNumber)

  const isRpcForkedState = !!stateDetail.nodeUrl

  plugin.engine.register(fvsProvider)
  await addProvider({ position: pos, name: providerName, displayName: stateDetail.stateName, category: 'Forked State', providerConfig: { nodeUrl: stateDetail.nodeUrl, baseBlockNumber: stateDetail.baseBlockNumber, isVM: true, isRpcForkedState, isVMStateForked: true, statePath: `.states/forked_states/${stateDetail.stateName}.json`, fork: stateDetail.forkName } }, plugin, dispatch)
}
