import { spawnSync } from 'child_process'
import { resolve } from 'path'
import { expect } from 'chai';

describe('testRunner: remix-tests CLI', function(){
  this.timeout(120000)

  const run = (...args: string[]) => spawnSync(process.execPath, ['-r', 'tsconfig-paths/register', '-r', 'ts-node/register/transpile-only', resolve(__dirname, '../src/run.ts'), ...args])

  describe('test various CLI options', function() {
    it('remix-tests version', () => {
      const res = run('-V')
      // eslint-disable-next-line @typescript-eslint/no-var-requires
      expect(res.stdout.toString().trim()).to.equal(require('../package.json').version, `actual value: ${res.stdout.toString()}`)
    })

    it('remix-tests help', () => {
      const res = run('-h')
      console.log(res.stdout.toString())
      const expectedHelp = `Usage: remix-tests [options] [command] <file_path>

Arguments:
  file_path                   path to test file or directory

Options:
  -V, --version               output the version number
  -c, --compiler <string>     set compiler version (e.g: 0.6.1, 0.7.1 etc)
  -e, --evm <string>          set EVM version (e.g: petersburg, istanbul etc)
  -o, --optimize <bool>       enable/disable optimization
  -r, --runs <number>         set runs (e.g: 150, 250 etc)
  -v, --verbose <level>       set verbosity level (0 to 5)
  -f, --fork <string>         set hard fork (e.g: istanbul, berlin etc.)
  -n, --nodeUrl <string>      set node url of a local node to fork from (e.g:
                              http://127.0.0.1:8545)
  -b, --blockNumber <string>  set block number (e.g: 123456)
  -k, --killProcess <bool>    kill process when tests fail
  -h, --help                  display help for command

Commands:
  version                     output the version number
  help                        output usage information`
      expect(res.stdout.toString().trim()).to.equal(expectedHelp)
    })

    it('remix-tests running a test file', function() {
      const res = run(resolve(__dirname + '/examples_0/assert_ok_test.sol'))
      // match initial lines
      console.log(res.stdout.toString())
      expect(res.stdout.toString().trim()).to.match(/:: Running tests using remix-tests ::/)
      // expect(res.stdout.toString().trim()).to.match(/creation of library remix_tests.sol:Assert pending.../)
      // match test result
      expect(res.stdout.toString().trim()).to.match(/AssertOkTest/)
      expect(res.stdout.toString().trim()).to.match(/AssertOkTest okPassTest/) // check if console.log is printed
      expect(res.stdout.toString().trim()).to.match(/Ok pass test/)
      expect(res.stdout.toString().trim()).to.match(/AssertOkTest okFailTest/) // check if console.log is printed
      expect(res.stdout.toString().trim()).to.match(/Ok fail test/)
      // match fail test details
      expect(res.stdout.toString().trim()).to.match(/Expected value should be ok to: true/)
      expect(res.stdout.toString().trim()).to.match(/Received: false/)
      expect(res.stdout.toString().trim()).to.match(/Message: okFailTest fails/)

    })

    it('remix-tests running a test file with custom compiler version', () => {
      const res = run('--compiler', '0.7.6', resolve(__dirname + '/examples_0/assert_ok_test.sol'))
      // match initial lines
      expect(res.stdout.toString().trim()).to.contain('Compiler version set to 0.7.6')
      expect(res.stdout.toString().trim()).to.match(/:: Running tests using remix-tests ::/)
      // expect(res.stdout.toString().trim()).to.match(/creation of library remix_tests.sol:Assert pending.../)
      // match test result
      expect(res.stdout.toString().trim()).to.match(/Ok pass test/)
      expect(res.stdout.toString().trim()).to.match(/Ok fail test/)
      // match fail test details
      expect(res.stdout.toString().trim()).to.match(/Message: okFailTest fails/)
    })

    it('remix-tests running a test file with unavailable custom compiler version (should fail)', () => {
      const res = run('--compiler', '1.10.4', resolve(__dirname + '/examples_0/assert_ok_test.sol'))
      // match initial lines
      expect(res.stdout.toString().trim()).to.contain('Compiler 1.10.4 is not bundled')
    })

    it('remix-tests refuses to fork from a node outside the local network', () => {
      const res = run('--nodeUrl', 'https://mainnet.infura.io/v3/key', resolve(__dirname + '/examples_0/assert_ok_test.sol'))
      expect(res.status).to.equal(1)
      expect(res.stdout.toString()).to.contain('Only local nodes are allowed')
    })

    it('remix-tests running a test file with custom EVM', () => {
      const res = run('--evm', 'petersburg', resolve(__dirname + '/examples_0/assert_ok_test.sol'))
      // match initial lines
      expect(res.stdout.toString().trim()).to.contain('EVM set to petersburg')
      expect(res.stdout.toString().trim()).to.match(/:: Running tests using remix-tests ::/)
      // expect(res.stdout.toString().trim()).to.match(/creation of library remix_tests.sol:Assert pending.../)
      // match test result
      expect(res.stdout.toString().trim()).to.match(/Ok pass test/)
      expect(res.stdout.toString().trim()).to.match(/Ok fail test/)
      // match fail test details
      expect(res.stdout.toString().trim()).to.match(/Message: okFailTest fails/)
    })

    it('remix-tests running a test file by enabling optimization', () => {
      const res = run('--optimize', 'true', resolve(__dirname + '/examples_0/assert_ok_test.sol'))
      // match initial lines
      expect(res.stdout.toString().trim().includes('Optimization is enabled'))
      expect(res.stdout.toString().trim()).to.match(/:: Running tests using remix-tests ::/)
      // expect(res.stdout.toString().trim()).to.match(/creation of library remix_tests.sol:Assert pending.../)
      // match test result
      expect(res.stdout.toString().trim()).to.match(/Ok pass test/)
      expect(res.stdout.toString().trim()).to.match(/Ok fail test/)
      // match fail test details
      expect(res.stdout.toString().trim()).to.match(/Message: okFailTest fails/)
    })

    it('remix-tests running a test file by enabling optimization and setting runs', () => {
      const res = run('--optimize', 'true', '--runs', '300', resolve(__dirname + '/examples_0/assert_ok_test.sol'))
      // match initial lines
      expect(res.stdout.toString().trim()).to.contain('Optimization is enabled')
      expect(res.stdout.toString().trim()).to.contain('Runs set to 300')
      expect(res.stdout.toString().trim()).to.match(/:: Running tests using remix-tests ::/)
      // expect(res.stdout.toString().trim()).to.match(/creation of library remix_tests.sol:Assert pending.../)
      // match test result
      expect(res.stdout.toString().trim()).to.match(/Ok pass test/)
      expect(res.stdout.toString().trim()).to.match(/Ok fail test/)
      // match fail test details
      expect(res.stdout.toString().trim()).to.match(/Message: okFailTest fails/)
    })

    it('remix-tests running a test file without enabling optimization and setting runs (should fail)', () => {
      const res = run('--runs', '300', resolve(__dirname + '/examples_0/assert_ok_test.sol'))
      // match initial lines
      expect(res.stdout.toString().trim()).to.contain('Optimization should be enabled for runs')
    })

    it('remix-tests running a test file with all options', () => {
      const res = run('--compiler', '0.8.20', '--evm', 'istanbul', '--optimize', 'true', '--runs', '250', resolve(__dirname + '/examples_0/assert_ok_test.sol'))
      // match initial lines
      expect(res.stdout.toString().trim()).to.contain('Compiler version set to 0.8.20')
      expect(res.stdout.toString().trim()).to.contain('EVM set to istanbul')
      expect(res.stdout.toString().trim()).to.contain('Optimization is enabled')
      expect(res.stdout.toString().trim()).to.contain('Runs set to 250')
      expect(res.stdout.toString().trim()).to.match(/:: Running tests using remix-tests ::/)
      // expect(res.stdout.toString().trim()).to.match(/creation of library remix_tests.sol:Assert pending.../)
      // match test result
      expect(res.stdout.toString().trim()).to.match(/Ok pass test/)
      expect(res.stdout.toString().trim()).to.match(/Ok fail test/)
      // match fail test details
      expect(res.stdout.toString().trim()).to.match(/Message: okFailTest fails/)
    })

  })
})
