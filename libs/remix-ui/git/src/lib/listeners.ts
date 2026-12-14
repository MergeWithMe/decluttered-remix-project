import React from 'react'
import { setCanUseApp, setLog, setTimestamp, setVersion } from '../state/gitpayload'
import { Actions } from '../state/actions'
import { storage } from '../types'
import { Plugin } from '@remixproject/engine'
import { getBranches, getFileStatusMatrix, init, loadAuthor, setPlugin, setStorage } from './gitactions'
import { CustomRemixApi } from '@remix-api'
import { statusChanged } from './pluginActions'
import { appPlatformTypes } from '@remix-ui/app'

let plugin: Plugin<any, CustomRemixApi>, gitDispatch: React.Dispatch<Actions>, loadFileQueue: AsyncDebouncedQueue

type AsyncCallback = () => Promise<void>;

class AsyncDebouncedQueue {
  private queues: Map<AsyncCallback, { timer: any, lastCall: number }>;

  constructor(private delay: number = 300) {
    this.queues = new Map();
  }

  enqueue(callback: AsyncCallback, customDelay?: number): void {
    if (this.queues.has(callback)) {
      clearTimeout(this.queues.get(callback)?.timer);
    }

    const timer = setTimeout(async () => {
      await callback();
      this.queues.delete(callback);
    }, customDelay || this.delay);

    this.queues.set(callback, { timer, lastCall: Date.now() });
  }
}

export const setCallBacks = (viewPlugin: Plugin, gitDispatcher: React.Dispatch<Actions>, setActivePanel: React.Dispatch<React.SetStateAction<string>>, platform: appPlatformTypes) => {
  plugin = viewPlugin
  gitDispatch = gitDispatcher
  loadFileQueue = new AsyncDebouncedQueue()

  setPlugin(viewPlugin, gitDispatcher)
  loadAuthor()

  plugin.on("fileManager", "fileSaved", async (file: string) => {
    loadFileQueue.enqueue(async () => {
      loadFiles()
    })
  });

  plugin.on("fileManager", "fileAdded", async (e) => {
    loadFileQueue.enqueue(async () => {
      loadFiles()
    })
  });

  plugin.on("fileManager", "fileRemoved", async (e) => {
    loadFileQueue.enqueue(async () => {
      loadFiles()
    })
  });

  plugin.on("fileManager", "fileRenamed", async (oldfile, newfile) => {
    loadFileQueue.enqueue(async () => {
      loadFiles()
    })
  });

  plugin.on('fs', 'workingDirChanged', async (path: string) => {
    gitDispatch(setCanUseApp(path ? true : false))
    const version = await plugin.call('dgitApi', 'version')

    gitDispatch(setVersion(version))
    loadFileQueue.enqueue(async () => {
      loadFiles()
    })
    loadFileQueue.enqueue(async () => {
      gitDispatch(setTimestamp(Date.now()))
    })
    loadFileQueue.enqueue(async () => {
      getBranches()
    })
  })

  plugin.on("filePanel", "setWorkspace", async (x: any) => {

    if (platform == appPlatformTypes.desktop) {
      const workingDir = await plugin.call('fs', 'getWorkingDir')
      gitDispatch(setCanUseApp(workingDir? true : false))
      const version = await plugin.call('dgitApi', 'version')

      gitDispatch(setVersion(version))
    } else {
      gitDispatch(setCanUseApp(x && !x.isLocalhost && x.name))
    }

    loadFileQueue.enqueue(async () => {
      loadFiles()
    })
    loadFileQueue.enqueue(async () => {
      gitDispatch(setTimestamp(Date.now()))
    })
    loadFileQueue.enqueue(async () => {
      getBranches()
    })
  });

  plugin.on('dgitApi', 'checkout', async () => {
    loadFileQueue.enqueue(async () => {
      gitDispatch(setTimestamp(Date.now()))
    })
    loadFileQueue.enqueue(async () => {
      getBranches()
    })
    gitDispatch(setLog({
      message: "Checkout",
      type: "success"
    }))
  })
  plugin.on('dgitApi', 'init', async () => {
    loadFileQueue.enqueue(async () => {
      loadFiles()
    }, 10)
  })
  plugin.on('dgitApi', 'add', async () => {
    loadFileQueue.enqueue(async () => {
      loadFiles()
    }, 10)
  })
  plugin.on('dgitApi', 'rm', async () => {
    loadFileQueue.enqueue(async () => {
      loadFiles()
    }, 10)
  })
  plugin.on('dgitApi', 'commit', async () => {

    loadFileQueue.enqueue(async () => {
      loadFiles()
    }, 10)
    loadFileQueue.enqueue(async () => {
      gitDispatch(setTimestamp(Date.now()))
    }, 10)
    loadFileQueue.enqueue(async () => {
      await getBranches()
    }, 20)
    gitDispatch(setLog({
      message: 'Committed changes...',
      type: 'success'
    }))
  })
  plugin.on('dgitApi', 'branch', async () => {
    loadFileQueue.enqueue(async () => {
      gitDispatch(setTimestamp(Date.now()))
    })
    loadFileQueue.enqueue(async () => {
      getBranches()
    })
    gitDispatch(setLog({
      message: "Created Branch",
      type: "success"
    }))
  })
  plugin.on('settings', 'configChanged', async () => {
    await loadAuthor()
  })

  plugin.on('dgit' as any, 'openPanel', async (panel: string) => {
    setActivePanel(panel)
  })

  plugin.on('dgit' as any, 'init', async () => {
    init()
  })
}

export const loadFiles = async (filepaths: string[] = null) => {
  try {
    await calculateLocalStorage()
    const branch = await plugin.call('dgitApi', "currentbranch")
    if (branch) {
      await getFileStatusMatrix(filepaths);
    } else {
      await plugin.call('fileDecorator', 'clearFileDecorators')
      statusChanged(0)
    }
  } catch (e) {
    console.error(e);
  }
}

const calculateLocalStorage = async () => {
  function bytesToMB(bytes) {
    return parseFloat((bytes / (1024 * 1024)).toFixed(2));
  }

  function calculatePercentage(used, quota) {
    return parseFloat(((used / quota) * 100).toFixed(2));
  }

  let storage: storage = {
    used: 0,
    total: 0,
    available: 0,
    percentUsed: 0,
    enabled: false
  }

  if ('storage' in navigator && 'estimate' in navigator.storage) {
    navigator.storage.estimate().then(estimate => {
      const usedMB = bytesToMB(estimate.usage);
      const quotaMB = bytesToMB(estimate.quota);
      const availableMB = bytesToMB(estimate.quota - estimate.usage);
      const percentageUsed = calculatePercentage(estimate.usage, estimate.quota);
      storage = {
        used: usedMB,
        total: quotaMB,
        available: availableMB,
        percentUsed: percentageUsed,
        enabled: true
      }
      setStorage(storage);

    });
  } else {
    console.log('Storage API not supported in this browser.');
    setStorage(storage);
  }

}

