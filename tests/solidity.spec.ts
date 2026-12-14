import { expect, test } from './ide'

const COUNTER = `// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

contract Counter {
    uint256 public count;

    function add(uint256 amount) external {
        require(amount > 0, "nothing to add");
        count += amount;
    }
}
`

const TOKEN = `// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import {ERC20} from "@openzeppelin/contracts/token/ERC20/ERC20.sol";
import "@openzeppelin/contracts@4.9.6/utils/Strings.sol";

contract Token is ERC20("Token", "TKN") {
    constructor() {
        _mint(msg.sender, 1000);
    }
}
`

test('compiles, deploys and calls a contract', async ({ ide, page }) => {
  await ide.open()
  await ide.addFile('contracts/Counter.sol', COUNTER)
  await ide.compile()
  await expect(ide.id('compiledContracts')).toContainText('Counter')
  await ide.deploy('Counter')
  await ide.id('udappDeployedContractsTab').click()
  await expect(ide.id('deployedContractItem-0')).toContainText('COUNTER', { ignoreCase: true })
  await ide.id('input-0-0-0').fill('5')
  await ide.id('btnExecute-0-0').click()
  await expect(ide.terminal).toContainText('Counter.add(uint256)')
  await ide.id('btnExecute-0-1').click()
  await expect(page.locator('[data-id="deployedContractItem-0-function-1"]')).toContainText('5')
})

test('compiles with bundled packages, also in a given version', async ({ ide }) => {
  await ide.open()
  await ide.addFile('contracts/Token.sol', TOKEN)
  await ide.compile()
  await expect(ide.id('compiledContracts')).toContainText('Token')
  expect(await ide.call('fileManager', 'exists', '.deps/npm/@openzeppelin/contracts@4.9.6/utils/Strings.sol')).toBe(true)
})

for (const path of ['some-package/Missing.sol', 'https://github.com/OpenZeppelin/openzeppelin-contracts/blob/master/contracts/token/ERC20/ERC20.sol']) {
  test(`explains that ${path} cannot be imported`, async ({ ide }) => {
    await ide.open()
    await ide.addFile('contracts/Missing.sol', `pragma solidity ^0.8.20;\nimport "${path}";\n`)
    await ide.compile()
    await expect(ide.id('compiledErrors')).toContainText(`cannot import "${path}"`)
  })
}

test('switches to every kind of bundled compiler', async ({ ide, page }) => {
  await ide.open()
  await ide.showPanel('solidity')
  for (const version of ['0.4.26', '0.5.17', '0.8.0', '0.8.39', '0.9.0']) {
    await ide.id('versionSelector').click()
    await ide.id('versionSelectorSearch').fill(version)
    await page.locator(`[data-id^="dropdown-item-soljson-v${version}+"]`).click()
    await expect(page.locator(`[data-id="compilerloaded"][data-version*="v${version}+"]`)).toBeAttached()
  }
})

test('debugs a transaction', async ({ ide }) => {
  await ide.open()
  await ide.addFile('contracts/Counter.sol', COUNTER)
  await ide.compile()
  await expect(ide.id('compiledContracts')).toContainText('Counter')
  await ide.deploy('Counter')
  await ide.id('udappDeployedContractsTab').click()
  await ide.id('input-0-0-0').fill('5')
  await ide.id('btnExecute-0-0').click()
  await expect(ide.terminal).toContainText('Counter.add(uint256)')
  await ide.terminal.getByText('Debug').last().click()
  await expect(ide.id('callTraceHeader')).toContainText('Step')
})
