import { author, branch, commitChange, CustomRemixApi } from '@remix-api'
import { ReadCommitResult } from 'isomorphic-git'
import { Plugin } from '@remixproject/engine'

export interface IGitUi {
  plugin: Plugin<any, CustomRemixApi>
}

export type gitState = {
  currentBranch: branch
  currentHead: string
  commits: ReadCommitResult[]
  canCommit: boolean
  branches: branch[]
  fileStatusResult: fileStatusResult[]
  canUseApp: boolean
  loading: boolean
  storage: storage
  staged: fileStatusResult[]
  untracked: fileStatusResult[]
  deleted: fileStatusResult[]
  modified: fileStatusResult[]
  allchangesnotstaged: fileStatusResult[]
  commitChanges: commitChange[]
  localBranchCommits: Record<string, ReadCommitResult[]>
  author: author
  log: gitLog[]
  version: string
  timestamp: number
  gitLogCount: number
}

export type gitLog = {
  type: 'error' | 'warning' | 'info' | 'success',
  message: string
}

export const defaultGitState: gitState = {
  currentBranch: { name: '' },
  currentHead: '',
  commits: [],
  canCommit: true,
  branches: [],
  fileStatusResult: [],
  staged: [],
  untracked: [],
  deleted: [],
  modified: [],
  allchangesnotstaged: [],
  canUseApp: false,
  loading: false,
  storage: {
    used: 0,
    total: 0,
    available: 0,
    percentUsed: 0,
    enabled: false
  },
  commitChanges: [],
  localBranchCommits: {},
  author: null,
  log: [],
  version: '',
  timestamp: 0,
  gitLogCount: 22
}

export type fileStatusResult = {
  filename: string,
  status?: fileStatus
  statusNames?: string[]
}

export type fileStatus = [string, 0 | 1, 0 | 1 | 2, 0 | 1 | 2 | 3]

export type statusMatrixType = { matrix: string[] | undefined; status: string[] }

export type sourceControlGroup = {
  group: fileStatusResult[],
  name: string
}

export type storage = {
  used: number,
  total: number
  available: number
  percentUsed: number
  enabled: boolean
}

export enum gitUIPanels {
  SOURCECONTROL = '0',
  COMMITS = '1',
  BRANCHES = '2',
  SETUP = '3',
  LOG = '4'
}
