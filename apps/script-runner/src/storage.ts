/**
 * Reading these throws in a sandboxed page, and mocha reads every property of the window while it loads.
 * Scripts get an empty storage instead, which lives as long as the script.
 */
const createStorage = () => {
  const items = new Map<string, string>()
  return {
    get length () { return items.size },
    key: (index: number) => [...items.keys()][index] ?? null,
    getItem: (key: string) => items.get(String(key)) ?? null,
    setItem: (key: string, value: string) => { items.set(String(key), String(value)) },
    removeItem: (key: string) => { items.delete(String(key)) },
    clear: () => items.clear()
  }
}

for (const name of ['localStorage', 'sessionStorage']) Object.defineProperty(window, name, { value: createStorage() })
Object.defineProperty(window, 'caches', { value: undefined })

export {}
