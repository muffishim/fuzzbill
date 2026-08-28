// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

import {Test} from "forge-std/Test.sol";
import {EvidenceAnchor} from "../src/EvidenceAnchor.sol";

contract EvidenceAnchorTest is Test {
    EvidenceAnchor internal anchor;

    address internal tester = makeAddr("tester");

    function setUp() public {
        anchor = new EvidenceAnchor();
    }

    function test_commit_and_verify() public {
        bytes32 root = keccak256("batch-1");
        anchor.commitRoot("batch-1", root);
        assertTrue(anchor.verify("batch-1", root));
        assertFalse(anchor.verify("batch-1", keccak256("tampered")));
    }

    function test_revertWhen_recommittingSameBatch() public {
        anchor.commitRoot("batch-1", keccak256("a"));
        vm.expectRevert(EvidenceAnchor.AlreadyCommitted.selector);
        anchor.commitRoot("batch-1", keccak256("b"));
    }

    function test_verifyFails_forUnknownBatch() public {
        assertFalse(anchor.verify("missing", keccak256("x")));
    }

    function test_verifyFails_forZeroRoot() public {
        assertFalse(anchor.verify("nothing-committed", bytes32(0)));
    }

    function test_recordsCommitterAndTimestamp() public {
        uint64 ts = 1_787_000_000;
        vm.warp(ts);
        vm.prank(tester);
        anchor.commitRoot("batch-9", keccak256("r"));
        (bytes32 root, uint64 stamp, address who) = anchor.commits("batch-9");
        assertEq(root, keccak256("r"));
        assertEq(stamp, ts);
        assertEq(who, tester);
    }
}
