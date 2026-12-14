import React, { useEffect, useRef } from 'react'
import { FormattedMessage } from 'react-intl'

export interface VerticalIconsContextMenuProps {
  pageX: number
  pageY: number
  profileName: string
  hideContextMenu: () => void
  contextMenuAction: (evt: any, profileName: string) => void
}

const VerticalIconsContextMenu = (props: VerticalIconsContextMenuProps) => {
  const menuRef = useRef<HTMLDivElement>(null)
  ClickOutside(menuRef, props.hideContextMenu)
  useEffect(() => {
    menuRef.current?.focus()
  }, [])

  return (
    <div
      id="menuItemsContainer"
      className="p-2 text-start remixui_verticalIconContextcontainer bg-light shadow border"
      style={{
        left: props.pageX,
        top: props.pageY
      }}
      ref={menuRef}
      tabIndex={1}
    >
      <ul id="menuitems">
        <li
          id="menuitemdeactivate"
          onClick={(evt) => {
            props.contextMenuAction(evt, props.profileName)
            props.hideContextMenu()
          }}
          className="remixui_liitem"
        >
          <FormattedMessage id="pluginManager.deactivate" />
        </li>
      </ul>
    </div>
  )
}

function ClickOutside(ref: React.RefObject<HTMLElement>, hideFn: () => void) {
  useEffect(() => {
    function handleClickOutside(event: any) {
      if (ref.current && !ref.current.contains(event.target)) {
        hideFn()
      }
    }
    document.addEventListener('mousedown', handleClickOutside)
    return () => {
      document.removeEventListener('mousedown', handleClickOutside)
    }
  }, [ref])
}

export default VerticalIconsContextMenu
