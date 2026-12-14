import { StatusEvents } from "@remixproject/plugin-utils"
import { ReadBlobResult, ReadCommitResult, StatusRow } from "isomorphic-git"
import { commitChange, branch, logInputType, currentBranchInput, branchInputType, checkoutInputType, addInputType, rmInputType, resolveRefInput, readBlobInput, commitInputType, statusInput, initInputType } from "../types/git"

export interface IGitApi {
  events: {
      "checkout": () => void
      "add": () => void
      "rm": () => void
      "commit": () => void
      "branch": () => void
      "init": () => void
  } & StatusEvents,
  methods: {
      getCommitChanges(oid1: string, oid2: string): Promise<commitChange[]>
      branches(input?: currentBranchInput): Promise<branch[]>,
      log(input: logInputType): Promise<ReadCommitResult[]>,
      currentbranch(input?: currentBranchInput): Promise<branch>
      branch(input: branchInputType): Promise<void>
      checkout(input: checkoutInputType): Promise<void>
      add(input: addInputType): Promise<void>
      rm(input: rmInputType): Promise<void>
      resolveref(input: resolveRefInput): Promise<string>
      readblob(input: readBlobInput): Promise<ReadBlobResult>
      commit(input: commitInputType): Promise<string>
      status(input?: statusInput): Promise<Array<StatusRow>>
      init(input?: initInputType): Promise<void>
      version: () => Promise<string>
  }
}

