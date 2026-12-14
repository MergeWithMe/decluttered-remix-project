export const solidityLanguageConfig = {
  comments: {
    lineComment: '//',
    blockComment: ['/*', '*/']
  },
  brackets: [
    ['{', '}'],
    ['[', ']'],
    ['(', ')']
  ],
  autoClosingPairs: [
    { open: '"', close: '"', notIn: ['string', 'comment']},
    { open: "'", close: "'", notIn: ['string', 'comment']},
    { open: '{', close: '}', notIn: ['string', 'comment']},
    { open: '[', close: ']', notIn: ['string', 'comment']},
    { open: '(', close: ')', notIn: ['string', 'comment']}
  ]
}

/** The colors of the tokens are in ../code-colors.ts */
export const solidityTokensProvider = {
  defaultToken: '',
  tokenPostfix: '.sol',

  brackets: [
    { token: 'delimiter.curly', open: '{', close: '}' },
    { token: 'delimiter.parenthesis', open: '(', close: ')' },
    { token: 'delimiter.square', open: '[', close: ']' }
  ],

  keywords: [
    'pragma', 'solidity', 'import', 'as', 'using', 'abstract', 'contract', 'interface', 'library', 'is',
    'function', 'modifier', 'constructor', 'fallback', 'receive', 'event', 'error', 'struct', 'enum', 'mapping', 'type',
    'returns', 'return', 'if', 'else', 'for', 'while', 'do', 'break', 'continue', 'try', 'catch', 'throw', 'emit', 'new', 'delete',
    'unchecked', 'assembly', 'let', 'switch', 'case', 'default', 'leave', 'var'
  ],

  // visibility, mutability and data location
  modifiers: [
    'public', 'private', 'external', 'internal', 'view', 'pure', 'payable', 'nonpayable', 'virtual', 'override', 'constant',
    'immutable', 'transient', 'indexed', 'anonymous', 'memory', 'storage', 'calldata'
  ],

  builtinFunctions: [
    'require', 'assert', 'revert', 'keccak256', 'sha256', 'ripemd160', 'ecrecover', 'addmod', 'mulmod', 'blockhash', 'blobhash',
    'gasleft', 'selfdestruct', 'suicide'
  ],

  builtinVariables: ['msg', 'block', 'tx', 'abi', 'this', 'super', 'now'],

  constants: ['true', 'false'],

  units: ['wei', 'gwei', 'szabo', 'finney', 'ether', 'seconds', 'minutes', 'hours', 'days', 'weeks', 'years'],

  symbols: /[=><!~?:&|+\-*/^%]+/,
  name: /[a-zA-Z_$][\w$]*/,
  escapes: /\\(?:[abfnrtv\\"'\n]|x[0-9A-Fa-f]{2}|u[0-9A-Fa-f]{4})/,

  tokenizer: {
    root: [
      { include: '@whitespace' },

      // names that are being declared
      [/(function|modifier)(\s+)(@name)/, ['keyword', '', 'function']],
      [/(contract|interface|library|struct|enum|event|error|type)(\s+)(@name)/, ['keyword', '', 'type.identifier']],

      [/(?:u?int\d*|bytes\d*|byte|u?fixed(?:\d+x\d+)?|address|bool|string)(?![\w$])/, 'type'],

      // only keywords in these places, "from" is a common name of parameters
      [/(?:from|unicode|hex)(?=\s*["'])/, 'keyword'],
      [/global(?=\s*;)/, 'keyword'],

      // where the body of a function goes in a modifier
      [/_(?=\s*;)/, 'keyword'],

      [/@name/, {
        cases: {
          '@keywords': 'keyword',
          '@modifiers': 'keyword.modifier',
          '@builtinFunctions': 'function.builtin',
          '@builtinVariables': 'variable.language',
          '@constants': 'constant',
          '@units': 'number',
          '~[A-Z][A-Z\\d]*_[A-Z\\d_]*': 'constant',
          '~[A-Z].*': 'type.identifier',
          '@default': { token: '@rematch', next: '@identifier' }
        }
      }],

      [/[{}()[\]]/, '@brackets'],
      [/@symbols/, 'operator'],

      [/0[xX][\da-fA-F_]+/, 'number.hex'],
      // also the versions of a pragma
      [/\d[\d_]*(?:\.[\d_]+)*(?:[eE]-?\d+)?/, 'number'],
      [/\.\d[\d_]*(?:[eE]-?\d+)?/, 'number'],

      [/[;,.]/, 'delimiter'],

      [/"(?:[^"\\]|\\.)*$/, 'string.invalid'], // not terminated
      [/'(?:[^'\\]|\\.)*$/, 'string.invalid'],
      [/"/, 'string', '@doubleQuoted'],
      [/'/, 'string', '@singleQuoted']
    ],

    // a name followed by an argument list, with or without call options, is a function
    identifier: [
      [/@name(?=\s*(?:\{[^{}]*\}\s*)?\()/, 'function', '@pop'],
      [/@name/, 'identifier', '@pop']
    ],

    whitespace: [
      [/[ \t\r\n]+/, ''],
      [/\/\*\*(?!\/)/, 'comment.doc', '@docComment'],
      [/\/\*/, 'comment', '@comment'],
      [/\/\/\//, 'comment.doc', '@docLine'],
      [/\/\/.*$/, 'comment']
    ],

    comment: [
      [/[^/*]+/, 'comment'],
      [/\*\//, 'comment', '@pop'],
      [/[/*]/, 'comment']
    ],

    docComment: [
      [/@[a-z][\w:-]*/, 'comment.doc.tag'],
      [/[^/*@]+/, 'comment.doc'],
      [/\*\//, 'comment.doc', '@pop'],
      [/[/*@]/, 'comment.doc']
    ],

    docLine: [
      [/@[a-z][\w:-]*$/, 'comment.doc.tag', '@pop'],
      [/@[a-z][\w:-]*/, 'comment.doc.tag'],
      [/[^@]+$/, 'comment.doc', '@pop'],
      [/[^@]+/, 'comment.doc'],
      [/@$/, 'comment.doc', '@pop'],
      [/@/, 'comment.doc']
    ],

    doubleQuoted: [
      [/[^\\"]+/, 'string'],
      [/@escapes/, 'string.escape'],
      [/\\./, 'string.escape.invalid'],
      [/"/, 'string', '@pop']
    ],

    singleQuoted: [
      [/[^\\']+/, 'string'],
      [/@escapes/, 'string.escape'],
      [/\\./, 'string.escape.invalid'],
      [/'/, 'string', '@pop']
    ]
  }
}
