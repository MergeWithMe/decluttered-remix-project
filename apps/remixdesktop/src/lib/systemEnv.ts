/**
 * The environment for other programs. The launcher of an AppImage (AppRun) points the search paths to its own libraries
 * and exports ARGV0, with which zsh starts every command under the name of the AppImage.
 */
export const systemEnv = (env: NodeJS.ProcessEnv = process.env): NodeJS.ProcessEnv => {
  const { APPDIR, APPIMAGE, ARGV0, OWD, ...result } = env
  if (!APPDIR) return { ...env }
  for (const name of ['PATH', 'LD_LIBRARY_PATH', 'XDG_DATA_DIRS', 'GSETTINGS_SCHEMA_DIR']) {
    const directories = (result[name] || '').split(':').filter((directory) => directory !== APPDIR && !directory.startsWith(APPDIR + '/'))
    if (directories.join('')) result[name] = directories.join(':')
    else delete result[name]
  }
  return result
}
