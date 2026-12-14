/** A declaration file or package.json, at the virtual path Monaco resolves it from */
type Library = { filePath: string; content: string }

/**
 * Load the type definitions of a package that is available to scripts.
 * @param types name of the bundle in assets/types, see apps/remix-ide/webpack/bundled-packages.js
 */
export async function startTypeLoadingProcess(types: string): Promise<{ libs: Library[] } | undefined> {
  const response = await fetch(new URL(`assets/types/${types}.json`, document.baseURI).href)
  if (!response.ok) return
  const files: Record<string, string> = await response.json()
  return { libs: Object.entries(files).map(([path, content]) => ({ filePath: `file:///node_modules/${path}`, content })) }
}
