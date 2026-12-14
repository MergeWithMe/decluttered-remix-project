/* global ethereum */
'use strict'
import { RLP } from '@ethereumjs/rlp'
import { hash } from '@remix-project/remix-lib'
import { bytesToHex, hexToBytes, unpadBytes, Account, bigIntToHex, MapDB, bytesToBigInt, BIGINT_0, BIGINT_1, KECCAK256_RLP, equalsBytes, createAccount, PrefixedHexString, Address } from '@ethereumjs/util'
import { JsonRpcProvider } from 'ethers'
import { execution, assertLocalUrl } from '@remix-project/remix-lib'
const { LogsManager } = execution
import { VmProxy } from './VmProxy'
import { createVM, VM } from '@ethereumjs/vm'
import { Common, ConsensusType, Mainnet, CommonOpts } from '@ethereumjs/common'
import { MerklePatriciaTrie, createMPT } from '@ethereumjs/mpt'
import { MerkleStateManager, MerkleStateManagerOpts } from '@ethereumjs/statemanager'
import { StateManagerInterface, StorageDump } from '@ethereumjs/common'
import { createEVM } from '@ethereumjs/evm'
import { Blockchain, DBSaveLookups, createBlockchain } from '@ethereumjs/blockchain'
import { Block, BlockHeader, createBlock, createBlockFromRLP } from '@ethereumjs/block'
import { TypedTransaction } from '@ethereumjs/tx'
import { State } from './provider'

/**
 * Options for constructing a {@link StateManager}.
 */
export interface DefaultStateManagerOpts {
  /**
   * A {@link Trie} instance
   */
  trie?: MerklePatriciaTrie
  /**
   * Option to prefix codehashes in the database. This defaults to `true`.
   * If this is disabled, note that it is possible to corrupt the trie, by deploying code
   * which code is equal to the preimage of a trie-node.
   * E.g. by putting the code `0x80` into the empty trie, will lead to a corrupted trie.
   */
  prefixCodeHashes?: boolean
}

/*
  extend vm state manager and instantiate VM
*/
class StateManagerCommonStorageDump extends MerkleStateManager {
  keyHashes: { [key: string]: string }
  constructor (opts: MerkleStateManagerOpts = {}) {
    super(opts)
    this.keyHashes = {}
  }

  getDb () {
    // @ts-ignore
    return this._trie.database().db
  }

  putStorage (address, key, value) {
    this.keyHashes[bytesToHex(hash.keccak(key))] = bytesToHex(key)
    return super.putStorage(address, key, value)
  }

  shallowCopy(): StateManagerCommonStorageDump {
    const copyState = new StateManagerCommonStorageDump({
      trie: this._trie.shallowCopy(false),
    })
    copyState.keyHashes = this.keyHashes
    return copyState
  }

  async dumpStorage (address): Promise<StorageDump> {
    await this.flush()
    const account = await this.getAccount(address)
    if (!account) {
      throw new Error(`dumpStorage f() can only be called for an existing account`)
    }
    const trie = this._getStorageTrie(address, account)

    const values = await trie.getValueMap().then((value) => {
      return value.values
    })
    const ret = {}
    for (const key in values) {
      ret[key] = {
        key: this.keyHashes[key],
        value: bytesToHex(RLP.decode(values[key] ?? new Uint8Array(0)) as Uint8Array)
      }
    }
    return ret
  }
}

/**
 * Connects to the node a fork reads its state from. Every fork goes through here,
 * including forks restored from a saved state file.
 */
async function connectForkNode (nodeUrl: string): Promise<JsonRpcProvider> {
  const provider = new JsonRpcProvider(assertLocalUrl(nodeUrl))
  try {
    await provider._detectNetwork()
  } catch (e) {
    provider.destroy()
    throw new Error(`No JSON-RPC node answers at ${nodeUrl}. ${e.message}`)
  }
  return provider
}

/** A node that has pruned the state of the fork block would fail later, on the first storage read. */
async function assertStateAvailable (provider: JsonRpcProvider, nodeUrl: string, blockTag: string) {
  try {
    await provider.send('eth_getBalance', ['0x0000000000000000000000000000000000000000', blockTag])
  } catch (e) {
    const reason = e?.error?.message || e.message
    throw new Error(`The node at ${nodeUrl} has no state for block ${Number(blockTag)}. Forking a past block needs an archive node. ${reason}`)
  }
}

type NodeAccount = { balance: bigint, nonce: bigint, code: Uint8Array, storage: Map<string, Promise<Uint8Array>> }

/**
 * The state of the fork block, read from the local archive node on demand.
 * It never changes, so every answer is kept.
 * `eth_getProof` isn't used: many archive nodes only serve it for recent blocks.
 */
class ForkedBlockState {
  private accounts = new Map<string, Promise<NodeAccount>>()

  constructor (private provider: JsonRpcProvider, private blockTag: string) {}

  private once<T> (cache: Map<string, Promise<T>>, key: string, load: () => Promise<T>): Promise<T> {
    if (!cache.has(key)) {
      const loading = load()
      cache.set(key, loading)
      loading.catch(() => cache.delete(key)) // the next read tries again
    }
    return cache.get(key)
  }

  getAccount (address: Address): Promise<NodeAccount> {
    return this.once(this.accounts, address.toString(), async () => {
      const [balance, nonce, code] = await Promise.all([
        this.provider.getBalance(address.toString(), this.blockTag),
        this.provider.getTransactionCount(address.toString(), this.blockTag),
        this.provider.getCode(address.toString(), this.blockTag)
      ])
      return { balance, nonce: BigInt(nonce), code: hexToBytes(code as PrefixedHexString), storage: new Map() }
    })
  }

  async getStorage (address: Address, key: Uint8Array): Promise<Uint8Array> {
    const { storage } = await this.getAccount(address)
    return this.once(storage, bytesToHex(key), async () => {
      const value = await this.provider.getStorage(address.toString(), bytesToBigInt(key), this.blockTag)
      return unpadBytes(hexToBytes(value as PrefixedHexString))
    })
  }

  /** The slots of an account which have been read so far */
  async getKnownStorage (address: Address): Promise<[string, Uint8Array][]> {
    const { storage } = await this.getAccount(address)
    return Promise.all([...storage].map(async ([key, value]) => [key, await value] as [string, Uint8Array]))
  }
}

// Written instead of removing a slot, otherwise the slot would show the value of the node again.
// Can't be mistaken for a stored value: those have no leading zeros.
const ZEROED_SLOT = Uint8Array.of(0)
// Set in the storage trie of an account whose storage on the node is void. Slots have 32 bytes keys.
const STORAGE_CLEARED_KEY = Uint8Array.of(0)

/**
 * State of a forked VM. The trie only holds what changed since the fork,
 * everything else comes from the forked block.
 */
class ForkStateManager extends StateManagerCommonStorageDump {
  constructor (private forkedBlock: ForkedBlockState, trie: MerklePatriciaTrie) {
    super({ trie })
  }

  shallowCopy (): ForkStateManager {
    const copyState = new ForkStateManager(this.forkedBlock, this._trie.shallowCopy(false))
    copyState.keyHashes = this.keyHashes
    return copyState
  }

  async getAccount (address: Address): Promise<Account | undefined> {
    let account = await super.getAccount(address)
    if (!account) {
      const { balance, nonce, code } = await this.forkedBlock.getAccount(address)
      account = createAccount({ balance, nonce, codeHash: hash.keccak(code) })
    }
    return account.isEmpty() && equalsBytes(account.storageRoot, KECCAK256_RLP) ? undefined : account
  }

  async putAccount (address: Address, account: Account | undefined): Promise<void> {
    if (account) await super.putAccount(address, account)
    else await this.deleteAccount(address)
  }

  async deleteAccount (address: Address): Promise<void> {
    await super.putAccount(address, new Account())
    await this.clearStorage(address)
  }

  async getCode (address: Address): Promise<Uint8Array> {
    const code = await super.getCode(address)
    if (code.length > 0) return code
    const account = await this.getAccount(address)
    return account?.isContract() ? (await this.forkedBlock.getAccount(address)).code : code
  }

  async getStorage (address: Address, key: Uint8Array): Promise<Uint8Array> {
    const value = await super.getStorage(address, key)
    if (value.length > 0) return equalsBytes(value, ZEROED_SLOT) ? new Uint8Array(0) : value
    return await this.isStorageCleared(address) ? value : this.forkedBlock.getStorage(address, key)
  }

  async clearStorage (address: Address): Promise<void> {
    await super.clearStorage(address)
    await this._writeContractStorage(address, await super.getAccount(address), STORAGE_CLEARED_KEY, Uint8Array.of(1))
  }

  protected async _writeContractStorage (address: Address, account: Account, key: Uint8Array, value: Uint8Array) {
    await super._writeContractStorage(address, account, key, value.length > 0 ? value : ZEROED_SLOT)
  }

  private async isStorageCleared (address: Address): Promise<boolean> {
    const account = await super.getAccount(address)
    return !!account && await this._getStorageTrie(address, account).get(STORAGE_CLEARED_KEY) !== null
  }

  async dumpStorage (address: Address): Promise<StorageDump> {
    const storage: Record<string, any> = await super.dumpStorage(address)
    delete storage[bytesToHex(hash.keccak(STORAGE_CLEARED_KEY))]
    if (await this.isStorageCleared(address)) return storage
    for (const [key, value] of await this.forkedBlock.getKnownStorage(address)) {
      const keyHash = bytesToHex(hash.keccak(hexToBytes(key as PrefixedHexString)))
      if (value.length > 0 && !storage[keyHash]) storage[keyHash] = { key, value: bytesToHex(value) }
    }
    return storage
  }
}

export type CurrentVm = {
  vm: VM,
  web3vm: VmProxy,
  stateManager: StateManagerInterface,
  common: Common,
  baseBlockNumber: string // hex
}

export class VMCommon extends Common {

  constructor (opts: CommonOpts) {
    super(opts)
  }

  /**
    * Always return the fork set at initialization
    */
  setHardforkBy() {
    return this._hardfork;
  }
}

const overrideBlockchain = (blockchain: Blockchain, context: VMContext) => {
  /**
   * Find the common ancestor of the new block and the old block.
   * @param newHeader - the new block header
   */
  const findCommonAncestor = async (newHeader: BlockHeader) => {
    if (!(blockchain as any)._headHeaderHash) throw new Error('No head header set')
    const ancestorHeaders = new Set<BlockHeader>()

    let header = await (blockchain as any)._getHeader((blockchain as any)._headHeaderHash)
    if (header.number > newHeader.number) {
      header = await (blockchain as any).getCanonicalHeader(newHeader.number)
      ancestorHeaders.add(header)
    } else {
      while (header.number !== newHeader.number && newHeader.number > BIGINT_0) {
        try {
          newHeader = await (blockchain as any)._getHeader(newHeader.parentHash, newHeader.number - BIGINT_1)
          ancestorHeaders.add(newHeader)
        } catch (err) {
          // parent header not found, we reach the start of the fork, jumping to the beginning.
          if (context.blocks['0x0']) newHeader = context.blocks['0x0'].header
          break
        }
      }
    }
    if (header.number !== newHeader.number) {
      throw new Error('Failed to find ancient header')
    }
    while (!equalsBytes(header.hash(), newHeader.hash()) && header.number > BIGINT_0) {
      header = await (blockchain as any).getCanonicalHeader(header.number - BIGINT_1)
      ancestorHeaders.add(header)
      newHeader = await (blockchain as any)._getHeader(newHeader.parentHash, newHeader.number - BIGINT_1)
      ancestorHeaders.add(newHeader)
    }
    if (!equalsBytes(header.hash(), newHeader.hash())) {
      throw new Error('Failed to find ancient header')
    }
    return {
      commonAncestor: header,
      ancestorHeaders: Array.from(ancestorHeaders),
    }
  }

  /**
   * Given a `header`, put all operations to change the canonical chain directly
   * into `ops`. This walks the supplied `header` backwards. It is thus assumed
   * that this header should be canonical header. For each header the
   * corresponding hash corresponding to the current canonical chain in the DB
   * is checked. If the number => hash reference does not correspond to the
   * reference in the DB, we overwrite this reference with the implied number =>
   * hash reference Also, each `_heads` member is checked; if these point to a
   * stale hash, then the hash which we terminate the loop (i.e. the first hash
   * which matches the number => hash of the implied chain) is put as this stale
   * head hash. The same happens to _headBlockHash.
   * @param header - The canonical header.
   * @param ops - The database operations list.
   * @hidden
   */
  const _rebuildCanonical = async (header: BlockHeader, ops: any[]) => {
    let currentNumber = header.number
    let currentCanonicalHash: Uint8Array = header.hash()

    // track the staleHash: this is the hash currently in the DB which matches
    // the block number of the provided header.
    let staleHash: Uint8Array | false = false
    const staleHeads: string[] = []
    let staleHeadBlock = false

    const loopCondition = async () => {
      staleHash = await (blockchain as any).safeNumberToHash(currentNumber)
      currentCanonicalHash = header.hash()
      return staleHash === false || !equalsBytes(currentCanonicalHash, staleHash)
    }

    while (await loopCondition()) {
      // handle genesis block
      const blockHash = header.hash()
      const blockNumber = header.number

      if (blockNumber === BIGINT_0) {
        break
      }

      DBSaveLookups(blockHash, blockNumber).map((op) => {
        ops.push(op)
      })

      // mark each key `_heads` which is currently set to the hash in the DB as
      // stale to overwrite later in `_deleteCanonicalChainReferences`.
      for (const name of Object.keys((blockchain as any)._heads)) {
        if (staleHash && equalsBytes((blockchain as any)._heads[name], staleHash)) {
          staleHeads.push(name)
        }
      }
      // flag stale headBlock for reset
      if (
        staleHash &&
        (blockchain as any)._headBlockHash !== undefined &&
        equalsBytes((blockchain as any)._headBlockHash, staleHash) === true
      ) {
        staleHeadBlock = true
      }

      try {
        header = await (blockchain as any)._getHeader(header.parentHash, --currentNumber)
      } catch (e) {
        break
      }
    }
    // When the stale hash is equal to the blockHash of the provided header,
    // set stale heads to last previously valid canonical block
    for (const name of staleHeads) {
      (blockchain as any)._heads[name] = currentCanonicalHash
    }
    // set stale headBlock to last previously valid canonical block
    if (staleHeadBlock) {
      (blockchain as any)._headBlockHash = currentCanonicalHash
    }
  }

  (blockchain as any)['findCommonAncestor'] = findCommonAncestor;
  (blockchain as any)['_rebuildCanonical'] = _rebuildCanonical
}

/*
  trigger contextChanged, web3EndpointChanged
*/
export class VMContext {
  currentFork: string
  blockGasLimitDefault: number
  blockGasLimit: number
  blocks: Record<string, Block>
  blockByTxHash: Record<string, Block>
  txByHash: Record<string, TypedTransaction>
  currentVm: CurrentVm
  web3vm: VmProxy
  logsManager: any // LogsManager
  exeResults: Record<string, TypedTransaction>
  nodeUrl: string
  /*
    This is the actual number of blocks that are added to the state.
  */
  latestBlockNumber: string
  /*
    This is the number of block that VMContext is instantiated with.
    The final amount of blocks will be `latestBlockNumber` and the value either `blockNumber` or `baseBlockNumber` + `blockNumber`
  */
  private blockNumber: number | 'latest'
  /*
    When a VM is using a live state, baseBlockNumber is the number at which the live state is forked.
  */
  baseBlockNumber: string
  stateDb: State
  rawBlocks: string[]
  serializedBlocks: Uint8Array[]

  constructor (fork?: string, nodeUrl?: string, blockNumber?: number | 'latest', stateDb?: State, blocksData?: string[], baseBlockNumber?: string) {
    this.blockGasLimitDefault = 4300000
    this.blockGasLimit = this.blockGasLimitDefault
    this.currentFork = fork || 'osaka'
    this.nodeUrl = nodeUrl ? assertLocalUrl(nodeUrl) : nodeUrl
    this.stateDb = stateDb
    this.blockNumber = blockNumber || 0
    this.baseBlockNumber = baseBlockNumber
    this.blocks = {}
    this.latestBlockNumber = '0x0'
    this.blockByTxHash = {}
    this.txByHash = {}
    this.exeResults = {}
    this.logsManager = new LogsManager()
    this.rawBlocks = blocksData
    this.serializedBlocks = []
  }

  async init () {
    this.currentVm = await this.createVm(this.currentFork)
  }

  async createVm (hardfork) {
    let stateManager: StateManagerInterface
    // state trie

    const db = this.stateDb ? new Map(Object.entries(this.stateDb).map(([k, v]) => [k, hexToBytes(v as any)])) : new Map()
    const mapDb = new MapDB(db)
    const trie = await createMPT({ useKeyHashing: true, db: mapDb, useRootPersistence: true })

    if (this.nodeUrl) {
      const provider = await connectForkNode(this.nodeUrl)
      // resolve `latest` to the actual block number
      if (this.blockNumber === 'latest') this.blockNumber = await provider.getBlockNumber()

      const blockTag = this.baseBlockNumber || '0x' + this.blockNumber.toString(16)
      await assertStateAvailable(provider, this.nodeUrl, blockTag)
      stateManager = new ForkStateManager(new ForkedBlockState(provider, blockTag), trie)
    } else {
      stateManager = new StateManagerCommonStorageDump({ trie })
    }

    const consensusType = hardfork === 'berlin' || hardfork === 'london' ? ConsensusType.ProofOfWork : ConsensusType.ProofOfStake
    const difficulty = consensusType === ConsensusType.ProofOfStake ? 0 : 69762765929000

    const common = new VMCommon({ chain: Mainnet, hardfork })
    const blocks = (this.rawBlocks || []).map(block => {
      const serializedBlock = hexToBytes(block as any)
      this.serializedBlocks.push(serializedBlock)
      return createBlockFromRLP(serializedBlock, { common })
    })
    const genesisBlock: Block = blocks.length > 0 && (blocks[0] || {}).isGenesis ? blocks[0] : createBlock({
      header: {
        timestamp: (new Date().getTime() / 1000 | 0),
        number: BIGINT_0,
        coinbase: '0x0e9281e9c6a0808672eaba6bd1220e144c9bb07a',
        difficulty,
        gasLimit: 8000000
      }
    }, { common })

    const blockchain = await createBlockchain({ common, validateBlocks: false, validateConsensus: false, genesisBlock })
    overrideBlockchain(blockchain, this)

    const evm = await createEVM({ common, allowUnlimitedContractSize: true, stateManager, blockchain })

    const vm = await createVM({
      common,
      activatePrecompiles: true,
      stateManager,
      blockchain,
      evm
    })

    if (this.nodeUrl) {
      if (!this.baseBlockNumber && this.blockNumber !== 'latest') {
        // the baseBlockNumber isn't set.
        // this means we are likely loading a VM mainnet fork from scratch,
        // so we take the current live block number as the baseBlockNumber.
        this.baseBlockNumber = '0x' + this.blockNumber.toString(16)
        this.latestBlockNumber = this.baseBlockNumber
      } else if (this.baseBlockNumber && this.blockNumber !== 'latest') {
        // the baseBlockNumber is set.
        // this means we are likely loading a VM mainnet fork from a previously saved state,
        // the latestBlockNumber is baseBlockNumber +
        this.latestBlockNumber = '0x' + (parseInt(this.baseBlockNumber) + blocks.length).toString(16)
      }
    } else {
      // it's a standard VM so everything starts from 0.
      this.baseBlockNumber = '0x0'
      this.latestBlockNumber = '0x' + this.blockNumber.toString(16)
    }

    // VmProxy and VMContext are very intricated.
    // VmProxy is used to track the EVM execution (to listen on opcode execution, in order for instance to generate the VM trace)
    const web3vm = new VmProxy(this)
    web3vm.setVM(vm)
    this.addBlock(genesisBlock, true)
    if (blocks.length > 0) blocks.splice(0, 1)
    for (const block of blocks) {
      await blockchain.putBlock(block)
      this.addBlock(block, false, false, web3vm)
    }

    return { vm, web3vm, stateManager, common, blocks, baseBlockNumber: this.baseBlockNumber }
  }

  getCurrentFork () {
    return this.currentFork
  }

  web3 () {
    return this.currentVm.web3vm
  }

  vm () {
    return this.currentVm.vm
  }

  vmObject () {
    return this.currentVm
  }

  addBlock (block: Block, genesis?: boolean, isCall?: boolean, web3vm?: VmProxy) {
    let blockNumber
    if (genesis) {
      blockNumber = 0
    } else if (this.baseBlockNumber) {
      blockNumber = BigInt(this.baseBlockNumber) + block.header.number
    } else {
      blockNumber = block.header.number
    }
    let blockNumberHex = bigIntToHex(blockNumber)
    if (blockNumberHex === '0x') blockNumberHex = '0x0'

    this.blocks[bytesToHex(block.hash())] = block
    this.blocks[blockNumberHex] = block
    this.latestBlockNumber = blockNumberHex

    if (!isCall && !genesis && web3vm) this.logsManager.checkBlock(blockNumberHex, block, web3vm)
    if (!isCall && !genesis && !web3vm) this.logsManager.checkBlock(blockNumberHex, block, this.web3())
  }

  trackTx (txHash, block, tx) {
    this.blockByTxHash[txHash] = block
    this.txByHash[txHash] = tx
  }

  trackExecResult (tx, execReult) {
    this.exeResults[tx] = execReult
  }
}
