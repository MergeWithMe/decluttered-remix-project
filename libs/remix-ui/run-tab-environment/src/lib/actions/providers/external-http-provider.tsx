import React from 'react' // eslint-disable-line
import * as packageJson from '../../../../../../../package.json'
import { FormattedMessage } from 'react-intl'
import { AbstractProvider } from './abstract-provider'

const profile = {
  name: 'basic-http-provider',
  displayName: 'Local HTTP node',
  kind: 'provider',
  description: 'JSON-RPC node on this machine or in the private network',
  methods: ['sendAsync', 'init'],
  version: packageJson.version
}

export class ExternalHttpProvider extends AbstractProvider {
  constructor(blockchain) {
    super(profile, blockchain, 'http://127.0.0.1:8545')
  }

  body(): JSX.Element {
    return (
      <div className="pe-1">
        <FormattedMessage id="udapp.localNodeText1" />
        <div className="border p-1 mt-2 mb-3">geth --http --http.corsdomain="{window.origin}" --http.api web3,eth,debug,net --dev</div>
        <FormattedMessage id="udapp.localNodeText2" />
        <label className='pt-4 mb-0'>
          <FormattedMessage id="udapp.localNodeEndpoint" />
        </label>
      </div>
    )
  }
}
