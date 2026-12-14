import { ReadBlobResult, ReadCommitResult } from 'isomorphic-git'
import React from 'react'
import { Plugin } from '@remixproject/engine'
import { addInputType, author, branch, checkoutInputType, commitChange, CustomRemixApi, rmInputType } from '@remix-api'
import { clearLog, fileStatus, fileStatusMerge, setAuthor, setBranches, setCanCommit, setCommitChanges, setCommits, setCurrenHead, setCurrentBranch, setGitLogCount, setLoading, setLocalBranchCommits, setLog, setStoragePayload, setTimestamp } from '../state/gitpayload'
import { Actions } from '../state/actions'
import { statusMatrixType, gitLog, fileStatusResult, storage } from '../types'
import { removeSlash } from '../utils'
import { setFileDecorators } from './pluginActions'

export const fileStatuses = [
  ["new,untracked", 0, 2, 0], // new, untracked
  ["added,staged", 0, 2, 2], //
  ["added,staged,with unstaged changes", 0, 2, 3], // added, staged, with unstaged changes
  ["unmodified", 1, 1, 1], // unmodified
  ["modified,unstaged", 1, 2, 1], // modified, unstaged
  ["modified,staged", 1, 2, 2], // modified, staged
  ["modified,staged,with unstaged changes", 1, 2, 3], // modified, staged, with unstaged changes
  ["deleted,unstaged", 1, 0, 1], // deleted, unstaged
  ["deleted,staged", 1, 0, 0],
  ["unmodified", 1, 1, 3],
  ["added,deleted", 0, 0, 3],
  ["unstaged,modified", 1, 2, 0]
];

const statusmatrix: statusMatrixType[] = fileStatuses.map((x: any) => {
  return {
    matrix: x.shift().split(","),
    status: x,
  };
});

let plugin: Plugin<any, CustomRemixApi>, dispatch: React.Dispatch<Actions>

export const setPlugin = (p: Plugin, dispatcher: React.Dispatch<Actions>) => {
  plugin = p
  dispatch = dispatcher
}

export const init = async () => {
  await plugin.call('dgitApi', 'init');
  dispatch(setTimestamp(Date.now()))
  await getBranches();
}

export const getBranches = async () => {

  const branches = await plugin.call('dgitApi', 'branches')

  dispatch(setBranches(branches));
  await showCurrentBranch();
}

export const getFileStatusMatrix = async (filepaths: string[]) => {

  dispatch(setLoading(true))
  const fileStatusResult = await statusMatrix(filepaths);
  fileStatusResult.map((m) => {
    statusmatrix.map((sm) => {
      if (JSON.stringify(sm.status) === JSON.stringify(m.status)) {
        m.statusNames = sm.matrix;
      }
    });
  });
  if (!filepaths) {
    dispatch(fileStatus(fileStatusResult))
  } else {
    dispatch(fileStatusMerge(fileStatusResult))
    setFileDecorators(fileStatusResult)
  }

  dispatch(setLoading(false))
}

export const getCommits = async (depth: number) => {

  try {
    const commits: ReadCommitResult[] = await plugin.call(
      'dgitApi',
      "log",
      { ref: "HEAD", depth: depth }
    );

    return commits;
  } catch (e) {
    return [];
  }
}

export const gitlog = async (depth: number) => {
  dispatch(setLoading(true))
  let commits = []
  try {
    commits = await getCommits(depth)
  } catch (e) {
  }
  dispatch(setCommits(commits))
  await showCurrentBranch()
  dispatch(setLoading(false))

}

export const setStateGitLogCount = async (count: number) => {
  dispatch(setGitLogCount(count))
}

export const showCurrentBranch = async () => {
  try {
    const branch = await currentBranch();
    dispatch(setCanCommit((branch && branch.name !== "")));
    dispatch(setCurrentBranch(branch));
  } catch (e) {
    console.log(e)
    dispatch(setCanCommit(false));
    dispatch(setCurrentBranch({ name: '' }));
  }

  try {
    const currentHead = await getCommitFromRef('HEAD');
    dispatch(setCurrenHead(currentHead));
  } catch (e) {
    dispatch(setCurrenHead(''));
  }

}

export const currentBranch = async () => {

  const branch: branch =
    (await plugin.call('dgitApi', "currentbranch")) || {
      name: "",
    };
  return branch;

}

export const createBranch = async (name: string = "") => {
  dispatch(setLoading(true))
  if (name) {
    await plugin.call('dgitApi', 'branch', { ref: name, force: true, checkout: true });
  }
  dispatch(setLoading(false))
}

export const getCommitFromRef = async (ref: string) => {
  const commitOid = await plugin.call('dgitApi', "resolveref", {
    ref: ref,
  });
  return commitOid;
}

export const getAuthor = async (): Promise<author> => {
  const name = await plugin.call('config', 'getAppParameter', 'settings/github-user-name')
  const email = await plugin.call('config', 'getAppParameter', 'settings/github-email')
  return { name: name || '', email: email || '' }
}

export const loadAuthor = async () => {
  dispatch(setAuthor(await getAuthor()))
}

export const saveAuthor = async ({ name, email }: author) => {
  const stored = await getAuthor()
  if (stored.name !== name) await plugin.call('config', 'setAppParameter', 'settings/github-user-name', name)
  if (stored.email !== email) await plugin.call('config', 'setAppParameter', 'settings/github-email', email)
  await loadAuthor()
}

export const commit = async (message: string = "") => {

  try {
    const author = await getAuthor()
    if (!author.name || !author.email) {
      plugin.call('notification', 'toast', 'Please set your git username and email in the git settings')
      return
    }

    const sha = await plugin.call('dgitApi', 'commit', {
      author,
      message: message,
    });

    sendToGitLog({
      type: 'success',
      message: `Committed: ${sha}`
    })

  } catch (err) {
    plugin.call('notification', 'toast', `${err}`)
  }

}

export const addall = async (files: fileStatusResult[]) => {
  try {
    const filesToAdd = files
      .filter(f => !f.statusNames.includes('deleted'))
      .map(f => removeSlash(f.filename))
    const filesToRemove = files
      .filter(f => f.statusNames.includes('deleted'))
      .map(f => removeSlash(f.filename))
    try {
      add({ filepath: filesToAdd })
    } catch (e) { }
    sendToGitLog({
      type: 'success',
      message: `Added all files to git`
    })

    try {
      filesToRemove.map(f => rm({ filepath: f }))
    } catch (e) { }

  } catch (e) {
    plugin.call('notification', 'toast', `${e}`)
  }
}

export const add = async (filepath: addInputType) => {
  try {
    if (typeof filepath.filepath === "string") {
      filepath.filepath = removeSlash(filepath.filepath)
    }
    await plugin.call('dgitApi', 'add', filepath);
    sendToGitLog({
      type: 'success',
      message: `Added to git`
    })
  } catch (e) {
    plugin.call('notification', 'toast', `${e}`)
  }

}

const getLastCommit = async () => {
  try {
    let currentcommitoid = "";
    currentcommitoid = await getCommitFromRef("HEAD");
    return currentcommitoid;
  } catch (e) {
    return false;
  }
}

export const rm = async (args: rmInputType) => {
  await plugin.call('dgitApi', 'rm', {
    filepath: removeSlash(args.filepath),
  });
  sendToGitLog({
    type: 'success',
    message: `Removed from git`
  })
}

export const checkoutfile = async (filename: string) => {
  const oid = await getLastCommit();
  if (oid)
    try {
      const commitOid = await plugin.call('dgitApi', 'resolveref', {
        ref: oid,
      });
      const { blob } = await plugin.call('dgitApi', 'readblob', {
        oid: commitOid,
        filepath: removeSlash(filename),
      });
      const original = Buffer.from(blob).toString("utf8");
      //(original, filename);
      await plugin.call(
        "fileManager",
        "setFile",
        removeSlash(filename),
        original
      );
    } catch (e) {
      plugin.call('notification', 'toast', `No such file`)
    }
}

export const checkout = async (cmd: checkoutInputType) => {
  try {
    await plugin.call('dgitApi', 'checkout', cmd)
  } catch (e) {
    console.log(e)
    plugin.call('notification', 'toast', `${e}`)
  }
}

export const showAlert = async ({ title, message }: { title: string, message: string }) => {
  await plugin.call('notification', 'alert', {
    id: 'git-alert',
    title: title,
    message: message
  })
}

export const statusMatrix = async (filepaths: string[]) => {

  const matrix = await plugin.call('dgitApi', 'status', { ref: "HEAD", filepaths: filepaths || ['.']});

  const result = (matrix || []).map((x) => {
    return {
      filename: `/${x.shift()}`,
      status: x,
      statusNames: []
    };
  });

  return result;
}

export const resolveRef = async (ref: string) => {
  const oid = await plugin.call('dgitApi', "resolveref", {
    ref,
  });
  return oid;
}

export const diff = async (commitChange: commitChange) => {
  if (!commitChange.hashModified) {
    const newcontent = await plugin.call(
      "fileManager",
      "readFile",
      removeSlash(commitChange.path)
    );
    commitChange.modified = newcontent;
    commitChange.readonly = false;

  } else {

    try {
      const modifiedContentReadBlobResult: ReadBlobResult = await plugin.call('dgitApi', "readblob", {
        oid: commitChange.hashModified,
        filepath: removeSlash(commitChange.path),
      });

      const modifiedContent = Buffer.from(modifiedContentReadBlobResult.blob).toString("utf8");

      commitChange.modified = modifiedContent;
      commitChange.readonly = true;
    } catch (e) {
      commitChange.modified = "";
    }
  }

  try {
    const originalContentReadBlobResult: ReadBlobResult = await plugin.call('dgitApi', "readblob", {
      oid: commitChange.hashOriginal,
      filepath: removeSlash(commitChange.path),
    });

    const originalContent = Buffer.from(originalContentReadBlobResult.blob).toString("utf8");

    commitChange.original = originalContent;
  } catch (e) {
    commitChange.original = "";
  }

}

export const getCommitChanges = async (oid1: string, oid2: string) => {
  try {
    const result: commitChange[] = await plugin.call('dgitApi', 'getCommitChanges', oid1, oid2)
    dispatch(setCommitChanges(result))
    return result
  } catch (e) {
    console.log(e)
    return false
  }
}

export const getBranchCommits = async (branch: branch) => {
  dispatch(setLoading(true))
  try {
    const commits: ReadCommitResult[] = await plugin.call('dgitApi', 'log', {
      ref: branch.name,
    })
    dispatch(setLocalBranchCommits({ branch, commits }))
  } catch (e) {
    console.trace(e)
  }
  dispatch(setLoading(false))
}

export const sendToGitLog = async (message: gitLog) => {
  dispatch(setLog(message))
}

export const clearGitLog = async () => {
  dispatch(clearLog())
}

export const setStorage = async (storage: storage) => {
  dispatch(setStoragePayload(storage))
}
