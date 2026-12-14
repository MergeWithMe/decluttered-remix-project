import { ReadCommitResult } from 'isomorphic-git'
import { author, branch, commitChange } from '@remix-api'
import { fileStatusResult, gitLog, storage } from '../types'
import { Actions } from './actions'

export const fileStatus = (files: fileStatusResult[]): Actions => {
  return {
    type: 'FILE_STATUS',
    payload: files
  }
}

export const fileStatusMerge = (files: fileStatusResult[]): Actions => {
  return {
    type: 'FILE_STATUS_MERGE',
    payload: files
  }
}

export const setCommits = (commits: ReadCommitResult[]): Actions => {
  return {
    type: 'SET_COMMITS',
    payload: commits
  }
}

export const setBranches = (branches: any[]): Actions => {
  return {
    type: 'SET_BRANCHES',
    payload: branches
  }
}

export const setLoading = (loading: boolean): Actions => {
  return {
    type: 'SET_LOADING',
    payload: loading
  }
}

export const setCanUseApp = (canUseApp: boolean): Actions => {
  return {
    type: 'SET_CAN_USE_APP',
    payload: canUseApp
  }
}

export const setCurrentBranch = (currentBranch: branch): Actions => {
  return {
    type: 'SET_CURRENT_BRANCH',
    payload: currentBranch
  }
}

export const setCurrenHead = (currentHead: string): Actions => {
  return {
    type: 'SET_CURRENT_HEAD',
    payload: currentHead
  }
}

export const setCanCommit = (canCommit: boolean): Actions => {
  return {
    type: 'SET_CAN_COMMIT',
    payload: canCommit
  }
}

export const setCommitChanges = (commitChanges: commitChange[]): Actions => {
  return {
    type: 'SET_COMMIT_CHANGES',
    payload: commitChanges
  }
}

export const setLocalBranchCommits = ({ branch, commits }: { branch: branch, commits: ReadCommitResult[] }): Actions => {
  return {
    type: 'SET_LOCAL_BRANCH_COMMITS',
    payload: { branch, commits }
  }
}

export const setLog = (message: gitLog): Actions => {
  return {
    type: 'SET_LOG',
    payload: message
  }
}

export const clearLog = (): Actions => {
  return {
    type: 'CLEAR_LOG',
    payload: undefined
  }
}

export const setVersion = (version: string): Actions => {
  return {
    type: 'SET_VERSION',
    payload: version
  }
}

export const setStoragePayload = (storage: storage): Actions => {
  return {
    type: 'SET_STORAGE',
    payload: storage
  }
}

export const setTimestamp = (timestamp: number): Actions => {
  return {
    type: 'SET_TIMESTAMP',
    payload: timestamp
  }
}

export const setGitLogCount = (count: number): Actions => {
  return {
    type: 'SET_GIT_LOG_COUNT',
    payload: count
  }
}

export const setAuthor = (author: author): Actions => {
  return {
    type: 'SET_AUTHOR',
    payload: author
  }
}
