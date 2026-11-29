// "Try to take the plot": two live attempts a visitor can run with no wallet.
// Each builds a real transaction in the browser and runs it against the live
// contract with eth_call, so the chain executes it and reports what would happen,
// but nothing is sent and nothing is spent.

import { encodeFunctionData, parseAbi, toHex, type Hex } from "viem";
import { TITLE_DEED_ABI, client, explainRevert, revertDataOf } from "./checker";

export type TryCtx = {
  contract: Hex;
  plotId: bigint;
  attacker: Hex;
  doubleSaleTx: Hex;
  nameOf: (addr: string) => string;
};

const TD_EXTRA = parseAbi([
  "function offerText(uint256 plotId, uint256 sale, address buyer, uint256 price, uint256 deadline, bytes32 deedHash) view returns (string)",
  "function signBytes(string text) view returns (bytes)",
]);
const PQC = parseAbi([
  "function pqcVerify(bytes pubkey, bytes signature, bytes message) view returns (bool)",
  "function pqcKeyStatus(address account) view returns (bool registered, uint8 algorithmId, bytes pubkey, bool possessionProven)",
]);
const PQC_VERIFY = "0x0000000000000000000000000000000000000a01" as const;
const PQC_KEYS = "0x0000000000000000000000000000000000000a02" as const;
const PRICE = 1_000_000_000_000n; // 0.000001 QOR, as in the recorded attack

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
const short = (h: string, a = 10, b = 6) => (h.length > a + b + 1 ? `${h.slice(0, a)}…${h.slice(-b)}` : h);
const n = (x: bigint | number) => x.toLocaleString("en-US");
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const fp = (bytes: Uint8Array) => Array.from(bytes.slice(0, 6), (b) => b.toString(16).padStart(2, "0")).join("");
const hexBytes = (h: Hex) => Uint8Array.from((h.slice(2).match(/../g) ?? []).map((b) => parseInt(b, 16)));

type Log = { add: (label: string, html: string, cls?: string) => void; verdict: (ok: boolean, word: string, html: string) => void };

function logger(ol: HTMLOListElement): Log {
  ol.innerHTML = "";
  return {
    add(label, html, cls = "") {
      const li = document.createElement("li");
      if (cls) li.className = cls;
      li.innerHTML = `<span class="try-k">${esc(label)}</span><span class="try-v">${html}</span>`;
      ol.append(li);
    },
    verdict(ok, word, html) {
      const li = document.createElement("li");
      li.className = "try-verdict";
      li.innerHTML = `<span class="stamp-mark ${ok ? "ok" : ""}">${esc(word)}</span><span class="try-v">${html}</span>`;
      ol.append(li);
      // On a phone the verdict lands below the fold: bring it up, unless it is already in view.
      const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
      li.scrollIntoView({ block: "nearest", behavior: still ? "auto" : "smooth" });
    },
  };
}

async function forge(ctx: TryCtx, log: Log) {
  const block = await client.getBlockNumber();
  const [owner, sales, , label] = await client.readContract({ address: ctx.contract, abi: TITLE_DEED_ABI, functionName: "plot", args: [ctx.plotId] });
  log.add("the plot", `Plot ${ctx.plotId} (${esc(label)}) at block ${n(block)}: owned by ${esc(ctx.nameOf(owner))}, ${n(sales)} sale${sales === 1n ? "" : "s"} so far.`);

  const { mldsa87, pubkeyHash } = await import("@qorechain/pqc");
  const kp = mldsa87.keygen();
  log.add("your key", `A brand-new ML-DSA-87 key, made in your browser just now: ${n(kp.publicKey.length)}-byte public key, fingerprint <code>${fp(pubkeyHash(kp.publicKey))}</code>.`);

  const deadline = BigInt(Math.floor(Date.now() / 1000) + 3600);
  const deed = toHex(crypto.getRandomValues(new Uint8Array(32)));
  const text = await client.readContract({
    address: ctx.contract,
    abi: TD_EXTRA,
    functionName: "offerText",
    args: [ctx.plotId, sales, ctx.attacker, PRICE, deadline, deed],
  });
  const msg = await client.readContract({ address: ctx.contract, abi: TD_EXTRA, functionName: "signBytes", args: [text] });
  const sig = mldsa87.sign(kp.secretKey, hexBytes(msg));
  log.add(
    "the offer",
    `The contract wrote the exact offer the owner would sign: plot ${ctx.plotId} to the attacker for 0.000001 QOR. Your key signed it: ${n(sig.length)}-byte signature. <details><summary>Read what you signed</summary><pre>${esc(text)}</pre></details>`,
  );

  const genuine = await client.readContract({ address: PQC_VERIFY, abi: PQC, functionName: "pqcVerify", args: [toHex(kp.publicKey), toHex(sig), msg] });
  log.add(
    "the chain",
    genuine
      ? `QoreChain's <code>pqcVerify</code> precompile, asked about your key: <strong>a genuine ML-DSA-87 signature</strong>. The forgery is cryptographically perfect.`
      : `QoreChain's <code>pqcVerify</code> precompile, asked about your key: not valid.`,
    genuine ? "good" : "",
  );

  const [registered, , ownerKey] = await client.readContract({ address: PQC_KEYS, abi: PQC, functionName: "pqcKeyStatus", args: [owner] });
  log.add(
    "the owner's key",
    registered
      ? `${esc(cap(ctx.nameOf(owner)))} registered a different key on chain: fingerprint <code>${fp(pubkeyHash(hexBytes(ownerKey)))}</code>. Title Deed checks the offer against that one.`
      : `${esc(cap(ctx.nameOf(owner)))} has no key registered.`,
  );

  try {
    await client.call({
      account: ctx.attacker,
      to: ctx.contract,
      data: encodeFunctionData({ abi: TITLE_DEED_ABI, functionName: "buy", args: [ctx.plotId, sales, deadline, deed, toHex(sig)] }),
      value: PRICE,
    });
    log.verdict(false, "Accepted", `The contract would have accepted this. That should never happen: please report it.`);
  } catch (e) {
    const data = revertDataOf(e);
    if (!data) throw e;
    log.verdict(false, "Refused", `Title Deed's <code>buy</code>, run against the live contract: ${explainRevert(data)}. Plot ${ctx.plotId} stays with ${esc(ctx.nameOf(owner))}. Nothing was sent.`);
  }
}

async function replay(ctx: TryCtx, log: Log) {
  const tx = await client.getTransaction({ hash: ctx.doubleSaleTx });
  const when = new Date(Number((await client.getBlock({ blockNumber: tx.blockNumber! })).timestamp) * 1000).toUTCString().slice(5, 22);
  log.add(
    "the payment",
    `${esc(cap(ctx.nameOf(tx.from)))}'s real payment <a class="hash" href="?tx=${tx.hash}" data-tx="${tx.hash}">${short(tx.hash)}</a> from ${esc(when)} UTC: ${n(Number(tx.value) / 1e18)} QOR for plot ${ctx.plotId}, with the seller's second signed offer.`,
  );
  const block = await client.getBlockNumber();
  const [owner, sales] = await client.readContract({ address: ctx.contract, abi: TITLE_DEED_ABI, functionName: "plot", args: [ctx.plotId] });
  log.add("the plot now", `At block ${n(block)}: owned by ${esc(ctx.nameOf(owner))}, ${n(sales)} sale${sales === 1n ? "" : "s"} so far.`);
  try {
    await client.call({ account: tx.from, to: tx.to!, data: tx.input, value: tx.value });
    log.verdict(false, "Accepted", `The contract would have accepted it again. That should never happen: please report it.`);
  } catch (e) {
    const data = revertDataOf(e);
    if (!data) throw e;
    log.verdict(false, "Refused", `The same bytes, run again against the live contract: ${explainRevert(data)}. ${esc(cap(ctx.nameOf(tx.from)))}'s money would stay put. Nothing was sent.`);
  }
}

export function initTry(ctx: TryCtx) {
  document.querySelectorAll<HTMLButtonElement>("[data-try]").forEach((btn) => {
    const ol = btn.closest(".try-card")?.querySelector<HTMLOListElement>(".try-log");
    if (!ol) return;
    const label = btn.textContent;
    btn.addEventListener("click", async () => {
      btn.disabled = true;
      btn.textContent = "Running on the testnet…";
      const log = logger(ol);
      try {
        await (btn.dataset.try === "forge" ? forge(ctx, log) : replay(ctx, log));
        btn.textContent = btn.dataset.try === "forge" ? "Forge another" : "Replay it again";
      } catch (e) {
        log.add("error", `Could not reach the testnet: ${esc((e as Error).message.split("\n")[0])}. Try again in a moment.`);
        btn.textContent = label;
      } finally {
        btn.disabled = false;
      }
    });
  });
}
