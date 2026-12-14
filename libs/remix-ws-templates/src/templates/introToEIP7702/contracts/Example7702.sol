// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

/**
 * Minimal account implementation for EIP-7702: an EOA which delegates to this contract
 * can send several calls in a single transaction. Only the account itself can use it.
 */
contract Simple7702Account {
    struct Call {
        address target;
        uint256 value;
        bytes data;
    }

    error NotFromSelf(address sender);
    error ExecuteError(uint256 index, bytes error);

    modifier onlySelf() {
        if (msg.sender != address(this)) revert NotFromSelf(msg.sender);
        _;
    }

    function execute(address target, uint256 value, bytes calldata data) external onlySelf {
        _call(0, target, value, data);
    }

    function executeBatch(Call[] calldata calls) external onlySelf {
        for (uint256 i = 0; i < calls.length; i++) {
            _call(i, calls[i].target, calls[i].value, calls[i].data);
        }
    }

    function _call(uint256 index, address target, uint256 value, bytes calldata data) private {
        (bool success, bytes memory result) = target.call{value: value}(data);
        if (!success) revert ExecuteError(index, result);
    }

    receive() external payable {}
}
