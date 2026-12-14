const esbuild = require('esbuild')
const { dependencies } = require('./package.json')

const tests = process.argv.includes('--tests')

esbuild.build({
  absWorkingDir: __dirname,
  entryPoints: tests
    ? ['test/*.test.ts', 'src/lib/nodeNetworkGuard.ts']
    : ['src/main.ts', 'src/preload.ts', 'src/lib/nodeNetworkGuard.ts'],
  outdir: tests ? 'build-test' : 'build',
  bundle: true,
  platform: 'node',
  // `dependencies` holds the packages that bring native binaries, they are shipped as they are
  external: ['electron', ...Object.keys(dependencies)],
  target: ['node20'],
  tsconfig: 'tsconfig.json'
}).catch(() => process.exit(1))
