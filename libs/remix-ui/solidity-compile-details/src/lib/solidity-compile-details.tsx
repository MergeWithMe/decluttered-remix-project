import React from 'react'
import SolidityCompile from './components/solidityCompile'

export interface RemixUiCompileDetailsProps {
  plugin?: any
  contractProperties?: any
  selectedContract?: string
  help?: any
  insertValue?: any
  saveAs: any
}

export function RemixUiCompileDetails({ plugin, contractProperties, selectedContract, saveAs, help, insertValue }: RemixUiCompileDetailsProps) {

  return (
    <>
      <SolidityCompile
        contractProperties={contractProperties}
        plugin={plugin}
        selectedContract={selectedContract}
        help={help}
        insertValue={insertValue}
        saveAs={saveAs}
      />
    </>
  )
}
