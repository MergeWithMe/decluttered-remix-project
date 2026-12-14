export type commitChange = {
  type: commitChangeType
  path: string,
  hashModified: string,
  hashOriginal: string,
  original?: string,
  modified?: string,
  readonly?: boolean
}

export type commitChangeTypes = {
  "deleted": "D"
  "modified": "M"
  "added": "A",
  "unknown": "?"
}

export type branch = {
  name: string
}

export type commitChangeType = keyof commitChangeTypes

export type initInputType = {
  defaultBranch: string
}

export type author = {
  name: string,
  email: string,
}

export type logInputType = {
  ref: string,
  depth?: number,
}

export type branchInputType = {
  ref: string,
  checkout?: boolean
  refresh?: boolean
  force?: boolean
}

export type currentBranchInput = {
  fs: any,
  dir: string
}

export type checkoutInputType = {
  ref: string,
  force?: boolean,
  refresh?: boolean
}

export type addInputType = {
  filepath: string | string[]
}

export type rmInputType = {
  filepath: string
}

export type resolveRefInput = {
  ref: string
}

export type readBlobInput = {
  oid: string,
  filepath: string
}

export type commitInputType = {
  author: {
      name: string,
      email: string,
  },
  message: string,
}

export interface statusInput { ref: string, filepaths?: string[] }

export type isoGitFSConfig = {
  fs: any,
  dir: string,
}
