import React, { useState, useRef, useEffect, useReducer } from 'react' // eslint-disable-line
import { FormattedMessage, useIntl } from 'react-intl'
import { isArray } from 'lodash'
import Editor, { DiffEditor, loader, Monaco } from '@monaco-editor/react'
//@ts-ignore
import { QueryParams, Registry } from '@remix-project/remix-lib'
import { scaleTextSize } from '@remix-ui/helper'
import { EDITOR_FONT_SIZE, reducerActions, reducerListener, initialState } from './actions/editor'
import { getCodeTheme } from './code-colors'
import { solidityTokensProvider, solidityLanguageConfig } from './syntaxes/solidity'
import { tomlLanguageConfig, tomlTokenProvider } from './syntaxes/toml'
import { highlightFunctions } from './syntaxes/typescript'
import { monacoTypes } from '@remix-ui/editor'
import { loadTypes } from './web-types'
import { retrieveNodesAtPosition } from './helpers/retrieveNodesAtPosition'
import { RemixHoverProvider } from './providers/hoverProvider'
import { RemixReferenceProvider } from './providers/referenceProvider'
import { RemixCompletionProvider } from './providers/completionProvider'
import { RemixHighLightProvider } from './providers/highlightProvider'
import { RemixDefinitionProvider } from './providers/definitionProvider'
import { RemixCodeActionProvider } from './providers/codeActionProvider'
import './remix-ui-editor.css'
import { RemixTSCompletionProvider } from './providers/tsCompletionProvider'

enum MarkerSeverity {
  Hint = 1,
  Info = 2,
  Warning = 4,
  Error = 8,
}

type sourceAnnotation = {
  row: number
  column: number
  text: string
  type: 'error' | 'warning' | 'info'
  hide: boolean
  from: string // plugin name
}

type sourceMarker = {
  position: {
    start: {
      line: number
      column: number
    }
    end: {
      line: number
      column: number
    }
  }
  from: string // plugin name
  hide: boolean
}

export type lineText = {
  position: {
    start: {
      line: number
      column: number
    }
    end: {
      line: number
      column: number
    }
  }
  from?: string // plugin name
  content: string
  className: string
  afterContentClassName: string
  hide: boolean
  hoverMessage: monacoTypes.IMarkdownString | monacoTypes.IMarkdownString[]
}

type errorMarker = {
  message: string
  severity: monacoTypes.MarkerSeverity | 'warning' | 'info' | 'error' | 'hint'
  position: {
    start: {
      line: number
      column: number
    }
    end: {
      line: number
      column: number
    }
  }
  file: string
}

loader.config({ paths: { vs: 'assets/js/monaco-editor/min/vs' } })

const queryParams = new QueryParams()
// @ts-ignore
const queryLocale = queryParams.get().lang
const locales = {
  zh: 'zh-cn',
  en: '',
  fr: 'fr',
  it: 'it',
  es: 'es'
}
loader.config({ "vs/nls": { availableLanguages: { "*": locales[queryLocale] || '' } } })

export type DecorationsReturn = {
  currentDecorations: Array<string>
  registeredDecorations?: Array<any>
}

export type PluginType = {
  on: (plugin: string, event: string, listener: any) => void
  off: (plugin: string, event: string) => void
  call: (plugin: string, method: string, arg1?: any, arg2?: any, arg3?: any, arg4?: any) => any
}

export type DiffSession = {
  id: string
  originalPath: string
  modifiedPath: string
  originalContent: string
  modifiedContent: string
  filePath: string
  createdAt: number
}

export type EditorAPIType = {
  findMatches: (uri: string, value: string) => any
  getFontSize: () => number
  getValue: (uri: string) => string
  getCursorPosition: (offset?: boolean) => number | monacoTypes.IPosition
  getHoverPosition: (position: monacoTypes.IPosition) => number
  addDecoration: (marker: sourceMarker, filePath: string, typeOfDecoration: string) => DecorationsReturn
  clearDecorationsByPlugin: (filePath: string, plugin: string, typeOfDecoration: string, registeredDecorations: any, currentDecorations: any) => DecorationsReturn
  keepDecorationsFor: (filePath: string, plugin: string, typeOfDecoration: string, registeredDecorations: any, currentDecorations: any) => DecorationsReturn
  addErrorMarker: (errors: errorMarker[], from: string) => void
  clearErrorMarkers: (sources: string[] | { [fileName: string]: any }, from: string) => void
  getPositionAt: (offset: number) => monacoTypes.IPosition
  clearAllBreakpoints: () => void
  acceptDiff: () => Promise<boolean>
  discardDiff: () => Promise<boolean>
  getDiffSessions: () => Promise<DiffSession[]>
}

/* eslint-disable-next-line */
export interface EditorUIProps {
  activated: boolean
  themeType: string
  currentFile: string
  currentDiffFile: string
  isDiff: boolean
  events: {
    onBreakPointAdded: (file: string, line: number) => void
    onBreakPointCleared: (file: string, line: number) => void
    onDidChangeContent: (file: string) => void
    onEditorMounted: () => void
  }
  plugin: PluginType
  editorAPI: EditorAPIType
  setMonaco: (monaco: Monaco) => void
}

export const EditorUI = (props: EditorUIProps) => {
  const intl = useIntl()
  const currentBreakpointsRef = useRef<Record<string, Record<number, any>>>({})
  const fontSize = scaleTextSize(EDITOR_FONT_SIZE)
  const [, setCurrentBreakpoints] = useState({})
  const [diffSessions, setDiffSessions] = useState<DiffSession[]>([])
  const [codeColors, setCodeColors] = useState<string>(() => Registry.getInstance().get('config').api.get('settings/code-colors'))
  const defaultEditorValue = `
  \t\t\t\t\t\t\t ____    _____   __  __   ___  __  __   ___   ____    _____
  \t\t\t\t\t\t\t|  _ \\  | ____| |  \\/  | |_ _| \\ \\/ /  |_ _| |  _ \\  | ____|
  \t\t\t\t\t\t\t| |_) | |  _|   | |\\/| |  | |   \\  /    | |  | | | | |  _|
  \t\t\t\t\t\t\t|  _ <  | |___  | |  | |  | |   /  \\    | |  | |_| | | |___
  \t\t\t\t\t\t\t|_| \\_\\ |_____| |_|  |_| |___| /_/\\_\\  |___| |____/  |_____|\n\n
  \t\t\t\t\t\t\t${intl.formatMessage({ id: 'editor.keyboardShortcuts' })}:\n
  \t\t\t\t\t\t\t\tCTRL + S: ${intl.formatMessage({ id: 'editor.keyboardShortcuts.text1' })}\n
  \t\t\t\t\t\t\t\tCTRL + Shift + F : ${intl.formatMessage({ id: 'editor.keyboardShortcuts.text2' })}\n
  \t\t\t\t\t\t\t\tCTRL + SHIFT + S: ${intl.formatMessage({ id: 'editor.keyboardShortcuts.text4' })}\n
  \t\t\t\t\t\t\t${intl.formatMessage({ id: 'editor.editorKeyboardShortcuts' })}:\n
  \t\t\t\t\t\t\t\tCTRL + Alt + F : ${intl.formatMessage({ id: 'editor.editorKeyboardShortcuts.text1' })}\n
  `
  const editorRef = useRef(null)
  const monacoRef = useRef<Monaco>(null)
  const diffEditorRef = useRef<any>(null)

  const currentFileRef = useRef('')
  const currentUrlRef = useRef('')

  const [editorModelsState, dispatch] = useReducer(reducerActions, initialState)

  const formatColor = (name) => {
    let color = window.getComputedStyle(document.documentElement).getPropertyValue(name).trim()
    if (color.length === 4 && color.startsWith('#')) {
      color = color.concat(color.substr(1))
    }
    return color
  }

  const defineAndSetTheme = (monaco) => {
    const quality = props.themeType === 'dark' ? 'dark' : 'light'
    const codeTheme = getCodeTheme(codeColors, quality)

    // see https://microsoft.github.io/monaco-editor/playground.html#customizing-the-appearence-exposed-colors
    const lightColor = formatColor('--bs-light')
    const backgroundColor = formatColor('--bs-body-bg')
    const textColor = formatColor('--bs-body-color')

    monaco.editor.defineTheme(`remix-${quality}`, {
      base: quality === 'dark' ? 'vs-dark' : 'vs',
      inherit: false,
      rules: codeTheme.rules,
      colors: {
        // see https://code.visualstudio.com/api/references/theme-color for more settings
        ...codeTheme.colors,
        'editor.background': backgroundColor,
        'editorSuggestWidget.background': lightColor,
        'editorSuggestWidget.selectedBackground': backgroundColor,
        'editorSuggestWidget.selectedForeground': textColor,
        'editorSuggestWidget.highlightForeground': formatColor('--bs-primary'),
        'editorSuggestWidget.focusHighlightForeground': formatColor('--bs-info'),
        'editor.lineHighlightBorder': backgroundColor,
        'editor.lineHighlightBackground': backgroundColor,
        'editorGutter.background': backgroundColor,
        'minimap.background': lightColor,
        'menu.foreground': textColor,
        'menu.background': backgroundColor,
        'menu.selectionBackground': backgroundColor,
        'menu.selectionForeground': textColor,
        'menu.selectionBorder': backgroundColor,
        'scrollbar.shadow': '#00000000', // disable the drop-shadow shown when the editor content is scrolled
      },
    })
    monaco.editor.setTheme(`remix-${quality}`)
  }

  useEffect(() => {
    props.plugin.on('settings', 'codeColorsChanged', setCodeColors)
  }, [])

  // the theme type changes as soon as the CSS of the theme is loaded
  useEffect(() => {
    if (monacoRef.current) defineAndSetTheme(monacoRef.current)
  }, [props.themeType, codeColors])

  useEffect(() => {
    if (!(editorRef.current || diffEditorRef.current ) || !props.currentFile) return

    currentFileRef.current = props.currentFile
    props.plugin.call('fileManager', 'getUrlFromPath', currentFileRef.current).then((url) => (currentUrlRef.current = url.file))

    const file = editorModelsState[props.currentFile]
    if (!file?.model) return

    if (props.isDiff && diffEditorRef && diffEditorRef.current) {
      const original = editorModelsState[props.currentDiffFile].model
      const shown = diffEditorRef.current.getModel()
      if (shown?.original !== original || shown?.modified !== file.model) {
        // Clear the previous diff first: switching straight to new texts can apply its stale results to them (Monaco 0.44: "Illegal value for lineNumber")
        if (shown) diffEditorRef.current.setModel(null)
        diffEditorRef.current.setModel({ original, modified: file.model })
      }
    }

    props.isDiff && diffEditorRef.current.getModifiedEditor().updateOptions({ readOnly: editorModelsState[props.currentFile].readOnly })

    editorRef.current.setModel(file.model)
    editorRef.current.updateOptions({
      readOnly: editorModelsState[props.currentFile].readOnly,
    })
    if (file.language === 'sol') {
      monacoRef.current.editor.setModelLanguage(file.model, 'remix-solidity')
    } else if (file.language === 'toml') {
      monacoRef.current.editor.setModelLanguage(file.model, 'remix-toml')
    } else if (file.language === 'md') {
      monacoRef.current.editor.setModelLanguage(file.model, 'markdown')
    }
  }, [props.currentFile, props.isDiff, editorModelsState[props.currentFile]?.readOnly])

  // Load and sync diff sessions
  useEffect(() => {
    if (props.isDiff) {
      const loadDiffSessions = async () => {
        try {
          const sessions = await props.editorAPI.getDiffSessions()
          setDiffSessions(sessions)
        } catch (error) {
          console.error('Failed to load diff sessions:', error)
        }
      }
      loadDiffSessions()
    }
  }, [props.isDiff])

  const convertToMonacoDecoration = (decoration: lineText | sourceAnnotation | sourceMarker, typeOfDecoration: string) => {
    if (typeOfDecoration === 'sourceAnnotationsPerFile') {
      decoration = decoration as sourceAnnotation
      return {
        type: typeOfDecoration,
        range: new monacoRef.current.Range(decoration.row + 1, 1, decoration.row + 1, 1),
        options: {
          isWholeLine: false,
          glyphMarginHoverMessage: {
            value: (decoration.from ? `from ${decoration.from}:\n` : '') + decoration.text,
          },
          glyphMarginClassName: `fal fa-exclamation-square text-${decoration.type === 'error' ? 'danger' : decoration.type === 'warning' ? 'warning' : 'info'}`,
        },
      }
    }
    if (typeOfDecoration === 'markerPerFile') {
      decoration = decoration as sourceMarker
      let isWholeLine = false
      if (
        (decoration.position.start.line === decoration.position.end.line && decoration.position.end.column - decoration.position.start.column < 2) ||
        decoration.position.start.line !== decoration.position.end.line
      ) {
        // in this case we force highlighting the whole line (doesn't make sense to highlight 2 chars)
        isWholeLine = true
      }
      return {
        type: typeOfDecoration,
        range: new monacoRef.current.Range(
          decoration.position.start.line + 1,
          decoration.position.start.column + 1,
          decoration.position.end.line + 1,
          decoration.position.end.column + 1
        ),
        options: {
          isWholeLine,
          inlineClassName: `${isWholeLine ? 'alert-info' : 'inline-class'}  border-0 highlightLine${decoration.position.start.line + 1}`,
        },
      }
    }
    if (typeOfDecoration === 'lineTextPerFile') {
      const lineTextDecoration = decoration as lineText
      return {
        type: typeOfDecoration,
        range: new monacoRef.current.Range(
          lineTextDecoration.position.start.line + 1,
          lineTextDecoration.position.start.column + 1,
          lineTextDecoration.position.start.line + 1,
          1024
        ),
        options: {
          after: {
            content: ` ${lineTextDecoration.content}`,
            inlineClassName: `${lineTextDecoration.className}`,
          },
          afterContentClassName: `${lineTextDecoration.afterContentClassName}`,
          hoverMessage: lineTextDecoration.hoverMessage,
        },
      }
    }
  }

  props.editorAPI.clearDecorationsByPlugin = (filePath: string, plugin: string, typeOfDecoration: string, registeredDecorations: any, currentDecorations: any) => {
    const model = editorModelsState[filePath]?.model
    if (!model)
      return {
        currentDecorations: [],
        registeredDecorations: [],
      }
    const decorations = []
    const newRegisteredDecorations = []
    if (registeredDecorations) {
      for (const decoration of registeredDecorations) {
        if (decoration.type === typeOfDecoration && decoration.value.from !== plugin) {
          decorations.push(convertToMonacoDecoration(decoration.value, typeOfDecoration))
          newRegisteredDecorations.push(decoration)
        }
      }
    }
    return {
      currentDecorations: model.deltaDecorations(currentDecorations, decorations),
      registeredDecorations: newRegisteredDecorations,
    }
  }

  props.editorAPI.keepDecorationsFor = (filePath: string, plugin: string, typeOfDecoration: string, registeredDecorations: any, currentDecorations: any) => {
    const model = editorModelsState[filePath]?.model
    if (!model)
      return {
        currentDecorations: [],
      }
    const decorations = []
    if (registeredDecorations) {
      for (const decoration of registeredDecorations) {
        if (decoration.value.from === plugin) {
          decorations.push(convertToMonacoDecoration(decoration.value, typeOfDecoration))
        }
      }
    }
    return {
      currentDecorations: model.deltaDecorations(currentDecorations, decorations),
    }
  }

  const addDecoration = (decoration: sourceAnnotation | sourceMarker, filePath: string, typeOfDecoration: string) => {
    const model = editorModelsState[filePath]?.model
    if (!model) return { currentDecorations: []}
    const monacoDecoration = convertToMonacoDecoration(decoration, typeOfDecoration)
    return {
      currentDecorations: model.deltaDecorations([], [monacoDecoration]),
      registeredDecorations: [{ value: decoration, type: typeOfDecoration }],
    }
  }

  props.editorAPI.addDecoration = (marker: sourceMarker, filePath: string, typeOfDecoration: string) => {
    return addDecoration(marker, filePath, typeOfDecoration)
  }

  props.editorAPI.addErrorMarker = async (errors: errorMarker[], from: string) => {
    const allMarkersPerfile: Record<string, Array<monacoTypes.editor.IMarkerData>> = {}

    for (const error of errors) {
      let filePath = error.file

      if (!filePath) return
      try {
        const currentFile = await props.plugin.call('fileManager', 'file')
        filePath = await props.plugin.call('contentImport', 'resolvePath', currentFile, filePath)
      } catch (e) {
        // best-effort: keep the path as given
      }
      const model = editorModelsState[filePath]?.model
      const errorServerityMap = {
        error: MarkerSeverity.Error,
        warning: MarkerSeverity.Warning,
        info: MarkerSeverity.Info,
      }
      if (model) {
        const markerData: monacoTypes.editor.IMarkerData = {
          severity: typeof error.severity === 'string' ? errorServerityMap[error.severity] : error.severity,
          startLineNumber: (error.position.start && error.position.start.line) || 0,
          startColumn: (error.position.start && error.position.start.column) || 0,
          endLineNumber: (error.position.end && error.position.end.line) || 0,
          endColumn: (error.position.end && error.position.end.column) || 0,
          message: error.message,
        }
        if (!allMarkersPerfile[filePath]) {
          allMarkersPerfile[filePath] = []
        }
        allMarkersPerfile[filePath].push(markerData)
      }
    }
    for (const filePath in allMarkersPerfile) {
      const model = editorModelsState[filePath]?.model
      if (model) {
        monacoRef.current.editor.setModelMarkers(model, from, allMarkersPerfile[filePath])
      }
    }
  }

  props.editorAPI.clearErrorMarkers = async (sources: string[] | { [fileName: string]: any }, from: string) => {
    if (sources) {
      for (const source of Array.isArray(sources) ? sources : Object.keys(sources)) {
        const filePath = source
        const model = editorModelsState[filePath]?.model
        if (model) {
          monacoRef.current.editor.setModelMarkers(model, from, [])
        }
      }
    }
  }

  props.editorAPI.findMatches = (uri: string, value: string) => {
    if (!editorRef.current) return
    const model = editorModelsState[uri]?.model
    if (model) return model.findMatches(value)
  }

  props.editorAPI.getValue = (uri: string) => {
    if (!editorRef.current) return

    const model = editorModelsState[uri]?.model
    if (model) {
      return model.getValue()
    }
  }

  props.editorAPI.getCursorPosition = (offset: boolean = true) => {
    if (!monacoRef.current) return
    const model = editorModelsState[currentFileRef.current]?.model
    if (model) {
      return offset ? model.getOffsetAt(editorRef.current.getPosition()) : editorRef.current.getPosition()
    }
  }

  props.editorAPI.getPositionAt = (offset: number) => {
    if (!monacoRef.current) return
    const model = editorModelsState[currentFileRef.current]?.model
    if (model) {
      return model.getPositionAt(offset)
    }
  }

  props.editorAPI.getHoverPosition = (position: monacoTypes.Position) => {
    if (!monacoRef.current) return
    const model = editorModelsState[currentFileRef.current]?.model
    if (model) {
      return model.getOffsetAt(position)
    } else {
      return 0
    }
  }

  props.editorAPI.getFontSize = () => {
    if (!editorRef.current) return
    return editorRef.current.getOption(51)
  }
  ;(window as any).addRemixBreakpoint = (position) => {
    // make it available from e2e testing...
    const model = editorRef.current.getModel()
    if (model) {
      setCurrentBreakpoints((prevState) => {
        const currentFile = currentUrlRef.current
        if (!prevState[currentFile]) prevState[currentFile] = {}
        const decoration = Object.keys(prevState[currentFile]).filter((line) => parseInt(line) === position.lineNumber)
        if (decoration.length) {
          props.events.onBreakPointCleared(currentFile, position.lineNumber)
          model.deltaDecorations([prevState[currentFile][position.lineNumber]], [])
          delete prevState[currentFile][position.lineNumber]
        } else {
          props.events.onBreakPointAdded(currentFile, position.lineNumber)
          const decorationIds = model.deltaDecorations(
            [],
            [
              {
                range: new monacoRef.current.Range(position.lineNumber, 1, position.lineNumber, 1),
                options: {
                  isWholeLine: false,
                  glyphMarginClassName: 'fas fa-circle text-info',
                },
              },
            ]
          )
          prevState[currentFile][position.lineNumber] = decorationIds[0]
        }
        currentBreakpointsRef.current = { ...prevState }
        return prevState
      })
    }
  }

  props.editorAPI.clearAllBreakpoints = () => {
    const breakpoints = currentBreakpointsRef.current

    // Clear decorations by finding and removing all breakpoint decorations from all models
    if (monacoRef.current) {
      const allModels = monacoRef.current.editor.getModels()

      // Clear breakpoint decorations from ALL models
      for (const model of allModels) {
        // Get all decorations from this model
        const allDecorations = model.getAllDecorations()

        // Find decorations with the breakpoint glyph class
        const breakpointDecorations = allDecorations.filter(decoration =>
          decoration.options.glyphMarginClassName &&
          decoration.options.glyphMarginClassName.includes('fa-circle')
        )

        if (breakpointDecorations.length > 0) {
          // Remove the breakpoint decorations
          const decorationIds = breakpointDecorations.map(d => d.id)
          model.deltaDecorations(decorationIds, [])
        }
      }

      // Emit clear events for each breakpoint
      for (const file in breakpoints) {
        if (breakpoints[file]) {
          for (const line in breakpoints[file]) {
            props.events.onBreakPointCleared(file, parseInt(line))
          }
        }
      }
    }

    // Reset breakpoint tracking
    currentBreakpointsRef.current = {}
    setCurrentBreakpoints({})
  }

  props.editorAPI.acceptDiff = async (): Promise<boolean> => {
    return await props.plugin.call('editor', 'acceptDiff')
  }

  props.editorAPI.discardDiff = async (): Promise<boolean> => {
    return await props.plugin.call('editor', 'discardDiff')
  }

  props.editorAPI.getDiffSessions = async (): Promise<DiffSession[]> => {
    return await props.plugin.call('editor', 'getDiffSessions')
  }

  function setReducerListener() {
    if (diffEditorRef.current && diffEditorRef.current.getModifiedEditor() && editorRef.current){
      reducerListener(props.plugin, dispatch, monacoRef.current, [diffEditorRef.current.getModifiedEditor(), editorRef.current], props.events)
    }
  }

  function handleDiffEditorDidMount(editor: any) {
    diffEditorRef.current = editor
    setReducerListener()
  }

  function handleEditorDidMount(editor) {
    editorRef.current = editor
    defineAndSetTheme(monacoRef.current)
    setReducerListener()
    props.events.onEditorMounted()
    editor.onMouseUp((e) => {
      // see https://microsoft.github.io/monaco-editor/typedoc/enums/editor.MouseTargetType.html
      // 2 is GUTTER_GLYPH_MARGIN
      // 3 is GUTTER_LINE_NUMBERS
      if (e && e.target && (e.target.type === 2 || e.target.type === 3)) {
        ;(window as any).addRemixBreakpoint(e.target.position)
      }
    })

    // add context menu items
    const zoominAction = {
      id: 'zoomIn',
      label: intl.formatMessage({ id: 'editor.zoomIn' }),
      contextMenuOrder: 0, // choose the order
      contextMenuGroupId: 'zooming', // create a new grouping
      keybindings: [
        // eslint-disable-next-line no-bitwise
        monacoRef.current.KeyMod.CtrlCmd | monacoRef.current.KeyCode.Equal,
      ],
      run: () => {
        editor.trigger('keyboard', 'editor.action.fontZoomIn', {});
      }
    }
    const zoomOutAction = {
      id: 'zoomOut',
      label: intl.formatMessage({ id: 'editor.zoomOut' }),
      contextMenuOrder: 0, // choose the order
      contextMenuGroupId: 'zooming', // create a new grouping
      keybindings: [
        // eslint-disable-next-line no-bitwise
        monacoRef.current.KeyMod.CtrlCmd | monacoRef.current.KeyCode.Minus,
      ],
      run: () => {
        editor.trigger('keyboard', 'editor.action.fontZoomOut', {});
      }
    }
    const formatAction = {
      id: 'autoFormat',
      label: intl.formatMessage({ id: 'editor.formatCode' }),
      contextMenuOrder: 0, // choose the order
      contextMenuGroupId: 'formatting', // create a new grouping
      keybindings: [
        // eslint-disable-next-line no-bitwise
        monacoRef.current.KeyMod.Shift | monacoRef.current.KeyMod.Alt | monacoRef.current.KeyCode.KeyF,
      ],
      run: async () => {
        const file = await props.plugin.call('fileManager', 'getCurrentFile')
        await props.plugin.call('codeFormatter', 'format', file)
      },
    }

    const freeFunctionCondition = editor.createContextKey('freeFunctionCondition', false)
    let freeFunctionAction
    const executeFreeFunctionAction = {
      id: 'executeFreeFunction',
      label: intl.formatMessage({ id: 'editor.executeFreeFunction' }),
      contextMenuOrder: 0, // choose the order
      contextMenuGroupId: 'execute', // create a new grouping
      precondition: 'freeFunctionCondition',
      keybindings: [
        // eslint-disable-next-line no-bitwise
        monacoRef.current.KeyMod.Shift | monacoRef.current.KeyMod.Alt | monacoRef.current.KeyCode.KeyR,
      ],
      run: async () => {
        const position = editorRef.current.getPosition()
        const offset = editorRef.current.getModel().getOffsetAt(position)
        const { nodesAtPosition } = await retrieveNodesAtPosition(offset, props.plugin)
        // find the contract and get the nodes of the contract and the base contracts and imports
        if (nodesAtPosition && isArray(nodesAtPosition) && nodesAtPosition.length) {
          const freeFunctionNode = nodesAtPosition.find((node) => node.kind === 'freeFunction')
          if (freeFunctionNode) {
            const file = await props.plugin.call('fileManager', 'getCurrentFile')
            props.plugin.call('solidity-script', 'execute', file, freeFunctionNode.name)
          } else {
            props.plugin.call('notification', 'toast', intl.formatMessage({ id: 'editor.toastText1' }))
          }
        } else {
          props.plugin.call('notification', 'toast', intl.formatMessage({ id: 'editor.toastText2' }))
        }
      },
    }
    editor.addAction(formatAction)
    editor.addAction(zoomOutAction)
    editor.addAction(zoominAction)
    freeFunctionAction = editor.addAction(executeFreeFunctionAction)

    // we have to add the command because the menu action isn't always available (see onContextMenuHandlerForFreeFunction)
    editor.addCommand(monacoRef.current.KeyMod.Shift | monacoRef.current.KeyMod.Alt | monacoRef.current.KeyCode.KeyR, () => executeFreeFunctionAction.run())

    const contextmenu = editor.getContribution('editor.contrib.contextmenu')
    const orgContextMenuMethod = contextmenu._onContextMenu
    const onContextMenuHandlerForFreeFunction = async (offset: number) => {
      if (freeFunctionAction) {
        freeFunctionAction.dispose()
        freeFunctionAction = null
      }

      const file = await props.plugin.call('fileManager', 'getCurrentFile')
      if (!file.endsWith('.sol')) {
        freeFunctionCondition.set(false)
        return
      }

      const { nodesAtPosition } = await retrieveNodesAtPosition(offset, props.plugin)
      const freeFunctionNode = nodesAtPosition.find((node) => node.kind === 'freeFunction')
      if (freeFunctionNode) {
        executeFreeFunctionAction.label = intl.formatMessage({ id: 'editor.executeFreeFunction2' }, { name: freeFunctionNode.name })
        freeFunctionAction = editor.addAction(executeFreeFunctionAction)
        freeFunctionCondition.set(true)
      }
    }
    contextmenu._onContextMenu = (...args) => {
      if (args[0]) args[0].event?.preventDefault()
      const position = args[0].target.position
      const offset = editorRef.current.getModel().getOffsetAt(position)
      onContextMenuHandlerForFreeFunction(offset)
        .then(() => orgContextMenuMethod.apply(contextmenu, args))
        .catch(() => orgContextMenuMethod.apply(contextmenu, args))
    }

    const editorService = editor._codeEditorService
    const openEditorBase = editorService.openCodeEditor.bind(editorService)
    editorService.openCodeEditor = async (input, source) => {
      if (input && input.resource && input.resource.path.includes('__shims__')) {
        return openEditorBase(input, source)
      }
      const result = await openEditorBase(input, source)
      if (input && input.resource && input.resource.path) {
        try {
          await props.plugin.call('fileManager', 'open', input.resource.path)

          if (input.options && input.options.selection) {
            // Wait for the model to switch before revealing the range
            setTimeout(() => {
              const model = editorRef.current.getModel()
              const editor = editorRef.current

              if (model && model.uri.path === input.resource.path) {
                editor.revealRangeInCenter(input.options.selection)
                editor.setPosition({
                  column: input.options.selection.startColumn,
                  lineNumber: input.options.selection.startLineNumber,
                })
              }
            }, 100)
          }
        } catch (e) {
          console.log(e)
        }
      }
      return result
    }
    // just for e2e testing
    const loadedElement = document.createElement('span')
    loadedElement.setAttribute('data-id', 'editorloaded')
    document.body.appendChild(loadedElement)
  }

  function handleEditorWillMount(monaco) {
    monacoRef.current = monaco
    props.setMonaco(monaco)

    // Define and set the theme for this editor instance
    defineAndSetTheme(monaco)

    highlightFunctions(monaco)

    // Register a new language
    monacoRef.current.languages.register({ id: 'remix-solidity' })
    monacoRef.current.languages.register({ id: 'remix-toml' })

    monacoRef.current.languages.registerCompletionItemProvider('typescript', new RemixTSCompletionProvider(monaco))
    monacoRef.current.languages.registerCompletionItemProvider('javascript', new RemixTSCompletionProvider(monaco))

    // hide the module resolution error. We have to remove this when we know how to properly resolve imports.
    monacoRef.current.languages.typescript.typescriptDefaults.setDiagnosticsOptions({ diagnosticCodesToIgnore: [2792]})

    // Enable JSX diagnostics for JavaScript
    monacoRef.current.languages.typescript.javascriptDefaults.setDiagnosticsOptions({
      noSemanticValidation: false,
      noSyntaxValidation: false,
    })

    // Enable HTML and CSS validation
    monacoRef.current.languages.html.htmlDefaults.setOptions({
      format: {
        tabSize: 2,
        insertSpaces: true,
        wrapLineLength: 120,
        unformatted: 'wbr',
        contentUnformatted: 'pre,code,textarea',
        indentInnerHtml: false,
        preserveNewLines: true,
        maxPreserveNewLines: null,
        indentHandlebars: false,
        endWithNewline: false,
        extraLiners: 'head, body, /html',
        wrapAttributes: 'auto'
      },
      suggest: { html5: true }
    })

    monacoRef.current.languages.css.cssDefaults.setOptions({
      validate: true,
      lint: {
        compatibleVendorPrefixes: 'ignore',
        vendorPrefix: 'warning',
        duplicateProperties: 'warning',
        emptyRules: 'warning',
        importStatement: 'ignore',
        boxModel: 'ignore',
        universalSelector: 'ignore',
        zeroUnits: 'ignore',
        fontFaceProperties: 'warning',
        hexColorLength: 'error',
        argumentsInColorFunction: 'error',
        unknownProperties: 'warning',
        ieHack: 'ignore',
        unknownVendorSpecificProperties: 'ignore',
        propertyIgnoredDueToDisplay: 'warning',
        important: 'ignore',
        float: 'ignore',
        idSelector: 'ignore'
      }
    })

    // Register a tokens provider for the language
    monacoRef.current.languages.setMonarchTokensProvider('remix-solidity', solidityTokensProvider as any)
    monacoRef.current.languages.setLanguageConfiguration('remix-solidity', solidityLanguageConfig as any)

    monacoRef.current.languages.setMonarchTokensProvider('remix-toml', tomlTokenProvider as any)
    monacoRef.current.languages.setLanguageConfiguration('remix-toml', tomlLanguageConfig as any)

    monacoRef.current.languages.registerDefinitionProvider('remix-solidity', new RemixDefinitionProvider(props, monaco))
    monacoRef.current.languages.registerDocumentHighlightProvider('remix-solidity', new RemixHighLightProvider(props, monaco))
    monacoRef.current.languages.registerReferenceProvider('remix-solidity', new RemixReferenceProvider(props, monaco))
    monacoRef.current.languages.registerHoverProvider('remix-solidity', new RemixHoverProvider(props, monaco))
    monacoRef.current.languages.registerCompletionItemProvider('remix-solidity', new RemixCompletionProvider(props, monaco))
    monaco.languages.registerCodeActionProvider('remix-solidity', new RemixCodeActionProvider(props, monaco))

    loadTypes(monacoRef.current)
  }

  // Accept / discard the active diff, then refresh the remaining diff sessions
  const closeActiveDiff = async (action: () => Promise<boolean>) => {
    const result = await action()
    if (result) {
      setDiffSessions(await props.editorAPI.getDiffSessions())
    }
  }
  const acceptActiveDiff = () => closeActiveDiff(props.editorAPI.acceptDiff)
  const discardActiveDiff = () => closeActiveDiff(props.editorAPI.discardDiff)

  return (
    <div className="w-100 h-100 d-flex flex-column-reverse position-relative">
      {props.isDiff && (
        <div className="d-flex justify-content-center gap-2 p-2 border-bottom">
          <button
            className="btn btn-success btn-sm"
            onClick={acceptActiveDiff}
            title="Accept all changes and close diff view"
            disabled={diffSessions.length === 0}
          >
            Accept All Changes
          </button>
          <button
            className="btn btn-secondary btn-sm"
            onClick={discardActiveDiff}
            title="Discard all changes and close diff view"
            disabled={diffSessions.length === 0}
          >
            Discard Changes
          </button>
        </div>
      )}
      <DiffEditor
        originalLanguage={'remix-solidity'}
        modifiedLanguage={'remix-solidity'}
        original={''}
        modified={''}
        onMount={handleDiffEditorDidMount}
        options={{ readOnly: false, links: false, fontSize }}
        width='100%'
        height={props.isDiff ? '100%' : '0%'}
        className={props.isDiff ? "d-block" : "d-none"}
        data-id="diffEditor"
      />
      <Editor
        width="100%"
        height={props.isDiff ? '0%' : '100%'}
        path={props.currentFile}
        language={editorModelsState[props.currentFile] ? editorModelsState[props.currentFile].language : 'text'}
        onMount={handleEditorDidMount}
        beforeMount={handleEditorWillMount}
        keepCurrentModel={true}
        options={{
          glyphMargin: true,
          readOnly: editorModelsState[props.currentFile]?.readOnly ?? false,
          links: false,
          fontSize,
          minimap: { enabled: false },
          padding: { top: 16 },
          lineNumbersMinChars: 4
        }}
        defaultValue={defaultEditorValue}
        className={props.isDiff ? "d-none" : "d-block"}
      />
      {editorModelsState[props.currentFile]?.readOnly && !props.isDiff && (
        <span className="remix-readonly-banner d-flex align-items-center gap-2 px-3 py-1 w-100 position-absolute bottom-0 end-0" data-id="editor-readonly-banner">
          <i className="fas fa-lock-alt"></i>
          <span>
            <FormattedMessage
              id="editor.text"
              values={{
                b: (chunks) => <b>{chunks}</b>,
              }}
            />
          </span>
        </span>
      )}
    </div>
  )
}

export default EditorUI
