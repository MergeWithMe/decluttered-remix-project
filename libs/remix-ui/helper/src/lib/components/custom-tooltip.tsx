import React from 'react'
import { OverlayTrigger, Popover } from 'react-bootstrap'
import { CustomTooltipType } from '../../types/customtooltip'
import '../css/helper.css'

export function CustomTooltip({ children, placement, tooltipId, tooltipClasses, tooltipText, tooltipTextClasses, delay, hide, show }: CustomTooltipType) {
  if (typeof tooltipText !== 'string') {
    tooltipText = React.cloneElement(tooltipText, {
      className: ' text-wrap p-1 px-2 '
    })
  }

  if (hide) {
    return <>{children}</>
  }

  return (
    <OverlayTrigger
      show={show}
      trigger={undefined}
      placement={placement}
      overlay={
        <Popover id={`popover-positioned-${placement}`} className="remixui-tooltip-popover" style={{ zIndex: 10000 }}>
          <Popover.Body
            id={!tooltipId ? (typeof tooltipText === 'string' ? `${tooltipText}Tooltip` : undefined) : tooltipId}
            style={{ minWidth: 'fit-content' }}
            className={`text-wrap p-1 px-2 w-100 ${tooltipClasses || ''}`}
          >
            {typeof tooltipText === 'string' ? <span className={'text-wrap p-1 px-2 ' + tooltipTextClasses}>{tooltipText}</span> : tooltipText}
          </Popover.Body>
        </Popover>
      }>
      {children}
    </OverlayTrigger>
  )
}
