/**
 * Shared helpers for the Title Deed scripts: network, test accounts, hybrid
 * native transactions, EVM windows and the deployed contract.
 *
 * Test accounts live OUTSIDE the repository, in ~/.config/titledeed/<name>.json
 * (mode 600). Each holds a fresh BIP-39 mnemonic made for the qorechain-diana
 * testnet only. Never reuse them anywhere else.
 */
import { StargateClient } from "@cosmjs/stargate";
import {
  EthNativeSigner,
  buildRegisterPqcKeyMsg,
  deriveUnifiedAccount,
  fetchPqcStatus,
  generateMnemonic,
  openEvmWindowMsg,
  closeEvmWindowMsg,
  signProofOfPossession,
  type UnifiedAccount,
} from "@qorechain/sdk";
import { evmWindowStatus } from "@qorechain/evm";
import { createPublicClient, createWalletClient, defineChain, http, type Hex } from "viem";
import { privateKeyToAccount } from "viem/accounts";
import { existsSync, mkdirSync, readFileSync, writeFileSync, chmodSync } from "node:fs";
import { homedir } from "node:os";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

export const CHAIN_ID = "qorechain-diana";
export const EVM_CHAIN_ID = 9800;
export const REST = process.env.QORE_REST_URL?.trim() || "https://api-testnet.qore.host";
export const RPC = process.env.QORE_RPC_URL?.trim() || "https://rpc-testnet.qore.host";
export const EVM_RPC = process.env.QORE_EVM_RPC_URL?.trim() || "https://evm-testnet.qore.host";
export const EXPLORER_TX = "https://dashboard.qorechain.io/explorer/tx/";
/** qday-receipts: the Native receipt book on the bridge allowlist (governance proposal 40, code 865, no admin). */
export const RECEIPTS = "qor1xjayq5ev55tkzpml9klxwyshr7gdrha0nurha9jhm0f0gdckksgs3gltw8";

export const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
export const KEY_DIR = process.env.TITLEDEED_DIR?.trim() || join(homedir(), ".config", "titledeed");

export const NAMES = ["registrar", "seller", "buyerA", "buyerB", "mallory"] as const;
export type Name = (typeof NAMES)[number];

export const diana = defineChain({
  id: EVM_CHAIN_ID,
  name: "QoreChain testnet (diana)",
  nativeCurrency: { name: "QOR", symbol: "QOR", decimals: 18 },
  rpcUrls: { default: { http: [EVM_RPC] } },
});
export const pub = createPublicClient({ chain: diana, transport: http() });

/** Load a test account, creating it (fresh mnemonic) the first time. */
export async function account(name: string, create = false): Promise<UnifiedAccount> {
  const file = join(KEY_DIR, `${name}.json`);
  if (!existsSync(file)) {
    if (!create) throw new Error(`no account "${name}" yet: run  pnpm td accounts`);
    mkdirSync(KEY_DIR, { recursive: true, mode: 0o700 });
    writeFileSync(file, JSON.stringify({ name, network: CHAIN_ID, mnemonic: generateMnemonic(256) }, null, 2), { mode: 0o600 });
    chmodSync(file, 0o600);
  }
  const { mnemonic } = JSON.parse(readFileSync(file, "utf8")) as { mnemonic: string };
  return deriveUnifiedAccount(mnemonic, 0);
}

export function wallet(acc: UnifiedAccount) {
  return createWalletClient({ chain: diana, transport: http(), account: privateKeyToAccount(acc.privateKey as Hex) });
}

export async function balanceUqor(address: string): Promise<bigint> {
  const r = await fetch(`${REST}/cosmos/bank/v1beta1/balances/${address}/by_denom?denom=uqor`);
  if (!r.ok) return 0n;
  const j = (await r.json()) as { balance?: { amount?: string } };
  return BigInt(j.balance?.amount ?? "0");
}

export const qor = (uqor: bigint) => (Number(uqor) / 1e6).toFixed(3);

async function accountSequence(address: string): Promise<{ accountNumber: bigint; sequence: bigint }> {
  const res = await fetch(`${REST}/cosmos/auth/v1beta1/accounts/${address}`);
  if (res.status === 404) throw new Error(`${address} does not exist on chain yet: send it some QOR first`);
  if (!res.ok) throw new Error(`account query failed: HTTP ${res.status}`);
  const body = (await res.json()) as { account?: Record<string, unknown> };
  const acc = (body.account?.base_account ?? body.account ?? {}) as Record<string, string>;
  return { accountNumber: BigInt(acc.account_number ?? "0"), sequence: BigInt(acc.sequence ?? "0") };
}

/** Hybrid native transactions are large: a generous gas limit. */
const FEE = { amount: [{ denom: "uqor", amount: "100000" }], gas: "800000" };

type Messages = Parameters<EthNativeSigner["sign"]>[0]["messages"];

/** Sign (hybrid secp256k1 + ML-DSA-87, or classical) and broadcast native messages. */
export async function broadcast(acc: UnifiedAccount, messages: Messages, mode: "hybrid" | "classical" = "hybrid"): Promise<string> {
  const { accountNumber, sequence } = await accountSequence(acc.cosmos);
  const signer = new EthNativeSigner(acc, { signMode: mode, rest: REST });
  const transport = await StargateClient.connect(RPC);
  try {
    const res = await signer.signAndBroadcast(transport, { chainId: CHAIN_ID, accountNumber, sequence, fee: FEE, messages });
    return res.transactionHash;
  } finally {
    transport.disconnect();
  }
}

export async function pqcRegistered(acc: UnifiedAccount): Promise<boolean> {
  return (await fetchPqcStatus({ rest: REST, address: acc.cosmos })).registered;
}

/** Put the account's ML-DSA-87 key on chain, with proof of possession (the one classical-only tx). */
export async function registerPqc(acc: UnifiedAccount): Promise<string | null> {
  if (await pqcRegistered(acc)) return null;
  const proofOfPossession = signProofOfPossession({ chainId: CHAIN_ID, account: acc.cosmos, keypair: acc.pqc });
  return broadcast(acc, [buildRegisterPqcKeyMsg(acc.cosmos, { pqcKeypair: acc.pqc, proofOfPossession })], "classical");
}

export function sendMsg(from: string, to: string, uqor: bigint) {
  return {
    typeUrl: "/cosmos.bank.v1beta1.MsgSend",
    value: { fromAddress: from, toAddress: to, amount: [{ denom: "uqor", amount: uqor.toString() }] },
  };
}

export type WindowScope = { blocks: number; maxTxs: number; maxValueUqor: bigint; allowedTargets?: string[] };

/** Open (or replace) the account's EVM window, hybrid-signed. */
export async function openWindow(acc: UnifiedAccount, s: WindowScope): Promise<string> {
  const msg = openEvmWindowMsg({
    sender: acc.cosmos,
    blocks: s.blocks,
    maxTxs: s.maxTxs,
    maxValue: s.maxValueUqor,
    ...(s.allowedTargets?.length ? { allowedTargets: s.allowedTargets } : {}),
  });
  return broadcast(acc, [msg], "hybrid");
}

export async function closeWindow(acc: UnifiedAccount): Promise<string> {
  return broadcast(acc, [closeEvmWindowMsg(acc.cosmos)], "hybrid");
}

export async function windowStatus(acc: UnifiedAccount) {
  return evmWindowStatus({ rest: REST, address: acc.cosmos });
}

export const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** Deployed contract addresses, written by `pnpm td deploy`. */
export const DEPLOY_FILE = join(ROOT, "deployments", "diana.json");
export function deployment(): { titleDeed: Hex; titleDeedQor: string; deployTx: string; block: number } {
  if (!existsSync(DEPLOY_FILE)) throw new Error("not deployed yet: run  pnpm td deploy");
  return JSON.parse(readFileSync(DEPLOY_FILE, "utf8"));
}
