import type { Host } from './host'
import type { Provider } from './provider'

/** The part of hardhat-ethers that makes sense without a hardhat project */
export const createHardhat = (host: Host, ethers: any, web3Provider: Provider) => {
  const provider = ethers.BrowserProvider ? new ethers.BrowserProvider(web3Provider) : new ethers.providers.Web3Provider(web3Provider)

  const getSigner = async (address?: string) => {
    const signer = await provider.getSigner(address)
    if (!signer.address) Object.defineProperty(signer, 'address', { value: await signer.getAddress() })
    return signer
  }

  const getSigners = async () => Promise.all((await provider.send('eth_accounts', [])).map(getSigner))

  const getArtifact = async (name: string) => {
    const contract = await host.call('compilerArtefacts', 'getArtefactsByContractName', name)
    if (!contract || !contract.artefact) throw new Error(`Contract artifacts not found for ${name}. Compile the contract first.`)
    return contract.artefact
  }

  const link = (evm: any, libraries: Record<string, string>) => {
    let bytecode: string = evm.bytecode.object
    for (const [file, references] of Object.entries<any>(evm.bytecode.linkReferences || {})) {
      for (const [name, positions] of Object.entries<any>(references)) {
        const address = libraries[name] || libraries[`${file}:${name}`]
        if (!address) throw new Error(`Missing address of library ${file}:${name}`)
        for (const { start, length } of positions) {
          bytecode = bytecode.slice(0, start * 2) + address.replace('0x', '') + bytecode.slice((start + length) * 2)
        }
      }
    }
    return '0x' + bytecode.replace('0x', '')
  }

  const getContractFactory = async (nameOrAbi: any, bytecodeOrOptions?: any, signer?: any) => {
    if (typeof nameOrAbi !== 'string') return new ethers.ContractFactory(nameOrAbi, bytecodeOrOptions, signer || await getSigner())
    const isSigner = bytecodeOrOptions && typeof bytecodeOrOptions.getAddress === 'function'
    const options = isSigner ? { signer: bytecodeOrOptions } : bytecodeOrOptions || {}
    const { abi, evm } = await getArtifact(nameOrAbi)
    return new ethers.ContractFactory(abi, link(evm, options.libraries || {}), options.signer || await getSigner())
  }

  const getContractAt = async (nameOrAbi: any, address: string, signer?: any) => {
    const abi = typeof nameOrAbi === 'string' ? (await getArtifact(nameOrAbi)).abi : nameOrAbi
    return new ethers.Contract(address, abi, signer || await getSigner())
  }

  const deployContract = async (name: string, args: unknown[] = [], options?: unknown) => {
    return (await getContractFactory(name, options)).deploy(...args)
  }

  return { ethers: { ...ethers, provider, getSigner, getSigners, getContractFactory, getContractAt, deployContract }, network: { provider: web3Provider } }
}
