'use strict'
import tape from 'tape'
import { findBundledContract, toSourceName } from '../src/lib/compiler-content-imports'

const bundle = {
  '@openzeppelin/contracts': {
    '3.4.2': ['token/ERC20/ERC20.sol'],
    '4.9.6': ['token/ERC20/ERC20.sol', 'security/Pausable.sol'],
    '5.0.2': ['token/ERC20/ERC20.sol', 'utils/Pausable.sol']
  },
  hardhat: { '2.14.0': ['console.sol']}
}

tape('findBundledContract', (t) => {
  t.test('should use the newest version by default', (st) => {
    st.equal(findBundledContract(bundle, '@openzeppelin/contracts/token/ERC20/ERC20.sol'), '@openzeppelin/contracts@5.0.2/token/ERC20/ERC20.sol')
    st.equal(findBundledContract(bundle, 'hardhat/console.sol'), 'hardhat@2.14.0/console.sol')
    st.equal(findBundledContract(bundle, 'node_modules/hardhat/console.sol'), 'hardhat@2.14.0/console.sol')
    st.end()
  })

  t.test('should use the version of the import path, then the one of the workspace', (st) => {
    const dependencies = { '@openzeppelin/contracts': '^4.8.0' }
    st.equal(findBundledContract(bundle, '@openzeppelin/contracts/security/Pausable.sol', dependencies), '@openzeppelin/contracts@4.9.6/security/Pausable.sol')
    st.equal(findBundledContract(bundle, '@openzeppelin/contracts@3.4/token/ERC20/ERC20.sol', dependencies), '@openzeppelin/contracts@3.4.2/token/ERC20/ERC20.sol')
    st.equal(findBundledContract(bundle, '@openzeppelin/contracts@latest/utils/Pausable.sol', dependencies), '@openzeppelin/contracts@5.0.2/utils/Pausable.sol')
    st.end()
  })

  t.test('should not find unknown packages and files', (st) => {
    st.equal(findBundledContract(bundle, 'contracts/Token.sol'), null)
    st.equal(findBundledContract(bundle, 'constructor/Token.sol'), null)
    st.equal(findBundledContract(bundle, 'Token.sol'), null)
    st.equal(findBundledContract(bundle, '@openzeppelin/contracts/security/Pausable.sol'), null)
    st.end()
  })

  t.test('should name the bundled versions if the requested one is missing', (st) => {
    st.throws(() => findBundledContract(bundle, '@openzeppelin/contracts@2.5.0/token/ERC20/ERC20.sol'), /2\.5\.0 is not bundled, only 5\.0\.2, 4\.9\.6, 3\.4\.2/)
    st.end()
  })
})

tape('toSourceName', (t) => {
  t.test('should resolve relative imports', (st) => {
    st.equal(toSourceName('contracts/a/A.sol', './B.sol'), 'contracts/a/B.sol')
    st.equal(toSourceName('contracts/a/A.sol', '../lib/./C.sol'), 'contracts/lib/C.sol')
    st.equal(toSourceName('A.sol', './B.sol'), 'B.sol')
    st.end()
  })

  t.test('should apply the longest matching remapping', (st) => {
    const remappings = ['oz/=lib/openzeppelin/', 'oz/token/=lib/token/', 'other/:oz/=lib/other/']
    st.equal(toSourceName('contracts/A.sol', 'oz/access/Ownable.sol', remappings), 'lib/openzeppelin/access/Ownable.sol')
    st.equal(toSourceName('contracts/A.sol', 'oz/token/ERC20.sol', remappings), 'lib/token/ERC20.sol')
    st.equal(toSourceName('other/A.sol', 'oz/token/ERC20.sol', remappings), 'lib/other/token/ERC20.sol')
    st.equal(toSourceName('contracts/A.sol', 'hardhat/console.sol', remappings), 'hardhat/console.sol')
    st.end()
  })
})
