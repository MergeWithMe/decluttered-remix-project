/* eslint-disable @nrwl/nx/enforce-module-boundaries */
import React, { useEffect, useReducer, useRef, useState } from 'react'
import './style/remix-app.css'
import { RemixUIMainPanel } from '@remix-ui/panel'
import { scaleTextSize } from '@remix-ui/helper'
import DragBar from './components/dragbar/dragbar'
import { AppProvider } from './context/provider'
import AppDialogs from './components/modals/dialogs'
import DialogViewPlugin from './components/modals/dialogViewPlugin'
import { appProviderContextType, platformContext } from './context/context'
import { IntlProvider } from 'react-intl'
import { appReducer } from './reducer/app'
import { appInitialState } from './state/app'

interface IRemixAppUi {
  app: any
}

const RemixApp = (props: IRemixAppUi) => {
  const [appReady, setAppReady] = useState<boolean>(false)
  const [hideSidePanel, setHideSidePanel] = useState<boolean>(false)
  const [hidePinnedPanel, setHidePinnedPanel] = useState<boolean>(true)
  const [maximiseLeftTrigger, setMaximiseLeftTrigger] = useState<number>(0)
  const [enhanceLeftTrigger, setEnhanceLeftTrigger] = useState<number>(0)
  const [resetLeftTrigger, setResetLeftTrigger] = useState<number>(0)
  const [maximiseRightTrigger, setMaximiseRightTrigger] = useState<number>(0)
  const [enhanceRightTrigger, setEnhanceRightTrigger] = useState<number>(0)
  const [resetRightTrigger, setResetRightTrigger] = useState<number>(0)
  const [leftPanelCoeff, setLeftPanelCoeff] = useState<number>(undefined)
  const [rightPanelCoeff, setRightPanelCoeff] = useState<number>(undefined)
  const [, setTextSize] = useState<string>()
  const [leftPanelEnhanceWidth, setLeftPanelEnhanceWidth] = useState<number>(undefined)
  const [rightPanelEnhanceWidth, setRightPanelEnhanceWidth] = useState<number>(undefined)
  const [locale, setLocale] = useState<{ code: string; messages: any }>({
    code: 'en',
    messages: {}
  })
  const sidePanelRef = useRef(null)
  const pinnedPanelRef = useRef(null)
  const [appState, appStateDispatch] = useReducer(appReducer, {
    ...appInitialState,
    genericModalState: {
      id: '',
      title: <div>Default Title</div>,
      message: <div>Default Message</div>,
      footer: <div>Default Footer</div>,
      okLabel: 'Default Ok Label',
      okFn: () => { },
      cancelLabel: 'Default Cancel Label',
      cancelFn: () => { },
      width: '720px',
      height: '720px',
      showModal: false
    }
  })

  useEffect(() => {
    async function activateApp() {
      props.app.themeModule.initTheme(() => {
        setAppReady(true)
        props.app.activate()
        setListeners()
      })
      setLocale(props.app.localeModule.currentLocale())
    }
    if (props.app) {
      activateApp()
    }
  }, [])

  function setListeners() {
    // Listen to explicit panel state events instead of toggle
    props.app.sidePanel.events.on('leftSidePanelHidden', () => {
      setHideSidePanel(true)
    })
    props.app.sidePanel.events.on('leftSidePanelShown', () => {
      setHideSidePanel(false)
    })

    // Keep legacy event listeners for backward compatibility
    props.app.sidePanel.events.on('toggle', () => {
      setHideSidePanel((prev) => {
        return !prev
      })
    })
    props.app.sidePanel.events.on('showing', () => {
      setHideSidePanel(false)
    })

    props.app.layout.event.on('minimizesidepanel', () => {
      // the 'showing' event always fires from sidepanel, so delay this a bit
      setTimeout(() => {
        setHideSidePanel(true)
      }, 1000)
    })

    // the widths of the panels follow the text size
    props.app.layout.event.on('textSizeChanged', () => setTextSize(document.documentElement.style.fontSize))

    props.app.layout.event.on('maximisesidepanel', (coeff: number) => {
      setLeftPanelCoeff(coeff)
      setMaximiseLeftTrigger((prev) => {
        return prev + 1
      })
    })

    props.app.layout.event.on('enhancesidepanel', (coeff: number, width?: number) => {
      setLeftPanelCoeff(coeff)
      setLeftPanelEnhanceWidth(width)
      setEnhanceLeftTrigger((prev) => {
        return prev + 1
      })
    })

    props.app.layout.event.on('resetsidepanel', () => {
      setResetLeftTrigger((prev) => {
        return prev + 1
      })
    })

    props.app.layout.event.on('maximiseRightSidePanel', (coeff: number) => {
      setRightPanelCoeff(coeff)
      setMaximiseRightTrigger((prev) => {
        return prev + 1
      })
    })

    props.app.layout.event.on('enhanceRightSidePanel', (coeff: number, width?: number) => {
      setRightPanelCoeff(coeff)
      setRightPanelEnhanceWidth(width)
      setEnhanceRightTrigger((prev) => {
        return prev + 1
      })
    })

    props.app.layout.event.on('resetRightSidePanel', () => {
      setResetRightTrigger((prev) => {
        return prev + 1
      })
    })

    props.app.localeModule.events.on('localeChanged', (nextLocale) => {
      setLocale(nextLocale)
    })

    props.app.rightSidePanel.events.on('unPinnedPlugin', () => {
      setHidePinnedPanel(true)
    })

    props.app.rightSidePanel.events.on('pinnedPlugin', (profile, isHidden) => {
      if (!isHidden) setHidePinnedPanel(false)
    })

    props.app.rightSidePanel.events.on('rightSidePanelShown', () => {
      setHidePinnedPanel(false)
    })

    props.app.rightSidePanel.events.on('rightSidePanelHidden', () => {
      setHidePinnedPanel(true)
    })
  }

  const value: appProviderContextType = {
    settings: props.app.settings,
    appManager: props.app.appManager,
    modal: props.app.notification,
    appState: appState,
    appStateDispatch: appStateDispatch
  }

  return (
    //@ts-ignore
    <IntlProvider locale={locale.code} messages={locale.messages}>
      <platformContext.Provider value={props.app.platform}>
        <AppProvider value={value}>
          <div className="d-flex flex-column col-12 vh-100" data-id="remixIdeShell">
            <div className='top-bar'>
              {props.app.topBar.render()}
            </div>
            <div className={`remixIDE ${appReady ? '' : 'd-none'}`} data-id="remixIDE">
              <div id="icon-panel" data-id="remixIdeIconPanel" className="custom_icon_panel iconpanel bg-light border-end">
                {props.app.menuicons.render()}
              </div>
              <div
                ref={sidePanelRef}
                id="side-panel"
                data-id="remixIdeSidePanel"
                className={`sidepanel border-end ${hideSidePanel ? 'd-none' : ''}`}
              >
                {props.app.sidePanel.render()}
              </div>
              <DragBar
                enhanceTrigger={enhanceLeftTrigger}
                resetTrigger={resetLeftTrigger}
                maximiseTrigger={maximiseLeftTrigger}
                minWidth={scaleTextSize(305)}
                defaultWidth={scaleTextSize(320)}
                refObject={sidePanelRef}
                hidden={hideSidePanel}
                setHideStatus={setHideSidePanel}
                layoutPosition='left'
                coeff={leftPanelCoeff}
                enhanceMinWidth={scaleTextSize(375)}
                enhanceWidth={leftPanelEnhanceWidth && scaleTextSize(leftPanelEnhanceWidth)}
              ></DragBar>
              <div id="main-panel" data-id="remixIdeMainPanel" className="mainpanel d-flex">
                <RemixUIMainPanel layout={props.app.layout}></RemixUIMainPanel>
              </div>
              <div id="right-side-panel" ref={pinnedPanelRef} data-id="remixIdePinnedPanel" className={`flex-row-reverse pinnedpanel border-end border-start ${hidePinnedPanel ? 'd-none' : 'd-flex'}`}>
                {props.app.rightSidePanel.render()}
              </div>
              {
                !hidePinnedPanel &&
                <DragBar
                  enhanceTrigger={enhanceRightTrigger}
                  resetTrigger={resetRightTrigger}
                  maximiseTrigger={maximiseRightTrigger}
                  minWidth={scaleTextSize(331)}
                  defaultWidth={scaleTextSize(320)}
                  refObject={pinnedPanelRef}
                  hidden={hidePinnedPanel}
                  setHideStatus={setHidePinnedPanel}
                  layoutPosition='right'
                  coeff={rightPanelCoeff}
                  enhanceMinWidth={scaleTextSize(375)}
                  enhanceWidth={rightPanelEnhanceWidth && scaleTextSize(rightPanelEnhanceWidth)}
                ></DragBar>
              }
              <div>{props.app.hiddenPanel.render()}</div>
            </div>
            <div className="statusBar">
              {props.app.statusBar.render()}
            </div>
          </div>
          <AppDialogs></AppDialogs>
          <DialogViewPlugin></DialogViewPlugin>
          {appState.genericModalState?.showModal && props.app.templateExplorerModal.render()}
        </AppProvider>
      </platformContext.Provider>
    </IntlProvider>
  )
}

export default RemixApp
