/**
 * chain.ts - talk to the deployed TitleDeed contract and the Native receipt book.
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import {
  BaseError,
  ContractFunctionRevertedError,
  decodeErrorResult,
  encodeFunctionData,
  toHex,
  type Abi,
  type Hex,
} from "viem";
import { evmWindowCost } from "@qorechain/evm";
import { pqcSign, type UnifiedAccount } from "@qorechain/sdk";
import { REST, RECEIPTS, ROOT, deployment, openWindow, pub, sleep, wallet } from "./lib.js";

export const ABI = JSON.parse(readFileSync(join(ROOT, "contracts/out/TitleDeed.sol/TitleDeed.json"), "utf8")).abi as Abi;
export const BYTECODE = JSON.parse(readFileSync(join(ROOT, "contracts/out/TitleDeed.sol/TitleDeed.json"), "utf8")).bytecode
  .object as Hex;

export const td = () => deployment().titleDeed;

export async function read<T>(functionName: string, args: unknown[] = []): Promise<T> {
  return (await pub.readContract({ address: td(), abi: ABI, functionName, args })) as T;
}

export type PlotView = { owner: Hex; sales: bigint; docHash: Hex; label: string };
export async function plot(id: bigint): Promise<PlotView> {
  const [owner, sales, docHash, label] = await read<[Hex, bigint, Hex, string]>("plot", [id]);
  return { owner, sales, docHash, label };
}

/** The exact bytes to sign for `text` (QoreX message signing), as the contract builds them. */
export async function signBytes(text: string): Promise<Uint8Array> {
  const hex = await read<Hex>("signBytes", [text]);
  return Uint8Array.from(Buffer.from(hex.slice(2), "hex"));
}

export function mldsa(acc: UnifiedAccount, bytes: Uint8Array): Hex {
  return toHex(pqcSign(acc.pqc.secretKey, bytes));
}

// --------------------------------------------------------------- Native side

type Receipt = { id: number; sender: string; note: string; height: number };

export async function native<T>(msg: object): Promise<T> {
  const q = Buffer.from(JSON.stringify(msg)).toString("base64");
  const r = await fetch(`${REST}/cosmwasm/wasm/v1/contract/${RECEIPTS}/smart/${q}`);
  const j = (await r.json()) as { data?: T; message?: string };
  if (!r.ok) throw new Error(j.message ?? `HTTP ${r.status}`);
  return j.data as T;
}
export const receiptCount = async () => (await native<{ count: number }>({ count: {} })).count;
export const receipt = (id: number) => native<Receipt>({ receipt: { id } });

/** The receipt id inside a stored bridge reply (the Native contract answers with the receipt as JSON). */
export function replyReceiptId(reply: Hex): number | null {
  try {
    const j = JSON.parse(Buffer.from(reply.slice(2), "hex").toString("utf8")) as { id?: number };
    return typeof j.id === "number" ? j.id : null;
  } catch {
    return null;
  }
}

// ------------------------------------------------------------------- EVM tx

export async function fees(): Promise<{ maxFeePerGas: bigint; maxPriorityFeePerGas: bigint }> {
  const block = await pub.getBlock();
  const base = block.baseFeePerGas ?? 100_000_000_000n;
  return { maxFeePerGas: base * 2n, maxPriorityFeePerGas: 1_000_000_000n };
}

/**
 * A node's error as one clean line: the first line only, without a clause the node
 * repeats at the end, and cut on a clause boundary rather than mid-word.
 */
export function chainError(message: string, max = 600): string {
  const parts = message.split("\n")[0].split(": ");
  while (parts.length > 1 && parts.slice(0, -1).some((p) => p.startsWith(parts[parts.length - 1]))) parts.pop();
  while (parts.length > 1 && parts.join(": ").length > max) parts.pop();
  return parts.join(": ");
}

/** Why a call reverted, as the contract's custom error name and args. */
export function why(e: unknown): string {
  if (e instanceof BaseError) {
    const r = e.walk((x) => x instanceof ContractFunctionRevertedError);
    if (r instanceof ContractFunctionRevertedError) {
      const n = r.data?.errorName;
      if (n) return `${n}(${(r.data?.args ?? []).map(String).join(", ")})`;
      return r.reason ?? r.shortMessage;
    }
    return (e as BaseError).details || e.shortMessage;
  }
  return e instanceof Error ? e.message : String(e);
}

/** Decode revert data from a replayed call (eth_call at the tx's block). */
export function decodeRevert(data: Hex | undefined): string {
  if (!data) return "reverted";
  try {
    const d = decodeErrorResult({ abi: ABI, data });
    return `${d.errorName}(${(d.args ?? []).map(String).join(", ")})`;
  } catch {
    return data;
  }
}

export type SentTx = { hash: Hex; status: "success" | "reverted"; block: bigint; gasUsed: bigint; reason?: string };

/**
 * Open a scoped EVM window for `acc` that admits exactly the calls given (to
 * TitleDeed only), then send them. Calls expected to revert get a fixed gas
 * limit so they are mined and the refusal is on chain for anyone to check.
 */
export async function sendScoped(
  acc: UnifiedAccount,
  calls: { functionName: string; args: unknown[]; value?: bigint; expectRevert?: boolean; gas?: bigint }[],
): Promise<{ windowTx: string; txs: SentTx[] }> {
  const f = await fees();
  const prepared: { data: Hex; value: bigint; gas: bigint; expectRevert: boolean }[] = [];
  for (const c of calls) {
    const data = encodeFunctionData({ abi: ABI, functionName: c.functionName, args: c.args });
    let gas = c.gas;
    if (!gas) {
      if (c.expectRevert) gas = 1_500_000n;
      else {
        const est = await pub.estimateGas({ account: acc.evm as Hex, to: td(), data, value: c.value ?? 0n });
        gas = (est * 13n) / 10n;
      }
    }
    prepared.push({ data, value: c.value ?? 0n, gas, expectRevert: !!c.expectRevert });
  }
  const maxValue = prepared.reduce((s, p) => s + evmWindowCost({ value: p.value, gas: p.gas, maxFeePerGas: f.maxFeePerGas }), 0n) + 1000n;
  const windowTx = await openWindow(acc, { blocks: 300, maxTxs: prepared.length, maxValueUqor: maxValue, allowedTargets: [td()] });
  await sleep(7000);
  const w = wallet(acc);
  const txs: SentTx[] = [];
  for (const p of prepared) {
    const hash = await w.sendTransaction({ to: td(), data: p.data, value: p.value, gas: p.gas, ...f });
    const r = await pub.waitForTransactionReceipt({ hash });
    let reason: string | undefined;
    if (r.status === "reverted") {
      try {
        await pub.call({ account: acc.evm as Hex, to: td(), data: p.data, value: p.value, blockNumber: r.blockNumber - 1n });
        reason = "reverted";
      } catch (e) {
        const data = revertData(e);
        reason = data ? decodeRevert(data) : why(e);
      }
    }
    txs.push({ hash, status: r.status, block: r.blockNumber, gasUsed: r.gasUsed, reason });
  }
  return { windowTx, txs };
}

/** Find revert data anywhere in a viem error chain. */
export function revertData(e: unknown): Hex | undefined {
  let cur: unknown = e;
  for (let i = 0; i < 8 && cur; i++) {
    const d = (cur as { data?: unknown }).data;
    if (typeof d === "string" && d.startsWith("0x")) return d as Hex;
    if (d && typeof (d as { data?: unknown }).data === "string") return (d as { data: Hex }).data;
    cur = (cur as { cause?: unknown }).cause;
  }
  return undefined;
}
