const {composePlugins, withNx} = require('@nrwl/webpack')
const {withReact} = require('@nrwl/react')
const webpack = require('webpack')
const CopyPlugin = require('copy-webpack-plugin')
const version = require('../../package.json').version
const fs = require('fs')
const TerserPlugin = require('terser-webpack-plugin')
const CssMinimizerPlugin = require('css-minimizer-webpack-plugin')
const path = require('path')
const { BundleAnalyzerPlugin } = require('webpack-bundle-analyzer')
const { BundledPackagesPlugin } = require('./webpack/bundled-packages')
const { VENDOR, COMPILER_MANIFEST, readJson, listArtifacts, isOnDisk } = require('../../scripts/fetch-vendor')

const versionData = {
  version: version,
  timestamp: Date.now(),
  mode: process.env.NODE_ENV === 'production' ? 'production' : 'development'
}

const minifierParallel = (() => {
  const configuredParallel = Number(process.env.MINIFIER_PARALLEL)
  if (Number.isInteger(configuredParallel) && configuredParallel > 0) return configuredParallel
  return process.env.CI ? 2 : true
})()

// The compilers and Solidity packages are vendored, never downloaded: a build without them must fail.
const missingArtifacts = listArtifacts().filter((artifact) => !isOnDisk(artifact))
if (missingArtifacts.length) {
  throw new Error(`Missing or damaged in vendor: ${missingArtifacts.map(({ file }) => file).join(', ')}. Run "yarn vendor:fetch" once.`)
}

// Emit version.json as part of the build instead of writing to source
class EmitVersionJsonPlugin {
  apply(compiler) {
    compiler.hooks.thisCompilation.tap('EmitVersionJsonPlugin', (compilation) => {
      const json = JSON.stringify(versionData)
      const RawSource = compiler.webpack && compiler.webpack.sources && compiler.webpack.sources.RawSource
      if (RawSource) {
        compilation.emitAsset('assets/version.json', new RawSource(json))
      }
    })
  }
}

const project = fs.readFileSync(__dirname + '/project.json', 'utf8')

const implicitDependencies = JSON.parse(project).implicitDependencies

const pluginPatterns = implicitDependencies.map((dep) => ({
  from: path.join(__dirname, `/../../dist/apps/${dep}`),
  to: `plugins/${dep}`
}))

// Nx plugins for webpack.
module.exports = composePlugins(withNx(), withReact(), (config) => {
  // Update the webpack config as needed here.
  // e.g. `config.plugins.push(new MyPlugin())`

  // add fallback for node modules
  config.resolve.fallback = {
    ...config.resolve.fallback,
    crypto: require.resolve('crypto-browserify'),
    stream: require.resolve('stream-browserify'),
    path: require.resolve('path-browserify'),
    http: require.resolve('stream-http'),
    https: require.resolve('https-browserify'),
    constants: require.resolve('constants-browserify'),
    os: require.resolve('os-browserify/browser'),
    timers: false,
    zlib: require.resolve('browserify-zlib'),
    'assert/strict': require.resolve('assert/'),
    async_hooks: false,
    fs: path.resolve(__dirname, 'src/fs-shim.js'),
    module: false,
    tls: false,
    net: false,
    http2: false,
    dns: false,
    readline: false,
    child_process: false,
    buffer: require.resolve('buffer/'),
    vm: require.resolve('vm-browserify')
  }

  // add externals
  config.externals = {
    ...config.externals,
    solc: 'solc',
    // Do not bundle Monaco: it's copied as static assets and loaded by @monaco-editor/react
    'monaco-editor': 'monaco'
  }

  // Prefer browser/Esm entry points where available
  config.resolve.mainFields = ['browser', 'module', 'main']

  config.resolve.aliasFields = ['browser']

  config.resolve.alias = {
    ...config.resolve.alias,
    // Avoid bundling server-only deps or optional node paths
    ws: false,
    express: false,
    'express-ws': false,
    // would connect web3 scripts to hosted nodes
    'web3-rpc-providers': false,
    'async-limiter': false,
    'os': path.resolve(__dirname, '../../node_modules/os-browserify/browser.js')
  }


  // add public path
  if(process.env.NX_DESKTOP_FROM_DIST){
    config.output.publicPath = './'
  }else{
    config.output.publicPath = '/'
  }

  // set deterministic filenames for better caching
  config.output.filename = `[name].[contenthash].js`
  config.output.chunkFilename = `[name].[contenthash].js`

  // add copy & provide plugin
  config.plugins.push(
    new CopyPlugin({
      patterns: [
        {
          from: '../../node_modules/monaco-editor/min/vs',
          to: 'assets/js/monaco-editor/min/vs'
        },
        ...readJson(COMPILER_MANIFEST).builds.map((build) => ({ from: path.join(VENDOR, 'solc', build.path), to: 'assets/js/soljson/[name][ext]', info: { minimized: true } })),
        { from: COMPILER_MANIFEST, to: 'assets/js/soljson/list.json' },
        ...pluginPatterns
      ]
    }),
    new BundledPackagesPlugin(),
    new EmitVersionJsonPlugin(),
    new webpack.ProvidePlugin({
      Buffer: ['buffer', 'Buffer'],
      url: ['url', 'URL'],
      process: 'process/browser'
    })
  )

  // Optional: generate static bundle analysis when ANALYZE env var is set
  if (process.env.ANALYZE) {
    config.plugins.push(
      new BundleAnalyzerPlugin({
        analyzerMode: 'static',
        openAnalyzer: false,
        reportFilename: 'bundle-report.html',
        generateStatsFile: true,
        statsFilename: 'bundle-stats.json',
      })
    )
  }

  config.plugins.push(
    new webpack.DefinePlugin({
      'process.env.NODE_ENV': JSON.stringify(process.env.NODE_ENV || 'development'),
      'process.version': JSON.stringify('v18.0.0'),
      'process.versions': JSON.stringify({ node: '18.0.0' })
    })
  )

  // prettier-plugin-solidity reads its WASM parser with node:fs, the shim fetches it from the app itself
  config.plugins.push(new webpack.NormalModuleReplacementPlugin(/^node:fs\/promises$/, path.resolve(__dirname, 'src/fs-shim.js')))

  // source-map loader
  config.module.rules.push({
    test: /\.js$/,
    use: ['source-map-loader'],
    enforce: 'pre'
  })

  config.ignoreWarnings = [/Failed to parse source map/, /require function/] // ignore source-map-loader warnings & AST warnings

  // set minimizer
  config.optimization.minimizer = [
    new TerserPlugin({
      parallel: minifierParallel,
      terserOptions: {
        ecma: 2015,
        compress: false,
        mangle: false,
        format: {
          comments: false
        }
      },
      extractComments: false
    }),
    new CssMinimizerPlugin({
      parallel: minifierParallel
    })
  ]

  // minify code
  if(process.env.NX_DESKTOP_FROM_DIST)
    config.optimization.minimize = true

  config.watchOptions = {
    ignored: /node_modules/,
    aggregateTimeout: 300,
    poll: false
  }

  // Reduce memory usage in development by using cheaper source maps
  if (config.mode === 'development') {
    config.devtool = 'eval-cheap-module-source-map'
    // Disable caching if memory is an issue (trade-off: slower rebuilds)
    // config.cache = false
  }

  // loopback only, see scripts/serve-local.js for the standalone server
  config.devServer = {
    ...config.devServer,
    host: '127.0.0.1',
    allowedHosts: ['localhost', '127.0.0.1']
  }

  return config;
});
