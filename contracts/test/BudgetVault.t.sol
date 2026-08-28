// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

import {Test} from "forge-std/Test.sol";
import {BudgetVault} from "../src/BudgetVault.sol";
import {MockERC20} from "./mocks/MockERC20.sol";
import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";

contract BudgetVaultTest is Test {
    BudgetVault internal vault;
    MockERC20 internal token;

    address internal owner = makeAddr("owner");
    address internal agent = makeAddr("agent");
    address internal recipient = makeAddr("recipient");
    address internal stranger = makeAddr("stranger");

    uint128 internal constant PER_TX_CAP = 100e6;
    uint128 internal constant DAILY_CAP = 300e6;
    uint48 internal constant EXPIRY_OFFSET = 30 days;

    event AgentSpent(address indexed agent, IERC20 indexed token, address indexed to, uint256 amount);

    function setUp() public {
        vm.prank(owner);
        vault = new BudgetVault();
        token = new MockERC20("Mock USD", "mUSD");
        token.mint(owner, 10_000e6);

        vm.startPrank(owner);
        token.approve(address(vault), type(uint256).max);
        vault.deposit(IERC20(address(token)), 1_000e6);
        vault.authorize(agent, PER_TX_CAP, DAILY_CAP, uint48(block.timestamp + EXPIRY_OFFSET));
        vault.setRecipient(agent, recipient, true);
        vm.stopPrank();
    }

    function test_agentSpend_movesFundsWithinCaps() public {
        vm.prank(agent);
        vm.expectEmit(true, true, true, true);
        emit AgentSpent(agent, IERC20(address(token)), recipient, 50e6);
        vault.agentSpend(IERC20(address(token)), recipient, 50e6);

        assertEq(token.balanceOf(recipient), 50e6);
        assertEq(vault.tokenBalance(IERC20(address(token))), 950e6);
    }

    function test_revertWhen_notAuthorized() public {
        vm.prank(stranger);
        vm.expectRevert(BudgetVault.NotAuthorized.selector);
        vault.agentSpend(IERC20(address(token)), recipient, 1e6);
    }

    function test_revertWhen_revoked() public {
        vm.prank(owner);
        vault.revoke(agent);
        vm.prank(agent);
        vm.expectRevert(BudgetVault.NotAuthorized.selector);
        vault.agentSpend(IERC20(address(token)), recipient, 1e6);
    }

    function test_revertWhen_notAllowlisted() public {
        vm.prank(agent);
        vm.expectRevert(abi.encodeWithSelector(BudgetVault.NotAllowlisted.selector, stranger));
        vault.agentSpend(IERC20(address(token)), stranger, 1e6);
    }

    function test_revertWhen_perTxCapExceeded() public {
        vm.prank(agent);
        vm.expectRevert(
            abi.encodeWithSelector(BudgetVault.PerTxCapExceeded.selector, PER_TX_CAP + 1, PER_TX_CAP)
        );
        vault.agentSpend(IERC20(address(token)), recipient, PER_TX_CAP + 1);
    }

    function test_revertWhen_dailyCapExceeded() public {
        vm.startPrank(agent);
        vault.agentSpend(IERC20(address(token)), recipient, 200e6);
        vm.expectRevert(
            abi.encodeWithSelector(BudgetVault.DailyCapExceeded.selector, 200e6, DAILY_CAP, 200e6)
        );
        vault.agentSpend(IERC20(address(token)), recipient, 200e6);
        vm.stopPrank();
    }

    function test_dailyUsageResetsNextDay() public {
        vm.startPrank(agent);
        vault.agentSpend(IERC20(address(token)), recipient, 300e6);
        vm.warp(block.timestamp + 1 days + 1);
        assertEq(vault.dailyUsedToday(agent), 0);
        vault.agentSpend(IERC20(address(token)), recipient, 100e6);
        vm.stopPrank();
        assertEq(vault.dailyUsedToday(agent), 100e6);
    }

    function test_revertWhen_expired() public {
        vm.warp(block.timestamp + EXPIRY_OFFSET + 1);
        vm.prank(agent);
        vm.expectRevert(BudgetVault.Expired.selector);
        vault.agentSpend(IERC20(address(token)), recipient, 1e6);
    }

    function test_revertWhen_vaultBalanceInsufficient() public {
        vm.prank(owner);
        vault.withdraw(IERC20(address(token)), owner, 1_000e6);
        vm.prank(agent);
        vm.expectRevert(
            abi.encodeWithSelector(BudgetVault.InsufficientVaultBalance.selector, 50e6, 0)
        );
        vault.agentSpend(IERC20(address(token)), recipient, 50e6);
    }

    function test_onlyOwnerCanAuthorize() public {
        vm.prank(stranger);
        vm.expectRevert();
        vault.authorize(stranger, 1e6, 1e6, uint48(block.timestamp + 1 days));
    }

    function test_ownerCanWithdraw() public {
        vm.prank(owner);
        vault.withdraw(IERC20(address(token)), owner, 400e6);
        assertEq(token.balanceOf(owner), 9_400e6);
        assertEq(vault.tokenBalance(IERC20(address(token))), 600e6);
    }
}
