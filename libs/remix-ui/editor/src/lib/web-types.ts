import { remixTypes } from './remix-plugin-types'

export const loadTypes = async (monaco) => {
  // remix
  const indexRemixApi = remixTypes + `\n
    declare global {
        const remix: PluginClient;
        const web3Provider;
        const require;
    }
    `
  monaco.languages.typescript.typescriptDefaults.addExtraLib(indexRemixApi)

  // @ts-ignore
  const chaiType = await import('raw-loader!@types/chai/index.d.ts')
  monaco.languages.typescript.typescriptDefaults.addExtraLib(chaiType.default, `file:///node_modules/@types/chai/index.d.ts`)

  // @ts-ignore
  const mochaType = await import('raw-loader!@types/mocha/index.d.ts')
  monaco.languages.typescript.typescriptDefaults.addExtraLib(mochaType.default, `file:///node_modules/@types/mocha/index.d.ts`)

  const loadedElement = document.createElement('span')
  loadedElement.setAttribute('data-id', 'typesloaded')
  document.body.appendChild(loadedElement)
}
