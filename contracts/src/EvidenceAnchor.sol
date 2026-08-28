// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

contract EvidenceAnchor {
    struct Commit {
        bytes32 root;
        uint64 timestamp;
        address committer;
    }

    mapping(string batchId => Commit commit) public commits;

    event RootCommitted(string indexed batchId, bytes32 root, address indexed committer, uint64 timestamp);

    error AlreadyCommitted();

    function commitRoot(string calldata batchId, bytes32 root) external {
        if (commits[batchId].root != bytes32(0)) revert AlreadyCommitted();
        commits[batchId] = Commit(root, uint64(block.timestamp), msg.sender);
        emit RootCommitted(batchId, root, msg.sender, uint64(block.timestamp));
    }

    function verify(string calldata batchId, bytes32 expectedRoot) external view returns (bool) {
        return commits[batchId].root == expectedRoot && expectedRoot != bytes32(0);
    }
}
