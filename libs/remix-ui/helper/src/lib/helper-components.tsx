import React from 'react'
import { LayoutCompatibilityReport } from '@openzeppelin/upgrades-core/dist/storage/report'
import { FormattedMessage } from 'react-intl'
import type { OverSizeLimit } from '@remix-project/core-plugin'

export const compilerConfigChangedToastMsg = (from: string, value: string) => (
  <div>
    <b>{from}</b> is updating the <b>Solidity compiler configuration</b>.<pre className="text-start">{value}</pre>
  </div>
)

export const compileToastMsg = (from: string, fileName: string) => (
  <div>
    <b>{from}</b> is requiring to compile <b>{fileName}</b>
  </div>
)

export const storageFullMessage = () => (
  <div>
    <i className="fas fa-exclamation-triangle text-danger me-1"></i>
    <span className="fw-bold">
      <span>Cannot save this file due to full LocalStorage. Backup existing files and free up some space.</span>
    </span>
  </div>
)

export const recursivePasteToastMsg = () => <div>File(s) to paste is an ancestor of the destination folder</div>

export const logBuilder = (msg: string) => {
  return <pre>{msg}</pre>
}

export const cancelProxyMsg = () => (
  <div>
    <b>Proxy deployment cancelled.</b>
  </div>
)

export const cancelUpgradeMsg = () => (
  <div>
    <b>Upgrade with proxy cancelled.</b>
  </div>
)

export const deployWithProxyMsg = () => (
  <div>
    <b>Deploy with Proxy</b> will initiate two (2) transactions:
    <ol className="ps-3">
      <li key="impl-contract">Deploying the implementation contract</li>
      <li key="proxy-contract">Deploying an ERC1967 proxy contract</li>
    </ol>
  </div>
)

export const upgradeWithProxyMsg = () => (
  <div>
    <b>Upgrade with Proxy</b> will initiate two (2) transactions:
    <ol className="ps-3">
      <li key="new-impl-contract">Deploying the new implementation contract</li>
      <li key="update-proxy-contract">Updating the proxy contract with the address of the new implementation contract</li>
    </ol>
  </div>
)

export const unavailableProxyLayoutMsg = () => (
  <div>
    <p>
      The previous contract implementation is NOT available for an upgrade comparison
      <br /> A new storage layout will be saved for future upgrades.
    </p>
  </div>
)

export const upgradeReportMsg = (report: LayoutCompatibilityReport) => (
  <div>
    <div className="py-2 ms-2 mb-1 align-self-end mb-2 d-flex">
      <span className="align-self-center ps-4 mt-1">
        <i className="pe-2 text-warning far fa-exclamation-triangle" aria-hidden="true" style={{ fontSize: 'xxx-large', fontWeight: 'lighter' }}></i>
      </span>
      <div className="d-flex flex-column">
        <span className="ps-4 mt-1">The storage layout of new implementation is NOT</span>
        <span className="ps-4 mt-1">compatible with the previous implementation.</span>
        <span className="ps-4 mt-1">Your contract's storage may be partially or fully erased!</span>
      </div>
    </div>
    <div className="ps-4 text-danger">{report.explain()}</div>
  </div>
)

export function RenderIf({ condition, children }: { condition: boolean, children: JSX.Element }) {
  return condition ? children : null
}

export function RenderIfNot({ condition, children }: { condition: boolean, children: JSX.Element }) {
  return condition ? null : children
}

export const isOverSizePrompt = (values: OverSizeLimit) => {
  return (
    <div>
      {values.overSizeEip170 && (
        <div>
          <FormattedMessage
            id="udapp.isOverSizePromptEip170"
            values={{
              br: <br />,
              a: 'eip-170',
            }}
          />
        </div>
      )}
      {values.overSizeEip3860 && (
        <div>
          <FormattedMessage
            id="udapp.isOverSizePromptEip3860"
            values={{
              br: <br />,
              a: 'eip-3860',
            }}
          />
        </div>
      )}
    </div>
  )
}

export const checkSumWarning = () => (
  <span className="text-start">
    <FormattedMessage
      id="udapp.checkSumWarning"
      values={{
        br: <br />,
        a: 'EIP-55',
      }}
    />
  </span>
)
