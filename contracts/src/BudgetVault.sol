// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {SafeERC20} from "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import {Ownable} from "@openzeppelin/contracts/access/Ownable.sol";

contract BudgetVault is Ownable {
    using SafeERC20 for IERC20;

    uint256 internal constant DAY = 1 days;

    struct Authorization {
        bool active;
        uint128 perTxCap;
        uint128 dailyCap;
        uint96 dailyUsed;
        uint48 expiry;
        uint48 dayStamp;
    }

    mapping(IERC20 token => uint256 balance) public tokenBalance;
    mapping(address agent => Authorization auth) public authorizations;
    mapping(address agent => mapping(address recipient => bool allowed)) public allowlisted;

    event Deposited(IERC20 indexed token, address indexed from, uint256 amount);
    event Authorized(address indexed agent, uint128 perTxCap, uint128 dailyCap, uint48 expiry);
    event Revoked(address indexed agent);
    event RecipientAllowed(address indexed agent, address indexed recipient, bool allowed);
    event AgentSpent(address indexed agent, IERC20 indexed token, address indexed to, uint256 amount);
    event Withdrawn(IERC20 indexed token, address indexed to, uint256 amount);

    error NotAuthorized();
    error NotAllowlisted(address recipient);
    error Expired();
    error PerTxCapExceeded(uint256 amount, uint128 cap);
    error DailyCapExceeded(uint256 requested, uint128 cap, uint96 alreadyUsed);
    error InsufficientVaultBalance(uint256 requested, uint256 available);

    constructor() Ownable(msg.sender) {}

    function deposit(IERC20 token, uint256 amount) external {
        tokenBalance[token] += amount;
        token.safeTransferFrom(msg.sender, address(this), amount);
        emit Deposited(token, msg.sender, amount);
    }

    function authorize(address agent, uint128 perTxCap, uint128 dailyCap, uint48 expiry) external onlyOwner {
        Authorization storage auth = authorizations[agent];
        auth.active = true;
        auth.perTxCap = perTxCap;
        auth.dailyCap = dailyCap;
        auth.expiry = expiry;
        emit Authorized(agent, perTxCap, dailyCap, expiry);
    }

    function revoke(address agent) external onlyOwner {
        authorizations[agent].active = false;
        emit Revoked(agent);
    }

    function setRecipient(address agent, address recipient, bool allowed) external onlyOwner {
        allowlisted[agent][recipient] = allowed;
        emit RecipientAllowed(agent, recipient, allowed);
    }

    function agentSpend(IERC20 token, address to, uint256 amount) external {
        Authorization storage auth = authorizations[msg.sender];
        if (!auth.active) revert NotAuthorized();
        if (block.timestamp > auth.expiry) revert Expired();
        if (!allowlisted[msg.sender][to]) revert NotAllowlisted(to);
        if (amount > auth.perTxCap) revert PerTxCapExceeded(amount, auth.perTxCap);

        uint48 today = uint48(block.timestamp / DAY);
        if (auth.dayStamp != today) {
            auth.dayStamp = today;
            auth.dailyUsed = 0;
        }
        if (uint256(auth.dailyUsed) + amount > auth.dailyCap) {
            revert DailyCapExceeded(amount, auth.dailyCap, auth.dailyUsed);
        }

        uint256 available = tokenBalance[token];
        if (amount > available) revert InsufficientVaultBalance(amount, available);

        auth.dailyUsed += uint96(amount);
        tokenBalance[token] = available - amount;
        token.safeTransfer(to, amount);
        emit AgentSpent(msg.sender, token, to, amount);
    }

    function withdraw(IERC20 token, address to, uint256 amount) external onlyOwner {
        uint256 available = tokenBalance[token];
        if (amount > available) revert InsufficientVaultBalance(amount, available);
        tokenBalance[token] = available - amount;
        token.safeTransfer(to, amount);
        emit Withdrawn(token, to, amount);
    }

    function dailyUsedToday(address agent) external view returns (uint96) {
        Authorization storage auth = authorizations[agent];
        if (auth.dayStamp == uint48(block.timestamp / DAY)) {
            return auth.dailyUsed;
        }
        return 0;
    }
}
