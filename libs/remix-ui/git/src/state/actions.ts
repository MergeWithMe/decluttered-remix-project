import { ReadCommitResult } from 'isomorphic-git'
import { author, branch, commitChange } from '@remix-api'
import { fileStatusResult, gitLog, storage } from '../types'

export interface ActionPayloadTypes {
  FILE_STATUS: fileStatusResult[]
  FILE_STATUS_MERGE: fileStatusResult[]
  SET_COMMITS: ReadCommitResult[]
  SET_BRANCHES: branch[]
  SET_CURRENT_BRANCH: branch
  SET_CURRENT_HEAD: string
  SET_CAN_USE_APP: boolean
  SET_LOADING: boolean
  SET_CAN_COMMIT: boolean
  SET_COMMIT_CHANGES: commitChange[]
  SET_LOCAL_BRANCH_COMMITS: {
    branch: branch
    commits: ReadCommitResult[]
  }
  SET_AUTHOR: author
  SET_LOG: gitLog
  CLEAR_LOG: void
  SET_VERSION: string
  SET_STORAGE: storage
  SET_TIMESTAMP: number
  SET_GIT_LOG_COUNT: number
}

export interface Action<T extends keyof ActionPayloadTypes> {
  type: T,
  payload: ActionPayloadTypes[T]
}

export type Actions = {[A in keyof ActionPayloadTypes]: Action<A>}[keyof ActionPayloadTypes]
