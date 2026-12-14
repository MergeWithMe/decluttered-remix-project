import React, {useEffect, useState} from 'react' // eslint-disable-line
import { FormattedMessage, useIntl } from 'react-intl'
import { PluginRecord } from '../types'
//@ts-ignore
import './panel.css'
import { CustomTooltip, RenderIf, RenderIfNot } from '@remix-ui/helper'

export interface RemixPanelProps {
  plugins: Record<string, PluginRecord>,
  sourcePlugin?: any
  pinView?: (profile: PluginRecord['profile'], view: PluginRecord['view']) => void,
  unPinView?: (profile: PluginRecord['profile']) => void,
  togglePanel?: () => void,
  maximizePanel?: () => void,
  isMaximized?: boolean
}
const RemixUIPanelHeader = (props: RemixPanelProps) => {
  const [plugin, setPlugin] = useState<PluginRecord>()
  const intl = useIntl()

  useEffect(() => {
    if (props.plugins) {
      const p = Object.values(props.plugins).find((pluginRecord) => {
        return pluginRecord.active === true
      })
      setPlugin(p)
    }
  }, [props])

  const pinPlugin = () => {
    props.pinView && props.pinView((plugin as PluginRecord).profile, (plugin as PluginRecord).view)
  }

  const unPinPlugin = () => {
    props.unPinView && props.unPinView((plugin as PluginRecord).profile)
  }

  const togglePanelHandler = () => {
    props.togglePanel && props.togglePanel()
  }

  const maximizePanelHandler = () => {
    props.maximizePanel && props.maximizePanel()
  }

  return (
    <header className="d-flex flex-column">
      <div className="swapitHeader p-2 d-flex flex-row">
        <h6 className="pt-0 m-0" data-id="sidePanelSwapitTitle">
          {plugin?.profile?.name && <FormattedMessage id={`${plugin.profile.name}.displayName`} defaultMessage={plugin?.profile?.displayName || plugin?.profile?.name} />}
        </h6>
        <div className="d-flex flex-row">
          {
            plugin && plugin.profile.name !== 'filePanel' && (
              <RenderIfNot condition={plugin.profile.name === 'filePanel'}>
                <>
                  <RenderIf condition={plugin.pinned}>
                    <>
                      <div className='d-flex' data-id="movePluginToLeft" data-pinnedplugin={`movePluginToLeft-${plugin.profile.name}`} onClick={unPinPlugin}>
                        <CustomTooltip placement="auto-end" tooltipId="unPinnedMsg" tooltipClasses="text-nowrap" tooltipText={<FormattedMessage id="panel.unPinnedMsg" />}>
                          <div className="codicon codicon-layout-sidebar-left-dock ms-2 fs-6 fw-bold lh-1" style={{ marginTop: '2px' }}></div>
                        </CustomTooltip>
                      </div>
                      <CustomTooltip placement="bottom-end" tooltipText={props.isMaximized
                        ? intl.formatMessage({ id: 'panel.minimizePanel' })
                        : intl.formatMessage({ id: 'panel.maximizePanel' })}>
                        <div
                          className="codicon-screen-icon ms-2"
                          onClick={maximizePanelHandler}
                          data-id="maximizeRightSidePanel"
                        >
                          {props.isMaximized ? '\ueb4d' : '\ueb4c' /* Actual icons were not being rendered, so used unicode for codicon-screen-full & codicon-screen-normal icons*/ }
                        </div>
                      </CustomTooltip>
                      <CustomTooltip placement="bottom-end" tooltipText={intl.formatMessage({ id: 'panel.hidePanel' })}>
                        <div
                          className="codicon codicon-close ms-2 fs-5 fw-bold"
                          onClick={togglePanelHandler}
                          data-id="hideRightSidePanel"
                        ></div>
                      </CustomTooltip>
                    </>
                  </RenderIf>
                  <RenderIfNot condition={plugin.pinned || plugin.profile.name === 'debugger' || plugin.profile.name === 'udapp'}>
                    <div className='d-flex align-items-center' data-id="movePluginToRight" data-pinnedplugin={`movePluginToRight-${plugin.profile.name}`} onClick={pinPlugin}>
                      <CustomTooltip placement="auto-end" tooltipId="pinnedMsg" tooltipClasses="text-nowrap" tooltipText={<FormattedMessage id="panel.pinnedMsg" />}>
                        <div className="codicon codicon-layout-sidebar-right-dock fs-6 fw-bold lh-1"></div>
                      </CustomTooltip>
                    </div>
                  </RenderIfNot>
                </>
              </RenderIfNot>
            )
          }
        </div>
      </div>
    </header>
  )
}

export default RemixUIPanelHeader
