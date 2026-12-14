import 'mocha/mocha.js'
import type { Host } from './host'

declare const mocha: BrowserMocha & { suite: Mocha.Suite }

/** Run the suites the script declared, if any */
export const setupMocha = (host: Host) => {
  mocha.setup({
    ui: 'bdd',
    timeout: 60000,
    reporter: class {
      constructor (runner: Mocha.Runner) {
        runner.on('suite', (suite) => suite.title && host.log('info', [suite.titlePath().join(' > ')]))
        runner.on('pass', (test) => host.log('info', [`  ✓ ${test.title} (${test.duration} ms)`]))
        runner.on('fail', (test, error: any) => {
          const values = error.expected !== undefined ? `\n    expected: ${error.expected}\n    actual: ${error.actual}` : ''
          host.log('error', [`  ✗ ${test.title}\n    ${error.message}${values}`])
        })
        runner.on('end', () => host.log(runner.stats?.failures ? 'error' : 'info', [`Passed: ${runner.stats?.passes}, failed: ${runner.stats?.failures}, time: ${runner.stats?.duration} ms`]))
      }
    } as any
  })

  return () => new Promise<void>((resolve) => {
    if (!mocha.suite.suites.length && !mocha.suite.tests.length) return resolve()
    mocha.run(() => resolve())
  })
}
