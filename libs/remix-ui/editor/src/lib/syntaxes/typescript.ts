import type { Monaco } from '@monaco-editor/react'

/** Gives called functions their own token, the grammars of Monaco treat them like variables. */
export const highlightFunctions = async (monaco: Monaco) => {
  // JavaScript uses the same tokenizer
  const typescript = monaco.languages.getLanguages().find(({ id }) => id === 'typescript') as any
  const { language } = await typescript.loader()
  language.tokenizer.common.unshift([
    /#?[a-z_$][\w$]*(?=\s*(?:<[^<>()]*>\s*)?\()/,
    { cases: { '@keywords': 'keyword', '@default': 'function' } }
  ])
}
