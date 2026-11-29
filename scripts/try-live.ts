/**
 * Prototype of the site's "try to cheat it" section, run from Node against the
 * live testnet. Sends nothing: every call is an eth_call simulation.
 *
 *   pnpm tsx scripts/try-live.ts
 */
import { mldsa87 } from "@qorechain/pqc";
import { createPublicClient, decodeErrorResult, http, parseAbi, toHex, type Hex } from "viem";
import { readFileSync } from "node:fs";

const RPC = "https://evm-testnet.qore.host";
const client = createPublicClient({ transport: http(RPC) });
const run = JSON.parse(readFileSync("web/public/run.json", "utf8"));
const TD = run.contract as Hex;
const abi = parseAbi([
  "function plot(uint256) view returns (address owner, uint64 sales, bytes32 docHash, string label)",
  "function offerText(uint256,uint256,address,uint256,uint256,bytes32) view returns (string)",
  "function signBytes(string) view returns (bytes)",
  "function buy(uint256,uint256,uint256,bytes32,bytes) payable",
  "function pqcVerify(bytes,bytes,bytes) view returns (bool)",
  "error TitleAlreadyMoved(uint256 expectedSale, uint256 actualSale)",
  "error BadPqcSignature()",
  "error OfferExpired()",
  "error BadPrice()",
  "error NoSuchPlot()",
  "error KeyNotRegistered(address)",
  "error KeyNotProven(address)",
]);

function revertOf(e: unknown): string {
  let x = e as { data?: unknown; cause?: unknown; shortMessage?: string };
  while (x) {
    if (typeof x.data === "string" && x.data.startsWith("0x")) {
      const d = decodeErrorResult({ abi, data: x.data as Hex });
      return `${d.errorName}(${(d.args ?? []).map(String).join(", ")})`;
    }
    if (x.data && typeof (x.data as { data?: unknown }).data === "string") {
      const d = decodeErrorResult({ abi, data: (x.data as { data: Hex }).data });
      return `${d.errorName}(${(d.args ?? []).map(String).join(", ")})`;
    }
    x = x.cause as typeof x;
  }
  return (e as Error).message.split("\n")[0];
}

const block = await client.getBlockNumber();
const [owner, sales] = await client.readContract({ address: TD, abi, functionName: "plot", args: [1n] });
console.log("block", block, "plot 1 owner", owner, "sales", sales);

// 1. Replay buyer B's recorded payment against today's chain.
const bHash = run.steps.find((s: { key: string }) => s.key === "double-sale").txs.find((t: { lane: string }) => t.lane === "evm").hash as Hex;
const bTx = await client.getTransaction({ hash: bHash });
try {
  await client.call({ account: bTx.from, to: bTx.to!, data: bTx.input, value: bTx.value });
  console.log("replay: ACCEPTED (unexpected)");
} catch (e) {
  console.log("replay buyer B:", revertOf(e));
}

// 2. Forge: a fresh ML-DSA-87 key signs a real offer for plot 1 to the attacker.
const attacker = run.accounts?.mallory?.evm ?? "0x177431A367BE169654a2CeCec7Ca72EEc1af4304";
const price = 1_000_000_000_000n; // 0.000001 QOR
const deadline = BigInt(Math.floor(Date.now() / 1000) + 3600);
const deed = toHex(crypto.getRandomValues(new Uint8Array(32)));
const text = await client.readContract({ address: TD, abi, functionName: "offerText", args: [1n, sales, attacker, price, deadline, deed] });
const msg = await client.readContract({ address: TD, abi, functionName: "signBytes", args: [text] });
const t0 = Date.now();
const kp = mldsa87.keygen();
const sig = mldsa87.sign(kp.secretKey, Buffer.from(msg.slice(2), "hex"));
console.log("keygen+sign ms", Date.now() - t0, "pub", kp.publicKey.length, "sig", sig.length);
const ok = await client.readContract({
  address: "0x0000000000000000000000000000000000000a01",
  abi,
  functionName: "pqcVerify",
  args: [toHex(kp.publicKey), toHex(sig), msg],
});
console.log("pqcVerify(your key) =", ok);
try {
  await client.call({ account: attacker, to: TD, data: (await import("viem")).encodeFunctionData({ abi, functionName: "buy", args: [1n, sales, deadline, deed, toHex(sig)] }), value: price });
  console.log("forge: ACCEPTED (unexpected)");
} catch (e) {
  console.log("forge:", revertOf(e));
}
console.log(text);
