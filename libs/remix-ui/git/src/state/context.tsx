import { addInputType, author, branch, checkoutInputType, commitChange, rmInputType } from '@remix-api'
import React from 'react'
import { fileStatusResult, gitLog } from '../types'

export interface gitActions {
  add(input: addInputType): Promise<void>
  rm(input: rmInputType): Promise<void>
  commit(message: string): Promise<any>
  addall(files: fileStatusResult[]): Promise<void>
  checkoutfile(file: string): Promise<void>
  checkout(input: checkoutInputType): Promise<void>
  createBranch(branch: string): Promise<void>
  getCommitChanges(oid1: string, oid2: string): Promise<commitChange[] | boolean>
  getBranchCommits(branch: branch): Promise<void>
  diff(commitChange: commitChange): Promise<void>
  resolveRef(ref: string): Promise<string>
  getBranches: () => Promise<void>
  sendToGitLog: (message: gitLog) => Promise<void>
  clearGitLog: () => Promise<void>
  getFileStatusMatrix(filespaths: []): Promise<void>
  gitlog(depth: number): Promise<void>
  init(): Promise<void>
  setStateGitLogCount(count: number): Promise<void>
}

export const gitActionsContext = React.createContext<gitActions>(null)

export interface pluginActions {
  statusChanged(data: any): void
  loadFiles(): void
  openFile(path: string): Promise<void>
  openDiff(change: commitChange): Promise<void>
  saveAuthor(author: author): Promise<void>
  showAlert({ title, message }: {title: string, message: string}): Promise<void>
  openFolderInSameWindow(path: string): Promise<void>
}

export const pluginActionsContext = React.createContext<pluginActions>(null)
