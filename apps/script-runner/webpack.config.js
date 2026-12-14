const { composePlugins, withNx } = require('@nrwl/webpack')
const webpack = require('webpack')
const TerserPlugin = require('terser-webpack-plugin')

module.exports = composePlugins(withNx(), (config) => {
  config.resolve.fallback = {
    ...config.resolve.fallback,
    assert: require.resolve('assert/'),
    buffer: require.resolve('buffer/'),
    crypto: require.resolve('crypto-browserify'),
    http: false,
    https: false,
    os: require.resolve('os-browserify/browser'),
    path: require.resolve('path-browserify'),
    stream: require.resolve('stream-browserify'),
    url: require.resolve('url/'),
    util: require.resolve('util/'),
    child_process: false,
    fs: false,
    inspector: false,
    module: false,
    net: false,
    perf_hooks: false,
    tls: false,
    worker_threads: false
  }

  // hosted RPC endpoints, not available in this app
  config.resolve.alias = { ...config.resolve.alias, 'web3-rpc-providers': false }

  config.output.publicPath = ''

  config.plugins.push(
    new webpack.ProvidePlugin({
      Buffer: ['buffer', 'Buffer'],
      process: 'process/browser'
    })
  )

  // typescript and mocha contain optional, dynamic requires for node
  config.module.rules.push({ test: /node_modules\/(typescript|mocha)\//, parser: { exprContextCritical: false, unknownContextCritical: false } })

  config.optimization.minimize = true
  config.optimization.minimizer = [new TerserPlugin({ parallel: true, terserOptions: { ecma: 2020, format: { comments: false } }, extractComments: false })]

  return config
})
