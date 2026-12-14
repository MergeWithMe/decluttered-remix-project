// Shared by the Renderer and the compiler's issue list: open the file of an error at its line.
export const gotoError = async (plugin: any, errFile: string, errLine: number, errCol: number) => {
  try {
    const currentFile = await plugin.call('fileManager', 'file')
    errFile = await plugin.call('contentImport', 'resolvePath', currentFile, errFile)
  } catch (_) {
    // best-effort: no file is open, keep the path as given
  }

  const current = await plugin.call('config', 'getAppParameter', 'currentFile')
  if (errFile !== current) {
    try {
      if (!(await plugin.call('fileManager', 'exists', errFile))) return
      await plugin.call('fileManager', 'open', errFile)
    } catch (e) {
      console.error(`Could not open ${errFile}`, e)
      return
    }
  }
  await plugin.call('editor', 'gotoLine', errLine, errCol)
}
