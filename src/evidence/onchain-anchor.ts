import { createPublicClient, createWalletClient, http } from "viem";
import { privateKeyToAccount } from "viem/accounts";
import { celoAlfajores } from "viem/chains";
import type { Anchor } from "./store.js";

const ABI = [
  {
    type: "function",
    name: "commitRoot",
    stateMutability: "nonpayable",
    inputs: [
      { name: "batchId", type: "string" },
      { name: "root", type: "bytes32" },
    ],
    outputs: [],
  },
  {
    type: "function",
    name: "verify",
    stateMutability: "view",
    inputs: [
      { name: "batchId", type: "string" },
      { name: "expectedRoot", type: "bytes32" },
    ],
    outputs: [{ name: "", type: "bool" }],
  },
] as const;

export class ViemAnchor implements Anchor {
  private walletClient;
  private publicClient;
  private address: `0x${string}`;

  constructor(opts?: { rpcUrl?: string; privateKey?: `0x${string}`; contractAddress?: `0x${string}` }) {
    const rpcUrl = opts?.rpcUrl ?? process.env.ANCHOR_RPC_URL ?? celoAlfajores.rpcUrls.default.http[0];
    const privateKey = opts?.privateKey ?? (process.env.ANCHOR_PRIVATE_KEY as `0x${string}` | undefined);
    const contractAddress =
      opts?.contractAddress ?? (process.env.ANCHOR_CONTRACT_ADDRESS as `0x${string}` | undefined);

    if (!privateKey) throw new Error("ANCHOR_PRIVATE_KEY not configured");
    if (!contractAddress) throw new Error("ANCHOR_CONTRACT_ADDRESS not configured");

    const account = privateKeyToAccount(privateKey);
    this.walletClient = createWalletClient({ account, chain: celoAlfajores, transport: http(rpcUrl) });
    this.publicClient = createPublicClient({ chain: celoAlfajores, transport: http(rpcUrl) });
    this.address = contractAddress;
  }

  async anchor(root: string, batchId: string): Promise<{ txHash?: string; anchored: boolean }> {
    const root32 = toBytes32(root);
    const alreadyOnchain = await this.publicClient.readContract({
      address: this.address,
      abi: ABI,
      functionName: "verify",
      args: [batchId, root32],
    });
    if (alreadyOnchain) {
      return { anchored: true };
    }
    const txHash = await this.walletClient.writeContract({
      address: this.address,
      abi: ABI,
      functionName: "commitRoot",
      args: [batchId, root32],
    });
    await this.publicClient.waitForTransactionReceipt({ hash: txHash });
    return { txHash, anchored: true };
  }
}

export function toBytes32(hex: string): `0x${string}` {
  const clean = hex.startsWith("0x") ? hex.slice(2) : hex;
  if (clean.length !== 64 || !/^[0-9a-fA-F]{64}$/.test(clean)) {
    throw new Error(`root is not a bytes32 hex string: ${hex}`);
  }
  return `0x${clean.toLowerCase()}`;
}
