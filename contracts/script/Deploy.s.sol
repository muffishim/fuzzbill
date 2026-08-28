// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

import {Script} from "forge-std/Script.sol";
import {BudgetVault} from "../src/BudgetVault.sol";
import {EvidenceAnchor} from "../src/EvidenceAnchor.sol";

contract Deploy is Script {
    function run() external {
        uint256 deployerKey = vm.envUint("DEPLOYER_PRIVATE_KEY");
        vm.startBroadcast(deployerKey);

        BudgetVault vault = new BudgetVault();
        EvidenceAnchor anchor = new EvidenceAnchor();

        vm.stopBroadcast();

        console.log("BudgetVault: %s", address(vault));
        console.log("EvidenceAnchor: %s", address(anchor));
    }
}
