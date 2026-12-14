import { branch, commitChange, currentBranchInput, isoGitFSConfig } from '@remix-api'
import git from 'isomorphic-git'

const currentbranch = async (input: currentBranchInput, fsConfig: isoGitFSConfig): Promise<branch> => {
  try {
    const name = await git.currentBranch({ ...fsConfig, ...input })
    return { name: name || '' }
  } catch (e) {
    return undefined
  }
}

const branches = async (fsConfig: isoGitFSConfig): Promise<branch[]> => {
  try {
    return (await git.listBranches(fsConfig)).map((name) => ({ name }))
  } catch (e) {
    console.log(e)
    return []
  }
}

const getCommitChanges = async (commitHash1: string, commitHash2: string, fsConfig: isoGitFSConfig) => {
  const result: commitChange[] = await git.walk({
    ...fsConfig,
    trees: [git.TREE({ ref: commitHash1 }), git.TREE({ ref: commitHash2 })],
    map: async function (filepath, [A, B]) {

      if (filepath === '.') {
        return
      }
      try {
        if ((A && await A.type()) === 'tree' || B && (await B.type()) === 'tree') {
          return
        }
      } catch (e) {
        // ignore
      }

      // generate ids
      const Aoid = A && await A.oid() || undefined
      const Boid = B && await B.oid() || undefined

      const commitChange: Partial<commitChange> = {
        hashModified: commitHash1,
        hashOriginal: commitHash2,
        path: filepath,
      }

      // determine modification type
      if (Aoid !== Boid) {
        commitChange.type = "modified"
      }
      if (Aoid === undefined) {
        commitChange.type = "deleted"
      }
      if (Boid === undefined || !commitHash2) {
        commitChange.type = "added"
      }
      if (Aoid === undefined && Boid === undefined) {
        commitChange.type = "unknown"
      }
      if (commitChange.type)
        return commitChange
      else
        return undefined
    },
  })

  return result
}

export const isoGit = {
  currentbranch,
  branches,
  getCommitChanges
}
