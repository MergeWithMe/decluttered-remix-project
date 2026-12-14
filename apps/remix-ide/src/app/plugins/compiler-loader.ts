import { Plugin } from '@remixproject/engine'
import { SOLC_FOLDER } from '@remix-project/remix-solidity'
import type { iSolJsonBinData } from '@remix-project/remix-lib'

const profile = {
  displayName: 'compilerLoader',
  name: 'compilerloader',
  description: 'Lists the Solidity compilers bundled with the app',
  methods: ['getJsonBinData'],
  events: ['jsonBinDataLoaded']
}

export class CompilerLoaderPlugin extends Plugin {
  constructor() {
    super(profile)
  }

  async getJsonBinData(): Promise<iSolJsonBinData> {
    const response = await fetch(`${SOLC_FOLDER}/list.json`)
    if (!response.ok) throw new Error('The bundled compiler list is missing. Run "yarn vendor:fetch" and build again.')
    const data: iSolJsonBinData = await response.json()
    this.emit('jsonBinDataLoaded', data)
    return data
  }
}
