import VerticalIconsContextMenu from '../vertical-icons-context-menu'
// eslint-disable-next-line no-use-before-define
import React, { SyntheticEvent, useEffect, useReducer, useRef, useState } from 'react'
import { useIntl } from 'react-intl'
import Badge from './Badge'
import { iconBadgeReducer, IconBadgeReducerAction } from '../reducers/iconBadgeReducer'
import { Plugin } from '@remixproject/engine'
import { IconRecord } from '../types'
import { CustomTooltip } from '@remix-ui/helper'
import { iconGlyphs } from './icon-glyphs'

export interface IconStatus {
  key: string | number
  title: string
  type: 'danger' | 'error' | 'success' | 'info' | 'warning'
  pluginName?: string
}

export interface BadgeStatus extends IconStatus {
  text: string | number
}

interface IconProps {
  verticalIconPlugin: Plugin
  iconRecord: IconRecord
  contextMenuAction: (evt: any, profileName: string) => void
  theme: string
  showLabel?: boolean
  rightPanelHidden?: boolean
  leftPanelHidden?: boolean
}

// short, single-word labels for the fixed/required icon rail — full names are too wide for the column
const shortLabels: Record<string, string> = {
  filePanel: 'Files',
  search: 'Search',
  solidity: 'Compile',
  udapp: 'Deploy',
  debugger: 'Debug'
}

const initialState = {
  text: '',
  key: '',
  title: '',
  type: null,
  pluginName: ''
}

const Icon = ({ iconRecord, verticalIconPlugin, contextMenuAction, theme, showLabel, rightPanelHidden, leftPanelHidden }: IconProps) => {
  const intl = useIntl()
  const { displayName, name, icon, description } = iconRecord.profile
  const [title] = useState(() => {
    const temp = name ? intl.formatMessage({ id: `${name}.displayName`, defaultMessage: displayName || name }) : null
    // @ts-ignore
    return temp.replace(/^\w/, (word: string) => word.toUpperCase())
  })
  const label = shortLabels[name] || title.split(' ')[0]
  const tooltipContent = (
    <div>
      <div className="fw-bold">{title}</div>
      {description ? <div className="small text-secondary">{description}</div> : null}
    </div>
  )
  // @ts-ignore
  const [badgeStatus, dispatchStatusUpdate] = useReducer(iconBadgeReducer, initialState)
  // @ts-ignore
  const [pageX, setPageX] = useState<number>(null)
  // @ts-ignore
  const [pageY, setPageY] = useState<number>(null)
  const [showContext, setShowContext] = useState(false)
  const iconRef = useRef<any>(null)

  const handleContextMenu = (e: SyntheticEvent & PointerEvent) => {
    if (!iconRecord.canbeDeactivated) return
    setShowContext(false)
    setPageX(e.pageX)
    setPageY(e.pageY)
    setShowContext(true)
  }
  function closeContextMenu() {
    setShowContext(false)
  }

  useEffect(() => {
    verticalIconPlugin.on(name, 'statusChanged', (iconStatus: IconStatus) => {
      iconStatus.pluginName = name
      const action: IconBadgeReducerAction = {
        type: name,
        payload: { status: iconStatus, verticalIconPlugin: verticalIconPlugin }
      }
      //@ts-ignore
      dispatchStatusUpdate(action)
    })
    return () => {
      verticalIconPlugin.off(name, 'statusChanged')
    }
  }, [])

  // "active"/"pinned" only track which plugin was last focused/assigned to a panel, not
  // whether that panel is actually visible right now — closing a panel via its own icon
  // shouldn't leave a stale highlight behind.
  const isSidePanelActive = iconRecord.active && !leftPanelHidden
  const isRightActive = iconRecord.pinned && !rightPanelHidden
  const isHighlighted = isSidePanelActive || isRightActive
  const stylePC = isHighlighted ? 'flex-start' : 'center'
  return (
    <>
      <div className={`d-flex remixui_icon_row ${showLabel ? 'remixui_icon_row--compact' : 'py-1'} ${isHighlighted ? 'remixui_icon_row--active' : ''}`} style={{ width: 'auto', placeContent: stylePC }}>
        <div
          className="pt-1"
          style={{ width: "6px", position: 'relative', borderRadius: '1000px', backgroundColor: isSidePanelActive ? 'var(--custom-primary)' : 'transparent' }}
        ></div>
        <CustomTooltip
          placement="right"
          tooltipText={tooltipContent}
          delay={{ show: 1000, hide: 0 }}
        >
          <div
            className={`remixui_icon m-0 py-1 ${showLabel ? 'remixui_icon_labeled' : ''} ${isHighlighted ? 'remixui_icon--active' : ''}`}
            onClick={() => {
              if (iconRecord.pinned) {
                verticalIconPlugin.call('rightSidePanel', 'highlight')
              } else {
                (verticalIconPlugin as any).toggle(name)
              }
            }}
            {...{ plugin: name }}
            onContextMenu={(e: any) => {
              e.preventDefault()
              e.stopPropagation()
              handleContextMenu(e)
            }}
            data-id={`verticalIconsKind${name}`}
            id={`verticalIconsKind${name}`}
            ref={iconRef}
          >
            {iconGlyphs[name] ? (
              React.cloneElement(iconGlyphs[name], { 'data-id': iconRecord.active ? 'selected' : '', 'aria-label': name })
            ) : (
              <img
                data-id={iconRecord.active ? `selected` : ''}
                className={`${theme === 'dark' ? 'invert' : ''} ${theme} remixui_image ${iconRecord.active || iconRecord.pinned ? `selected-${theme}-${name}` : ''}`}
                src={icon}
                alt={name}
              />
            )}
            <Badge badgeStatus={badgeStatus} />
            {showLabel ? <div className="remixui_icon_label">{label}</div> : null}
          </div>
        </CustomTooltip>
        {showContext ? (
          <VerticalIconsContextMenu
            pageX={pageX}
            pageY={pageY}
            profileName={name}
            hideContextMenu={closeContextMenu}
            contextMenuAction={contextMenuAction}
          />
        ) : null}
        <div
          className="pt-1"
          style={{ width: "6px", position: 'relative', borderRadius: '1000px', marginLeft: 'auto', backgroundColor: isRightActive ? 'var(--custom-primary)' : 'transparent' }}
        ></div>
      </div>
    </>
  )
}

export default Icon
