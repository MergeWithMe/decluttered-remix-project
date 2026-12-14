import type { monacoTypes } from '@remix-ui/editor'

interface Palette {
  foreground: string
  comment: string
  docTag: string
  /** bold */
  keyword: string
  /** visibility, mutability and data location */
  modifier: string
  type: string
  function: string
  string: string
  /** numbers, constants and global variables */
  constant: string
  error: string
  selection: string
}

/**
 * Well-known color themes. The background is the one of the IDE, some colors are a bit lighter or darker than the
 * original, so that every text has a contrast of at least 4.5 to it.
 */
const PALETTES: Record<string, { dark: Palette, light: Palette }> = {
  'Dracula': {
    dark: {
      foreground: '#f8f8f2', comment: '#8391cf', docTag: '#8be9fd', keyword: '#ff79c6', modifier: '#ffb86c', type: '#8be9fd',
      function: '#50fa7b', string: '#f1fa8c', constant: '#bd93f9', error: '#ff5555', selection: '#4b4f72'
    },
    light: {
      foreground: '#1f1f1f', comment: '#6c664b', docTag: '#036a96', keyword: '#c4125a', modifier: '#a34d14', type: '#036a96',
      function: '#14710a', string: '#7d670f', constant: '#644ac9', error: '#c4263d', selection: '#cfcfe8'
    }
  },
  'Monokai': {
    dark: {
      foreground: '#f8f8f2', comment: '#a39e88', docTag: '#66d9ef', keyword: '#ff4088', modifier: '#fd971f', type: '#66d9ef',
      function: '#a6e22e', string: '#e6db74', constant: '#ae81ff', error: '#ff5c5c', selection: '#55574a'
    },
    light: {
      foreground: '#29242a', comment: '#6b6670', docTag: '#11738c', keyword: '#d11b55', modifier: '#b84a1f', type: '#11738c',
      function: '#17794e', string: '#96590a', constant: '#7058be', error: '#c4263d', selection: '#d8d2dc'
    }
  },
  'SynthWave \'84': {
    dark: {
      foreground: '#ffffff', comment: '#939ad0', docTag: '#72f1b8', keyword: '#fede5d', modifier: '#72f1b8', type: '#ff7edb',
      function: '#36f9f6', string: '#ff8b39', constant: '#f97e72', error: '#ff6470', selection: '#5a3f78'
    },
    light: {
      foreground: '#241b2f', comment: '#626a9b', docTag: '#0f7a55', keyword: '#a3007a', modifier: '#0f7a55', type: '#5b3fd6',
      function: '#00737a', string: '#b84500', constant: '#c4263d', error: '#c4263d', selection: '#e3cdf0'
    }
  }
}

export const CODE_COLORS = Object.keys(PALETTES)

export const DEFAULT_CODE_COLORS = 'Dracula'

/** The themes do not inherit from the ones of Monaco, every kind of token needs a rule or gets the color of the text. */
export const getCodeTheme = (name: string, quality: 'dark' | 'light'): Pick<monacoTypes.editor.IStandaloneThemeData, 'rules' | 'colors'> => {
  const palette = (PALETTES[name] || PALETTES[DEFAULT_CODE_COLORS])[quality]
  const bold = 'bold'

  return {
    rules: [
      { token: '', foreground: palette.foreground },
      { token: 'invalid', foreground: palette.error },

      { token: 'comment', foreground: palette.comment },
      { token: 'comment.doc.tag', foreground: palette.docTag, fontStyle: bold },

      { token: 'keyword', foreground: palette.keyword, fontStyle: bold },
      { token: 'keyword.modifier', foreground: palette.modifier, fontStyle: '' },
      { token: 'operator', foreground: palette.keyword },
      { token: 'type', foreground: palette.type },
      { token: 'function', foreground: palette.function },
      { token: 'function.builtin', foreground: palette.function, fontStyle: bold },
      { token: 'constant', foreground: palette.constant },
      { token: 'number', foreground: palette.constant },
      { token: 'variable.language', foreground: palette.constant },

      { token: 'string', foreground: palette.string },
      { token: 'string.escape', foreground: palette.keyword },
      { token: 'string.invalid', foreground: palette.error },
      { token: 'regexp', foreground: palette.error },

      // JSON, TOML and YAML
      { token: 'string.key.json', foreground: palette.type },
      { token: 'keyword.json', foreground: palette.constant, fontStyle: '' },
      { token: 'variable.name', foreground: palette.type },

      // HTML, CSS and Markdown
      { token: 'tag', foreground: palette.keyword },
      { token: 'metatag', foreground: palette.keyword },
      { token: 'attribute.name', foreground: palette.function },
      { token: 'attribute.value', foreground: palette.string },
      { token: 'attribute.value.number', foreground: palette.constant },
      { token: 'variable.md', foreground: palette.function },
      { token: 'string.link', foreground: palette.type },
      { token: 'strong', fontStyle: bold },
      { token: 'emphasis', fontStyle: 'italic' }
    ],
    colors: {
      'editor.foreground': palette.foreground,
      'editor.selectionBackground': palette.selection,
      'editor.inactiveSelectionBackground': palette.selection + '99',
      'editor.selectionHighlightBackground': palette.selection + '80',
      'editorCursor.foreground': palette.keyword,
      'editorLineNumber.foreground': palette.comment,
      'editorLineNumber.activeForeground': palette.keyword,
      'editorBracketHighlight.foreground1': palette.constant,
      'editorBracketHighlight.foreground2': palette.modifier,
      'editorBracketHighlight.foreground3': palette.type,
      'editorBracketHighlight.foreground4': palette.function,
      'editorBracketHighlight.foreground5': palette.keyword,
      'editorBracketHighlight.foreground6': palette.string,
      'editorBracketHighlight.unexpectedBracket.foreground': palette.error
    }
  }
}
