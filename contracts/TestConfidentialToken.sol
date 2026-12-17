// SPDX-License-Identifier: BSD-3-Clause-Clear
pragma solidity ^0.8.24;
import {FHE, euint64} from "@fhevm/solidity/lib/FHE.sol";
import {ZamaMultiChainConfig} from "@fhevm/solidity/config/ZamaConfig.sol";

/// @dev Test-only operator stub. It does not hold or transfer funds.
contract TestConfidentialToken is ZamaMultiChainConfig {
    address public operator;
    uint256 public calls;
    bool public returnZero;
    function setReturnZero(bool value) external { returnZero = value; }
    function setOperator(address who) external { operator = who; }
    function confidentialTransferFrom(address, address, euint64 amount) external returns (euint64) {
        require(msg.sender == operator, "operator required");
        calls++;
        if (returnZero) amount = FHE.asEuint64(0);
        FHE.allowThis(amount);
        FHE.allow(amount, msg.sender);
        return amount;
    }
}
