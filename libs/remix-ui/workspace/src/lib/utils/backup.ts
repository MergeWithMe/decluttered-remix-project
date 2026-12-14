import JSZip from 'jszip'

// Files are handled as raw bytes: decoding them would damage binary files such as git objects.
const addFolder = async (zip: JSZip, root: string, folder: string) => {
  const fs = (window as any).remixFileSystem

  for (const item of await fs.readdir(`${root}/${folder}`)) {
    const path = folder ? `${folder}/${item}` : item

    if ((await fs.stat(`${root}/${path}`)).isDirectory()) await addFolder(zip, root, path)
    else zip.file(path, await fs.readFile(`${root}/${path}`))
  }
}

export const createZip = async (root: string, extraFiles: Record<string, string> = {}): Promise<Blob> => {
  const zip = new JSZip()

  for (const [path, content] of Object.entries(extraFiles)) zip.file(path, content)
  await addFolder(zip, root, '')
  return zip.generateAsync({ type: 'blob' })
}

const createFolder = async (path: string) => {
  const fs = (window as any).remixFileSystem
  let current = ''

  for (const segment of path.split('/')) {
    current += '/' + segment
    if (!await fs.exists(current)) await fs.mkdir(current)
  }
}

/**
 * Restores the workspaces of a backup zip. A workspace whose name is already in use is restored as "name - N".
 * @returns names of the restored workspaces
 */
export const restoreWorkspaces = async (backup: Blob, workspacesPath: string): Promise<string[]> => {
  const fs = (window as any).remixFileSystem
  const files = Object.values((await JSZip.loadAsync(backup)).files)
    .filter(entry => !entry.dir)
    .map(entry => ({ entry, segments: entry.name.split('/').filter(segment => segment) }))
    .filter(({ segments }) => segments[0] === workspacesPath && segments.length > 2)
  const names = new Set(files.map(({ segments }) => segments[1]))
  const targetNames: Record<string, string> = {}

  for (const name of names) {
    let target = name

    for (let index = 1; await fs.exists(`${workspacesPath}/${target}`) || (target !== name && names.has(target)); index++) {
      target = `${name} - ${index}`
    }
    targetNames[name] = target
  }

  for (const { entry, segments } of files) {
    const path = [workspacesPath, targetNames[segments[1]], ...segments.slice(2)]

    await createFolder(path.slice(0, -1).join('/'))
    await fs.writeFile(path.join('/'), await entry.async('uint8array'))
  }
  return Object.values(targetNames)
}
