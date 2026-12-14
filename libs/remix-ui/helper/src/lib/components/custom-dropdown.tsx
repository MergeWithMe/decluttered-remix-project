// The forwardRef is important!!

import React, { Ref } from 'react'
import { useIntl } from 'react-intl'

// Dropdown needs access to the DOM node in order to position the Menu
export const CustomToggle = React.forwardRef(
  (
    {
      children,
      onClick,
      icon,
      className = '',
      useDefaultIcon = true,
      style,
      'data-id': dataId
    }: {
      children: React.ReactNode
      onClick: (e) => void
      icon: string
      className: string
      useDefaultIcon?: boolean
      style?: React.CSSProperties
      'data-id'?: string
    },
    ref: Ref<HTMLButtonElement>
  ) => (
    <button
      ref={ref}
      onClick={(e) => {
        e.preventDefault()
        onClick(e)
      }}
      className={className.replace('dropdown-toggle', '')}
      style={style}
      data-id={dataId}
    >
      <div className="d-flex align-items-center">
        <div className="me-auto text-nowrap text-truncate overflow-hidden font-sm" data-id={`dropdown-content`}>{children}</div>
        {icon ? useDefaultIcon ? (
          <div className="pe-1 ms-1">
            <i className={`${icon} pe-1`}></i>
          </div>
        ) : (
          <div className="pe-1 ms-1">
            <i className={`${icon} pe-1`}></i>
          </div>
        ) : null}

        {useDefaultIcon && (
          <div className="pe-1 ms-1">
            <i className="fad fa-sort-circle"></i>
          </div>
        )}
      </div>
    </button>
  )
)

// forwardRef again here!
// Dropdown needs access to the DOM of the Menu to measure it
export const CustomMenu = React.forwardRef(
  (
    {
      children,
      style,
      'data-id': dataId,
      className,
      'aria-labelledby': labeledBy,
      theme
    }: {
      'children': React.ReactNode
      'style'?: React.CSSProperties
      'data-id'?: string
      'className': string
      'aria-labelledby'?: string
      theme?: string
    },
    ref: Ref<HTMLDivElement>
  ) => {
    const height = window.innerHeight * 0.6
    return (
      <div ref={ref} style={style} className={className} aria-labelledby={labeledBy} data-id={dataId}>
        <ul className={`overflow-auto list-unstyled mb-0`} style={{ maxHeight: height + 'px', backgroundColor: theme === 'dark' ? 'var(--bs-body-bg)' : 'var(--bs-light)' }}>
          {children}
        </ul>
      </div>
    )
  }
)

export const ProxyAddressToggle = React.forwardRef(
  (
    {
      address,
      onClick,
      className = '',
      onChange
    }: {
      address: string
      onClick: (e) => void
      className: string
      onChange: (e: React.ChangeEvent<HTMLInputElement>) => void
    },
    ref: Ref<HTMLDivElement>
  ) => {
    const intl = useIntl()
    return (
      <div
        ref={ref}
        onClick={(e) => {
          e.preventDefault()
          onClick(e)
        }}
        className={'d-flex ' + className.replace('dropdown-toggle', '')}
        data-id="toggleProxyAddressDropdown"
      >
        <input
          onChange={(e) => {
            e.preventDefault()
            onChange(e)
          }}
          className="form-control"
          value={address}
          placeholder={intl.formatMessage({ id: 'udapp.enterProxyAddress' })}
          style={{ backgroundColor: 'var(--bs-body-bg)', color: 'var(--theme-text-color, white)', width: '100%', fontSize: '0.75rem' }}
          data-id="ERC1967AddressInput"
        />
      </div>
    )
  }
)

export const ProxyDropdownMenu = React.forwardRef(
  (
    {
      children,
      style,
      className,
      'aria-labelledby': labeledBy
    }: {
      'children': React.ReactNode
      'style'?: React.CSSProperties
      'className': string
      'aria-labelledby'?: string
    },
    ref: Ref<HTMLDivElement>
  ) => {
    return (
      <div ref={ref} style={style} className={className} aria-labelledby={labeledBy}>
        <ul className="list-unstyled mb-0">{children}</ul>
      </div>
    )
  }
)

export const AddressToggle = React.forwardRef(
  (
    {
      children,
      onClick,
      className = '',
      style = {},
      'data-id': dataId
    }: {
      children: React.ReactNode
      onClick: (e) => void
      className: string
      style?: React.CSSProperties,
      'data-id'?: string
    },
    ref: Ref<HTMLButtonElement>
  ) => (
    <button
      ref={ref}
      onClick={(e) => {
        e.preventDefault()
        onClick(e)
      }}
      className={className.replace('dropdown-toggle', '')}
      style={style}
      data-id={dataId}
    >
      {children}
    </button>
  )
)
