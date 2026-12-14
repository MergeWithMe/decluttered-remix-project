export const scriptTemplates = [
  {
    templateName: 'contractCreate2Factory',
    templateArtefact: {
      files: ['contracts/libs/create2-factory.sol']
    }
  },
  {
    templateName: 'contractDeployerScripts',
    templateArtefact: { files: ['scripts/contract-deployer/basic-contract-deploy.ts', 'scripts/contract-deployer/create2-factory-deploy.ts']}
  }
]
