import React, {useEffect, useState, useRef, useReducer} from 'react' // eslint-disable-line
import { FormattedMessage, useIntl } from 'react-intl'
import semver from 'semver'
import { CompilerContainerProps } from './types'
import { ConfigurationSettings } from '@remix-project/remix-lib'
import { canUseWorker, urlFromVersion } from '@remix-project/remix-solidity'
import { compilerReducer, compilerInitialState } from './reducers/compiler'
import { listenToEvents } from './actions/compiler'
import { getValidLanguage } from '@remix-project/remix-solidity'
import { ToggleSwitch } from '@remix-ui/toggle'
import { configFileContent } from './compilerConfiguration'
import * as packageJson from '../../../../../package.json'

import './css/style.css'

import { CompilerDropdown } from './components/compiler-dropdown'
import { CompilerHeader, CompileWith, CompileButton, CompileWithValue, frameworkNames } from './components/compiler-header'
import { CompilerSettings } from './components/compiler-settings'

const remixConfigPath = 'remix.config.json'

export const CompilerContainer = (props: CompilerContainerProps) => {
  const {
    api,
    compileTabLogic,
    tooltip,
    modal,
    compiledFileName,
    updateCurrentVersion,
    configurationSettings,
    isHardhatProject,
    isTruffleProject,
    isFoundryProject,
    workspaceName,
    solJsonBinData,
    //@ts-ignore
    pluginProps
  } = props // eslint-disable-line

  const [state, setState] = useState({
    autoCompile: false,
    useFileConfiguration: false,
    optimize: false,
    compileTimeout: null,
    timeout: 300,
    compilerLicense: null,
    selectedVersion: null,
    defaultVersion: packageJson.defaultVersion, // this default version is defined: in makeMockCompiler (for browser test)
    runs: '',
    compiledFileName: '',
    language: 'Solidity',
    remappings: [],
    evmVersion: '',
    createFileOnce: true,
    updatedVersionSelectorFromUrlQuery: false,
  })
  const [toggleExpander, setToggleExpander] = useState<boolean>(false)
  const [compiling, setCompiling] = useState<boolean>(false)
  const [hardhatConfigFile, setHardhatConfigFile] = useState<string>('hardhat.config.js')
  const [disableCompileButton, setDisableCompileButton] = useState<boolean>(false)
  const compileIcon = useRef(null)
  const [foundryCompilation, setFoundryCompilation] = useState(false)
  const [hhCompilation, sethhCompilation] = useState(false)
  const [truffleCompilation, setTruffleCompilation] = useState(false)
  const [compilerContainer, dispatch] = useReducer(compilerReducer, compilerInitialState)

  useEffect(() => {
    sethhCompilation(false)
    setFoundryCompilation(false)
    setTruffleCompilation(false)
    api.setAppParameter('hardhat-compilation', false)
    api.setAppParameter('foundry-compilation', false)
    api.setAppParameter('truffle-compilation', false)
  }, [])

  useEffect(() => {
    sethhCompilation(false)
    setFoundryCompilation(false)
    setTruffleCompilation(false)
    api.setAppParameter('hardhat-compilation', false)
    api.setAppParameter('foundry-compilation', false)
    api.setAppParameter('truffle-compilation', false)
  }, [props.workspaceReloadFlag])

  const intl = useIntl()

  useEffect(() => {
    if (!isHardhatProject) return
    api.fileExists('hardhat.config.ts').then((ts) => setHardhatConfigFile(ts ? 'hardhat.config.ts' : 'hardhat.config.js'))
  }, [isHardhatProject, props.workspaceReloadFlag])

  useEffect(() => {
    if (!solJsonBinData || state.updatedVersionSelectorFromUrlQuery) return
    const selectedVersion = getSelectVersionFromQueryParam()
    setState((prevState) => {
      return { ...prevState, selectedVersion, updatedVersionSelectorFromUrlQuery: true }
    })
    updateCurrentVersion(selectedVersion)
    _updateVersionSelector(selectedVersion)
  }, [solJsonBinData])

  useEffect(() => {
    const currentFileName = api.currentFile
    currentFile(currentFileName)
    listenToEvents(compileTabLogic, api)(dispatch)
  }, [])

  useEffect(() => {
    ;(async () => {
      if (compileTabLogic && compileTabLogic.compiler) {
        const autocompile = ((await api.getAppParameter('autoCompile')) as boolean) || false
        const useFileConfiguration = ((await api.getAppParameter('useFileConfiguration')) as boolean) || false

        setState((prevState) => {
          const params = api.getCompilerQueryParameters()
          const optimize = params.optimize
          const runs = params.runs as string
          const evmVersion = compileTabLogic.evmVersions.includes(params.evmVersion) ? params.evmVersion : 'default'
          const language = getValidLanguage(params.language)

          return {
            ...prevState,
            autoCompile: autocompile,
            useFileConfiguration: useFileConfiguration,
            optimize: optimize,
            runs: runs,
            evmVersion: evmVersion !== null && evmVersion !== 'null' && evmVersion !== undefined && evmVersion !== 'undefined' ? evmVersion : 'default',
            language: language !== null ? language : 'Solidity'
          }
        })
      }
    })()
  }, [compileTabLogic])

  useEffect(() => {
    const isDisabled = !compiledFileName || (compiledFileName && !isSolFileSelected(compiledFileName))

    setDisableCompileButton(isDisabled)
    setState((prevState) => {
      return { ...prevState, compiledFileName }
    })
  }, [compiledFileName])

  useEffect(() => {
    if (compilerContainer.compiler.mode) {
      switch (compilerContainer.compiler.mode) {
      case 'startingCompilation':
        startingCompilation()
        break
      case 'compilationDuration':
        compilationDuration(compilerContainer.compiler.args[0])
        break
      case 'loadingCompiler':
        loadingCompiler()
        break
      case 'compilerLoaded':
        compilerLoaded(compilerContainer.compiler.args[1])
        break
      case 'compilationFinished':
        compilationFinished(compilerContainer.compiler.args[0])
        break
      }
    }
  }, [compilerContainer.compiler.mode])

  useEffect(() => {
    if (compilerContainer.editor.mode) {
      if (compilerContainer.editor.mode.startsWith('sessionSwitched')) {
        sessionSwitched()
        return
      } else if (compilerContainer.editor.mode.startsWith('contentChanged')) {
        contentChanged()
        return
      }
    }
  }, [compilerContainer.editor.mode])

  useEffect(() => {
    compileTabLogic.setUseFileConfiguration(state.useFileConfiguration)
  }, [state.useFileConfiguration])

  useEffect(() => {
    if (configurationSettings) {
      setConfiguration(configurationSettings)
    }
  }, [configurationSettings])

  const toggleConfigType = () => {
    setState((prevState) => {
      api.setAppParameter('useFileConfiguration', !state.useFileConfiguration)
      return { ...prevState, useFileConfiguration: !state.useFileConfiguration }
    })
  }

  const createNewConfigFile = async () => {
    const exists = await api.fileExists(remixConfigPath)

    if (exists) {
      const remixConfig = await api.readFile(remixConfigPath)
      const remixConfigContent = JSON.parse(remixConfig)

      if (!remixConfigContent['solidity-compiler']) {
        const compilerConfig = JSON.parse(configFileContent)

        if (isFoundryProject && !compilerConfig.settings.remappings) {
          compilerConfig.settings.remappings = ['ds-test/=lib/forge-std/lib/ds-test/src/', 'forge-std/=lib /forge-std/src/']
        }
        await api.writeFile(remixConfigPath, JSON.stringify({ ...remixConfigContent, 'solidity-compiler': compilerConfig }, null, 2))
      }
    } else {
      const config = JSON.parse(configFileContent)

      if (isFoundryProject) {
        config.settings.remappings = ['ds-test/=lib/forge-std/lib/ds-test/src/', 'forge-std/=lib /forge-std/src/']
      }
      await api.writeFile(remixConfigPath, JSON.stringify({ 'solidity-compiler': config }, null, 2))
    }
  }

  const _retrieveVersion = (version?) => {
    if (!version) version = state.selectedVersion
    return semver.coerce(version) ? semver.coerce(version).version : ''
  }

  const getSelectVersionFromQueryParam = () => {
    // the version can be given as 0.8.7+commit.e28d00a7, 0.8.7 or soljson-v0.8.7+commit.e28d00a7.js
    const requested = api.getCompilerQueryParameters().version
    const build = solJsonBinData.builds.find((build) => [build.path, build.longVersion, build.version].includes(requested))
    return build ? build.path : state.defaultVersion
  }

  /**
   * Update the compilation button with the name of the current file
   */
  const currentFile = (name = '') => {
    if (name && name !== '') {
      _setCompilerVersionFromPragma(name)
    }
    const compiledFileName = name.split('/').pop()

    setState((prevState) => {
      return { ...prevState, compiledFileName }
    })
  }

  // Load solc compiler version according to pragma in contract file
  const _setCompilerVersionFromPragma = (filename: string) => {
    if (!solJsonBinData) return
    api.readFile(filename).then((data) => {
      if (!data) return
      const pragmaArr = data.match(/(pragma solidity (.+?);)/g)
      if (pragmaArr && pragmaArr.length === 1) {
        const pragmaStr = pragmaArr[0].replace('pragma solidity', '').trim()
        const pragma = pragmaStr.substring(0, pragmaStr.length - 1)
        if (semver.satisfies(_retrieveVersion(), pragma)) return
        const compilerToLoad = semver.maxSatisfying(solJsonBinData.builds.map((build) => build.version), pragma)
        if (!compilerToLoad) {
          tooltip(intl.formatMessage({ id: 'solidity.noBundledCompiler' }, { pragma }))
          return
        }
        const compilerPath = solJsonBinData.builds.find((build) => build.version === compilerToLoad).path
        // @ts-ignore
        api.call('notification', 'toast', intl.formatMessage({ id: 'solidity.toastMessage' }, { version: compilerToLoad }))
        setState((prevState) => {
          return { ...prevState, selectedVersion: compilerPath }
        })
        _updateVersionSelector(compilerPath)
      }
    })
  }

  const isSolFileSelected = (currentFile = '') => {
    if (!currentFile) currentFile = api.currentFile
    if (!currentFile) return false
    const extension = currentFile.substr(currentFile.length - 3, currentFile.length)
    return extension.toLowerCase() === 'sol' || extension.toLowerCase() === 'yul'
  }

  const sessionSwitched = () => {
    if (!compileIcon.current) return
    scheduleCompilation()
  }

  const startingCompilation = () => {
    setCompiling(true)
    if (!compileIcon.current) return
    compileIcon.current.setAttribute('title', intl.formatMessage({ id: 'solidity.compilingTitle' }))
    compileIcon.current.classList.remove('remixui_bouncingIcon')
    compileIcon.current.classList.add('remixui_spinningIcon')
  }

  const compilationDuration = (speed: number) => {
    if (speed > 1000) {
      console.log(`Last compilation took ${speed}ms. We suggest to turn off autocompilation.`)
    }
  }

  const contentChanged = () => {
    if (!compileIcon.current) return
    scheduleCompilation()
    compileIcon.current.classList.add('remixui_bouncingIcon') // @TODO: compileView tab
  }

  const loadingCompiler = () => {
    if (!compileIcon.current) return
    compileIcon.current.setAttribute('title', intl.formatMessage({ id: 'solidity.compileIconAttribute' }))
    compileIcon.current.classList.add('remixui_spinningIcon')
    setState((prevState) => {
      return {
        ...prevState,
        compilerLicense: intl.formatMessage({ id: 'solidity.compilerLicenseMsg1' })
      }
    })
    _updateLanguageSelector()
    setDisableCompileButton(true)
  }

  const compilerLoaded = (license) => {
    if (!compileIcon.current) return
    compileIcon.current.setAttribute('title', '')
    compileIcon.current.classList.remove('remixui_spinningIcon')
    setState((prevState) => {
      return {
        ...prevState,
        compilerLicense: license ? license : intl.formatMessage({ id: 'solidity.compilerLicenseMsg2' })
      }
    })
    if (state.autoCompile) compile()
    const isDisabled = !compiledFileName || (compiledFileName && !isSolFileSelected(compiledFileName))

    setDisableCompileButton(isDisabled)

    // just for e2e
    // eslint-disable-next-line no-case-declarations
    const elements = document.querySelectorAll('[data-id="compilerloaded"]')
    // remove elements
    for (let i = 0; i < elements.length; i++) {
      elements[i].remove()
    }
    const loadedElement = document.createElement('span')
    loadedElement.setAttribute('data-id', 'compilerloaded')
    loadedElement.setAttribute('data-version', state.selectedVersion)
    document.body.appendChild(loadedElement)
  }

  const compilationFinished = (success: boolean) => {
    setCompiling(false)
    if (!compileIcon.current) return
    compileIcon.current.setAttribute('title', intl.formatMessage({ id: 'solidity.idleTitle' }))
    compileIcon.current.classList.remove('remixui_spinningIcon')
    compileIcon.current.classList.remove('remixui_bouncingIcon')
  }

  const scheduleCompilation = () => {
    if (!state.autoCompile) return
    if (state.compileTimeout) window.clearTimeout(state.compileTimeout)
    const compileTimeout = window.setTimeout(() => {
      state.autoCompile && compile()
    }, state.timeout)

    setState((prevState) => {
      return { ...prevState, compileTimeout }
    })
  }

  const compile = async () => {
    const currentFile = api.currentFile

    if (!isSolFileSelected()) return

    if (state.useFileConfiguration) await createNewConfigFile()
    _setCompilerVersionFromPragma(currentFile)
    let externalCompType = 'remix'
    if (hhCompilation) externalCompType = 'hardhat'
    else if (truffleCompilation) externalCompType = 'truffle'
    else if (foundryCompilation) externalCompType = 'foundry'
    compileTabLogic.runCompiler(externalCompType).catch((error) => {
      setCompiling(false)
      tooltip(error.message)
      compileIcon.current.classList.remove('remixui_bouncingIcon')
      compileIcon.current.classList.remove('remixui_spinningIcon')
      // @ts-ignore
      props.setCompileErrors({ [currentFile]: { error: error.message } })
      // @ts-ignore
      props.setBadgeStatus({ [currentFile]: { key: 1, title: error.message, type: 'error' } })
    }).then(() => {
      compileIcon.current.classList.remove('remixui_bouncingIcon')
    })
  }

  const compileAndRun = () => {
    const currentFile = api.currentFile

    if (!isSolFileSelected()) return

    _setCompilerVersionFromPragma(currentFile)
    let externalCompType
    if (hhCompilation) externalCompType = 'hardhat'
    else if (truffleCompilation) externalCompType = 'truffle'
    api.runScriptAfterCompilation(currentFile)
    compileTabLogic.runCompiler(externalCompType).catch((error) => {
      setCompiling(false)
      tooltip(error.message)
      compileIcon.current.classList.remove('remixui_bouncingIcon')
      compileIcon.current.classList.remove('remixui_spinningIcon')
      // @ts-ignore
      props.setCompileErrors({ [currentFile]: { error: error.message } })
      // @ts-ignore
      props.setBadgeStatus({ [currentFile]: { key: 1, title: error.message, type: 'error' } })
    }).then(() => {
      compileIcon.current.classList.remove('remixui_bouncingIcon')
    })
  }

  const _updateVersionSelector = (version: string) => {
    const build = solJsonBinData.builds.find((build) => build.path === version)
    const selectedVersion = build ? version : state.defaultVersion
    if (!build) {
      setState((prevState) => {
        return { ...prevState, selectedVersion }
      })
    }
    updateCurrentVersion(selectedVersion)
    api.setCompilerQueryParameters({ version: selectedVersion })
    compileTabLogic.compiler.loadVersion(canUseWorker(), urlFromVersion(selectedVersion))
  }

  const showCompilerLicense = () => {
    modal(
      intl.formatMessage({ id: 'solidity.compilerLicense' }),
      state.compilerLicense ? state.compilerLicense : intl.formatMessage({ id: 'solidity.compilerLicenseMsg3' }),
      intl.formatMessage({ id: 'solidity.ok' }),
      () => {}
    )
  }

  const handleLoadVersion = (value) => {
    if (!solJsonBinData?.builds.some((build) => build.path === value)) return

    setState((prevState) => {
      return { ...prevState, selectedVersion: value }
    })
    updateCurrentVersion(value)
    _updateVersionSelector(value)
    _updateLanguageSelector()
  }

  const _updateLanguageSelector = () => {
    // This is the first version when Yul is available
    if (!semver.valid(_retrieveVersion()) || semver.lt(_retrieveVersion(), 'v0.5.7+commit.6da8b019.js')) {
      handleLanguageChange('Solidity')
      compileTabLogic.setLanguage('Solidity')
    }
  }

  const handleAutoCompile = (checked: boolean) => {
    api.setAppParameter('autoCompile', checked)
    checked && compile()
    setState((prevState) => {
      return { ...prevState, autoCompile: checked }
    })
  }

  const handleOptimizeChange = (value) => {
    const checked = !!value

    api.setAppParameter('optimize', checked)
    compileTabLogic.setOptimize(checked)
    if (compileTabLogic.optimize) {
      compileTabLogic.setRuns(parseInt(state.runs))
    } else {
      compileTabLogic.setRuns(200)
    }
    state.autoCompile && compile()
    setState((prevState) => {
      return { ...prevState, optimize: checked }
    })
  }

  const onChangeRuns = (value) => {
    const runs = value

    compileTabLogic.setRuns(parseInt(runs))
    state.autoCompile && compile()
    setState((prevState) => {
      return { ...prevState, runs }
    })
  }

  const handleLanguageChange = (value) => {
    compileTabLogic.setLanguage(value)
    state.autoCompile && compile()
    setState((prevState) => {
      return { ...prevState, language: value }
    })
  }

  const handleEvmVersionChange = (value) => {
    if (!value) return

    let v = value
    if (v === 'default') {
      v = null
    }
    compileTabLogic.setEvmVersion(v)
    state.autoCompile && compile()
    setState((prevState) => {
      return { ...prevState, evmVersion: value }
    })
  }

  const handleCompileWith = (value: CompileWithValue) => {
    sethhCompilation(value === 'hardhat')
    setFoundryCompilation(value === 'foundry')
    setTruffleCompilation(value === 'truffle')
    api.setAppParameter('hardhat-compilation', value === 'hardhat')
    api.setAppParameter('foundry-compilation', value === 'foundry')
    api.setAppParameter('truffle-compilation', value === 'truffle')
  }

  /*
    The following functions map with the above event handlers.
    They are an external API for modifying the compiler configuration.
  */
  const setConfiguration = (settings: ConfigurationSettings) => {
    handleLoadVersion(`soljson-v${settings.version}.js`)
    handleEvmVersionChange(settings.evmVersion)
    handleLanguageChange(settings.language)
    handleOptimizeChange(settings.optimize)
    onChangeRuns(settings.runs)
  }

  const toggleConfigurations = () => {
    setToggleExpander(!toggleExpander)
  }

  const handleConfigFileClick = async () => {
    await createNewConfigFile()
    await api.open(remixConfigPath)
  }

  const compileWith: CompileWithValue = hhCompilation ? 'hardhat' : foundryCompilation ? 'foundry' : truffleCompilation ? 'truffle' : 'remix'
  const viaFramework = compileWith !== 'remix'
  const frameworks = [
    isHardhatProject && { value: 'hardhat' as const, configFile: hardhatConfigFile },
    isFoundryProject && { value: 'foundry' as const, configFile: 'foundry.toml' },
    isTruffleProject && { value: 'truffle' as const, configFile: 'truffle-config.js' }
  ].filter(Boolean)

  return (
    <section className="sc-section" data-id="compilerSection">
      <CompilerHeader
        showMenu={!viaFramework}
        onShowLicense={showCompilerLicense}
      />

      {frameworks.length > 0 && (
        <CompileWith value={compileWith} frameworks={frameworks} onChange={handleCompileWith} onOpenConfigFile={(file) => api.open(file)} />
      )}

      {!viaFramework && (
        <>
          {solJsonBinData && (
            <CompilerDropdown
              builds={solJsonBinData.builds}
              selectedVersion={state.selectedVersion}
              defaultVersion={state.defaultVersion}
              handleLoadVersion={handleLoadVersion}
              disabled={false}
            />
          )}
          <CompilerSettings
            open={toggleExpander}
            onToggle={toggleConfigurations}
            configFileName={remixConfigPath}
            useFileConfiguration={state.useFileConfiguration}
            onUseFileConfigurationChange={toggleConfigType}
            onOpenConfigFile={handleConfigFileClick}
            language={state.language}
            onLanguageChange={handleLanguageChange}
            evmVersion={state.evmVersion}
            evmVersions={compileTabLogic.evmVersions}
            onEvmVersionChange={handleEvmVersionChange}
            optimize={state.optimize}
            onOptimizeChange={handleOptimizeChange}
            runs={state.runs}
            onRunsChange={onChangeRuns}
          />
        </>
      )}

      <div className="sc-set-row sc-auto">
        <label className="n" htmlFor="autoCompile"><FormattedMessage id="solidity.autoCompile" /></label>
        <span data-id="compilerContainerAutoCompile">
          <ToggleSwitch id="autoCompile" isOn={state.autoCompile} onClick={() => handleAutoCompile(!state.autoCompile)} />
        </span>
      </div>

      <CompileButton fileName={state.compiledFileName} disabled={disableCompileButton} iconRef={compileIcon} onCompile={compile} onCompileAndRun={compileAndRun} />

      {props.renderResults && props.renderResults({
        compiling,
        via: viaFramework ? frameworkNames[compileWith] : undefined
      })}
    </section>
  )
}

export default CompilerContainer
