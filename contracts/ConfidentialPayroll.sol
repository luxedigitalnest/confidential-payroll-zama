// SPDX-License-Identifier: BSD-3-Clause-Clear
pragma solidity ^0.8.24;

import {FHE, euint32, euint64, externalEuint32} from "@fhevm/solidity/lib/FHE.sol";
import {ZamaMultiChainConfig} from "@fhevm/solidity/config/ZamaConfig.sol";

interface IConfidentialToken {
    function confidentialTransferFrom(address from, address to, euint64 amount) external returns (euint64);
}

/// @notice Confidential payroll vouchers settled through an ERC-7984 token.
contract ConfidentialPayroll is ZamaMultiChainConfig {
    address public immutable employer;
    IConfidentialToken public immutable token;
    uint256 public nextId;
    struct Voucher {
        address employee;
        euint32 amount;
        bool claimed;
        euint64 transferred;
    }
    mapping(uint256 => Voucher) private vouchers;
    error Unauthorized();
    error InvalidEmployee();
    error UnknownVoucher();
    error AlreadyClaimed();

    event Issued(uint256 indexed id, address indexed employee);
    event PaymentRequested(uint256 indexed id, address indexed employee);

    constructor(address tokenAddress) {
        if (tokenAddress.code.length == 0) revert InvalidEmployee();
        employer = msg.sender;
        token = IConfidentialToken(tokenAddress);
    }

    /// @notice Issue a confidential payroll voucher to one employee.
    function issue(address employee, externalEuint32 encryptedAmount, bytes calldata proof)
        external returns (uint256 id)
    {
        if (msg.sender != employer) revert Unauthorized();
        if (employee == address(0)) revert InvalidEmployee();
        euint32 amount = FHE.fromExternal(encryptedAmount, proof);
        id = nextId++;
        vouchers[id] = Voucher(employee, amount, false, euint64.wrap(0));
        FHE.allowThis(amount);
        FHE.allow(amount, employer);
        FHE.allow(amount, employee);
        emit Issued(id, employee);
    }

    /// @notice Return the encrypted handle to an authorized participant.
    function getAmount(uint256 id) external view returns (euint32) {
        if (id >= nextId) revert UnknownVoucher();
        Voucher storage voucher = vouchers[id];
        if (msg.sender != employer && msg.sender != voucher.employee) revert Unauthorized();
        return voucher.amount;
    }

    function getStatus(uint256 id) external view returns (address employee, bool claimed) {
        if (id >= nextId) revert UnknownVoucher();
        Voucher storage voucher = vouchers[id];
        return (voucher.employee, voucher.claimed);
    }

    /// @notice Request a single confidential transfer. Decrypt the returned amount to verify settlement.
    function claim(uint256 id) external {
        if (id >= nextId) revert UnknownVoucher();
        Voucher storage voucher = vouchers[id];
        if (msg.sender != voucher.employee) revert Unauthorized();
        if (voucher.claimed) revert AlreadyClaimed();
        voucher.claimed = true;
        euint64 amount = FHE.asEuint64(voucher.amount);
        FHE.allowTransient(amount, address(token));
        euint64 transferred = token.confidentialTransferFrom(employer, msg.sender, amount);
        voucher.transferred = transferred;
        FHE.allowThis(transferred);
        FHE.allow(transferred, employer);
        FHE.allow(transferred, msg.sender);
        emit PaymentRequested(id, msg.sender);
    }

    /// @notice Encrypted amount actually transferred, which can be zero if funds were insufficient.
    function getTransferred(uint256 id) external view returns (euint64) {
        if (id >= nextId) revert UnknownVoucher();
        Voucher storage voucher = vouchers[id];
        if (msg.sender != employer && msg.sender != voucher.employee) revert Unauthorized();
        if (!voucher.claimed) revert UnknownVoucher();
        return voucher.transferred;
    }
}
