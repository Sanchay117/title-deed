// The transaction checker: click any transaction on the page and this reads it
// straight from the public testnet endpoints (no wallet, no server, no explorer),
// says in plain words what it did, and for a Title Deed call follows it across
// the bridge to the receipt it wrote (or did not write) on the Native lane.

import {
  createPublicClient,
  decodeAbiParameters,
  decodeErrorResult,
  decodeEventLog,
  decodeFunctionData,
  defineChain,
  formatEther,
  http,
  parseAbi,
  type Hex,
} from "viem";

export const EVM_RPC = "https://evm-testnet.qore.host";
export const REST = "https://api-testnet.qore.host";
export const EXPLORER_TX = "https://dashboard.qorechain.io/explorer/tx/";

export const diana = defineChain({
  id: 9800,
  name: "QoreChain testnet",
  nativeCurrency: { name: "QOR", symbol: "QOR", decimals: 18 },
  rpcUrls: { default: { http: [EVM_RPC] } },
});
export const client = createPublicClient({ chain: diana, transport: http() });

export const TITLE_DEED_ABI = parseAbi([
  "function plot(uint256) view returns (address owner, uint64 sales, bytes32 docHash, string label)",
  "function receiptReply(uint256, uint256) view returns (bytes)",
  "function plotCount() view returns (uint256)",
  "function register(address owner, bytes32 docHash, string label, bytes registrarSig) returns (uint256)",
  "function buy(uint256 plotId, uint256 sale, uint256 deadline, bytes32 deedHash, bytes sellerSig) payable",
  "function drill(uint256 plotId)",
  "function drillNativeRefuses(uint256 plotId)",
  "event PlotRegistered(uint256 indexed plotId, address indexed owner, bytes32 docHash, string label, bytes nativeReply)",
  "event Sold(uint256 indexed plotId, uint256 indexed sale, address indexed seller, address buyer, uint256 price, bytes32 deedHash, bytes nativeReply)",
  "error KeyNotRegistered(address account)",
  "error KeyNotProven(address account)",
  "error BadPqcSignature()",
  "error NoSuchPlot()",
  "error TitleAlreadyMoved(uint256 expectedSale, uint256 actualSale)",
  "error OfferExpired()",
  "error BadPrice()",
  "error BadLabel()",
  "error BridgeCallFailed(bytes reason)",
  "error BridgeNotActive()",
  "error PaymentFailed()",
  "error DrillReverted()",
  "error NoteTooLong()",
]);

/** What a revert means, in words a judge can read. */
const WHY: Record<string, string> = {
  TitleAlreadyMoved: "the offer was for a sale that already happened: the title had moved on, so the offer is dead",
  BadPqcSignature: "the ML-DSA-87 signature does not match the signer's registered key",
  KeyNotRegistered: "the signer has no ML-DSA-87 key registered on chain",
  KeyNotProven: "the signer's key was never proven (no proof of possession)",
  OfferExpired: "the offer's deadline had passed",
  BadPrice: "the payment does not fit the price rules",
  NoSuchPlot: "there is no such plot on the register",
  DrillReverted: "a rollback drill: the Native receipt was written, then the EVM side failed on purpose",
  BridgeCallFailed: "the Native contract refused the cross-VM call",
  BridgeNotActive: "the cross-VM bridge was not active",
  PaymentFailed: "the seller could not be paid",
};

export type Ctx = {
  receiptsContract: string;
  titleDeed: string;
  titleDeedQor: string;
  nameOf: (addr: string) => string;
  windowFor: (hash: string) => string | undefined;
};

type Row = [label: string, html: string];
type Result = { lane: "EVM" | "Native"; ok: boolean; good: boolean; verdict: string; summary: string; rows: Row[]; source: string };

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
const short = (h: string, a = 10, b = 6) => (h.length > a + b + 1 ? `${h.slice(0, a)}…${h.slice(-b)}` : h);
const mono = (s: string) => `<code>${esc(s)}</code>`;
const qor = (wei: bigint) => `${Number(formatEther(wei)).toLocaleString("en-US", { maximumFractionDigits: 6 })} QOR`;
const uqor = (u: string | number) => `${(Number(u) / 1e6).toLocaleString("en-US", { maximumFractionDigits: 6 })} QOR`;
const when = (unix: number) => new Date(unix * 1000).toUTCString().replace(" GMT", " UTC");
const who = (ctx: Ctx, a: string) => {
  const n = ctx.nameOf(a);
  return n === short(a, 6, 4) ? mono(a) : `${esc(n)} ${mono(short(a, 8, 6))}`;
};
const txRef = (h: string) => `<a class="hash" href="?tx=${esc(h)}" data-tx="${esc(h)}">${esc(short(h))}</a>`;

async function nativeReceipt(ctx: Ctx, id: number) {
  const q = btoa(JSON.stringify({ receipt: { id } }));
  const url = `${REST}/cosmwasm/wasm/v1/contract/${ctx.receiptsContract}/smart/${q}`;
  const r = await fetch(url);
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
  const data = ((await r.json()) as { data: { id: number; sender: string; note: string; height: number } }).data;
  return { ...data, url };
}

function bytesToText(hex: Hex) {
  return new TextDecoder().decode(Uint8Array.from((hex.slice(2).match(/../g) ?? []).map((b) => parseInt(b, 16))));
}

/** The revert data inside a failed eth_call, wherever viem nested it. */
export function revertDataOf(e: unknown): Hex | undefined {
  let c: unknown = e;
  while (c && typeof c === "object") {
    const d = (c as { data?: unknown }).data;
    if (typeof d === "string" && d.startsWith("0x")) return d as Hex;
    c = (c as { cause?: unknown }).cause;
  }
  return undefined;
}

export function explainRevert(data: Hex | undefined): string {
  if (!data || data === "0x") return "reverted (no reason returned)";
  try {
    const e = decodeErrorResult({ abi: TITLE_DEED_ABI, data });
    let detail = "";
    if (e.errorName === "TitleAlreadyMoved") {
      const [exp, act] = e.args as readonly [bigint, bigint];
      detail = ` (the offer was made when the plot had ${exp} sale${exp === 1n ? "" : "s"}; it has had ${act} since)`;
    }
    if (e.errorName === "BridgeCallFailed") {
      const inner = e.args[0] as Hex;
      if (inner.startsWith("0x08c379a0")) {
        const [msg] = decodeAbiParameters([{ type: "string" }], `0x${inner.slice(10)}` as Hex);
        detail = `: "${msg}"`;
      }
    }
    return `${mono(e.errorName)}: ${esc(WHY[e.errorName] ?? "refused by the contract")}${esc(detail)}`;
  } catch {
    return mono(short(data, 18, 8));
  }
}

async function checkEvm(hash: Hex, ctx: Ctx): Promise<Result> {
  const [tx, rc] = await Promise.all([client.getTransaction({ hash }), client.getTransactionReceipt({ hash })]);
  const block = await client.getBlock({ blockNumber: rc.blockNumber });
  const ok = rc.status === "success";
  const rows: Row[] = [];

  rows.push(["block", `${rc.blockNumber.toLocaleString("en-US")} · ${esc(when(Number(block.timestamp)))}`]);
  rows.push(["from", who(ctx, rc.from)]);
  const isTD = (rc.to ?? "").toLowerCase() === ctx.titleDeed.toLowerCase();
  if (rc.contractAddress) rows.push(["created", `${isTD || rc.contractAddress.toLowerCase() === ctx.titleDeed.toLowerCase() ? "Title Deed contract " : ""}${mono(rc.contractAddress)}`]);
  else rows.push(["to", isTD ? `Title Deed contract ${mono(short(rc.to!, 8, 6))}` : who(ctx, rc.to!)]);

  let call = "";
  let drill = false;
  if (isTD) {
    try {
      const f = decodeFunctionData({ abi: TITLE_DEED_ABI, data: tx.input });
      drill = f.functionName === "drill" || f.functionName === "drillNativeRefuses";
      const a = f.args as readonly unknown[];
      if (f.functionName === "buy") {
        call = `buy plot ${a[0]} as sale ${(a[1] as bigint) + 1n}, with a ${(((a[4] as Hex).length - 2) / 2).toLocaleString("en-US")}-byte ML-DSA-87 signature in the seller's name`;
      } else if (f.functionName === "register") {
        call = `register a plot for ${ctx.nameOf(a[0] as string)}, with a ${(((a[3] as Hex).length - 2) / 2).toLocaleString("en-US")}-byte ML-DSA-87 signature in the registrar's name`;
      } else if (f.functionName === "drill") {
        call = `drill on plot ${a[0]}: write the Native receipt, then fail on the EVM side`;
      } else if (f.functionName === "drillNativeRefuses") {
        call = `drill on plot ${a[0]}: move the title, then ask the Native contract to refuse`;
      } else call = f.functionName;
      rows.push(["call", esc(call)]);
    } catch {
      /* not a Title Deed call we know */
    }
  }

  if (tx.value > 0n) {
    rows.push(["payment", ok ? `${qor(tx.value)} moved with the call` : `${qor(tx.value)} offered, <strong>not moved</strong>: a reverted transaction moves nothing, so it stayed with the sender`]);
  }
  const fee = rc.gasUsed * rc.effectiveGasPrice;
  rows.push(["gas fee", `${qor(fee)} (${rc.gasUsed.toLocaleString("en-US")} gas)`]);

  const win = ctx.windowFor(hash);
  if (win) rows.push(["admitted by", `the EVM window opened in ${txRef(win)}, signed with ML-DSA-87`]);

  let summary = "";
  let receiptUrl = "";
  if (ok) {
    let crossed = false;
    for (const log of rc.logs) {
      if (log.address.toLowerCase() !== ctx.titleDeed.toLowerCase()) continue;
      try {
        const ev = decodeEventLog({ abi: TITLE_DEED_ABI, data: log.data, topics: log.topics });
        const args = ev.args as Record<string, unknown>;
        if (ev.eventName === "Sold") {
          rows.push(["title", `plot ${args.plotId} moved from ${who(ctx, args.seller as string)} to ${who(ctx, args.buyer as string)} (sale ${args.sale})`]);
          rows.push(["seller paid", qor(args.price as bigint)]);
        }
        if (ev.eventName === "PlotRegistered") {
          rows.push(["title", `plot ${args.plotId} registered to ${who(ctx, args.owner as string)}: ${esc(String(args.label))}`]);
        }
        const reply = JSON.parse(bytesToText(args.nativeReply as Hex)) as { id?: number };
        if (reply.id) {
          const r = await nativeReceipt(ctx, reply.id);
          crossed = true;
          rows.push([
            "Native lane",
            `receipt <strong>#${r.id}</strong> in <code>qday-receipts</code>, written by ${r.sender === ctx.titleDeedQor ? "Title Deed" : mono(short(r.sender, 10, 6))} at block ${r.height.toLocaleString("en-US")}${
              BigInt(r.height) === rc.blockNumber ? ", <strong>the same block as this transaction</strong>" : ""
            }<br>${mono(r.note)}`,
          ]);
          receiptUrl = r.url;
        }
      } catch {
        /* another event */
      }
    }
    summary = crossed
      ? "One transaction changed both lanes: the title on the EVM lane and a receipt on the Native lane."
      : rc.contractAddress
        ? "This transaction deployed the Title Deed contract."
        : "The transaction succeeded.";
  } else {
    let reason: Hex | undefined;
    try {
      await client.call({ account: tx.from, to: tx.to!, data: tx.input, value: tx.value, gas: tx.gas, blockNumber: rc.blockNumber - 1n });
    } catch (e) {
      reason = revertDataOf(e);
    }
    rows.push([drill ? "what failed" : "why refused", explainRevert(reason)]);
    rows.push(["Native lane", "nothing written: the bridge call was undone together with the rest of the transaction"]);
    summary = drill
      ? "A rollback drill, failed on purpose. The whole transaction was undone on both lanes, as it should be."
      : "The whole transaction was undone. Only the gas fee was spent.";
  }

  const source =
    `Read just now from the public EVM RPC <code>${esc(EVM_RPC.replace("https://", ""))}</code>` +
    (ok ? "" : ", with the reason found by replaying the call at the block before it") +
    (receiptUrl ? `, and the receipt from the <a href="${esc(receiptUrl)}" target="_blank" rel="noopener">Native contract's public query</a>` : "") +
    ".";
  return { lane: "EVM", ok, good: ok || drill, verdict: ok ? "Success" : drill ? "Undone" : "Refused", summary, rows, source };
}

type NativeMsg = Record<string, unknown> & { "@type": string };

function describeMsg(m: NativeMsg, ctx: Ctx): string {
  const t = m["@type"];
  if (t.endsWith("MsgOpenEVMWindow")) {
    const targets = (m.allowed_targets as string[]) ?? [];
    const to = targets.length
      ? targets.map((a) => (a.toLowerCase() === ctx.titleDeed.toLowerCase() ? "Title Deed only" : mono(short(a, 8, 6)))).join(", ")
      : "any address";
    return `open an EVM window: up to ${m.max_txs} transaction${m.max_txs === "1" ? "" : "s"}, to ${to}, at most ${uqor(m.max_value as string)} in all, for ${m.blocks} blocks`;
  }
  if (t.endsWith("MsgCloseEVMWindow")) return "close the EVM window";
  if (t.endsWith("MsgSend")) {
    const amt = (m.amount as { amount: string; denom: string }[])?.[0];
    return `send ${amt ? uqor(amt.amount) : "QOR"} to ${who(ctx, m.to_address as string)}`;
  }
  if (t.includes("RegisterPQCKey")) return "register an ML-DSA-87 key, with a proof of possession";
  return mono(t.split(".").pop() ?? t);
}

async function checkNative(hash: string, ctx: Ctx): Promise<Result> {
  const url = `${REST}/cosmos/tx/v1beta1/txs/${hash}`;
  const r = await fetch(url);
  if (!r.ok) throw new Error(r.status === 404 ? "not found on the testnet" : `HTTP ${r.status}`);
  const j = (await r.json()) as {
    tx: { body: { messages: NativeMsg[]; extension_options: { "@type": string; pqc_signature?: string }[] }; auth_info: { fee: { amount: { amount: string }[] } } };
    tx_response: { code: number; height: string; timestamp: string; raw_log: string; events: { type: string; attributes: { key: string; value: string }[] }[] };
  };
  const t = j.tx_response;
  const ok = t.code === 0;
  const rows: Row[] = [];
  rows.push(["block", `${Number(t.height).toLocaleString("en-US")} · ${esc(new Date(t.timestamp).toUTCString().replace(" GMT", " UTC"))}`]);
  const signer = (j.tx.body.messages[0]?.sender ?? j.tx.body.messages[0]?.from_address) as string | undefined;
  if (signer) rows.push(["signed by", who(ctx, signer)]);
  j.tx.body.messages.forEach((m, i) => rows.push([j.tx.body.messages.length > 1 ? `action ${i + 1}` : "action", describeMsg(m, ctx)]));

  const hybrid = j.tx.body.extension_options.find((e) => e["@type"].includes("PQCHybridSignature"));
  const verified = t.events.find((e) => e.type === "pqc_hybrid_verify")?.attributes.find((a) => a.key === "status")?.value;
  if (hybrid?.pqc_signature) {
    const bytes = Math.floor((hybrid.pqc_signature.length * 3) / 4) - (hybrid.pqc_signature.match(/=+$/)?.[0].length ?? 0);
    rows.push(["signature", `classical key <strong>and</strong> ML-DSA-87 (${bytes.toLocaleString("en-US")} bytes)${verified ? `, ${esc(verified)} by the chain` : ""}`]);
  } else {
    rows.push(["signature", "classical key only"]);
  }
  const opened = t.events.find((e) => e.type === "pqc_evm_window_opened");
  if (opened) {
    const exp = opened.attributes.find((a) => a.key === "expiry_height")?.value;
    if (exp) rows.push(["window", `open until block ${Number(exp).toLocaleString("en-US")}`]);
  }
  rows.push(["fee", uqor(j.tx.auth_info.fee.amount[0]?.amount ?? "0")]);
  if (!ok) rows.push(["why refused", mono(t.raw_log.slice(0, 300))]);

  return {
    lane: "Native",
    ok,
    good: ok,
    verdict: ok ? "Success" : "Refused",
    summary: ok ? "A native QoreChain transaction, signed with both of the account's keys." : "The chain refused this transaction.",
    rows,
    source: `Read just now from the <a href="${esc(url)}" target="_blank" rel="noopener">raw transaction JSON</a> on the public REST endpoint.`,
  };
}

// ------------------------------------------------------------------- dialog

let ctxRef: () => Ctx | null = () => null;

function dialog() {
  return document.getElementById("checker") as HTMLDialogElement | null;
}

export async function openChecker(hash: string) {
  const dlg = dialog();
  const ctx = ctxRef();
  if (!dlg || !ctx) return;
  const body = dlg.querySelector<HTMLElement>(".checker-body")!;
  dlg.querySelector<HTMLElement>(".checker-hash")!.textContent = hash;
  dlg.dataset.state = "loading";
  body.innerHTML = `<p class="checker-loading"><svg class="mark spin" viewBox="0 0 40 40" aria-hidden="true"><use href="#mark" /></svg>Reading the testnet…</p>`;
  if (!dlg.open) dlg.showModal();
  const url = new URL(location.href);
  url.searchParams.set("tx", hash);
  history.replaceState(null, "", url);

  try {
    const res = /^0x[0-9a-fA-F]{64}$/.test(hash) ? await checkEvm(hash as Hex, ctx) : await checkNative(hash, ctx);
    dlg.dataset.state = res.good ? "ok" : "refused";
    body.innerHTML = `
      <div class="checker-verdict">
        <span class="stamp-mark ${res.good ? "ok" : ""}">${esc(res.verdict)}</span>
        <p><span class="lane ${res.lane.toLowerCase()}">${res.lane} lane</span> ${esc(res.summary)}</p>
      </div>
      <dl class="checker-rows">${res.rows.map(([k, v]) => `<dt>${esc(k)}</dt><dd>${v}</dd>`).join("")}</dl>
      <p class="checker-src">${res.source} Also on the <a href="${EXPLORER_TX}${esc(hash)}" target="_blank" rel="noopener">QoreChain explorer</a> (switch it to Testnet in its top bar).</p>`;
  } catch (e) {
    dlg.dataset.state = "error";
    body.innerHTML = `<p class="checker-error">Could not read this transaction: ${esc(e instanceof Error ? e.message.split("\n")[0] : String(e))}.</p>
      <p><button type="button" class="link-btn" data-retry>Try again</button> · <a href="${EXPLORER_TX}${esc(hash)}" target="_blank" rel="noopener">Open on the QoreChain explorer</a> (switch it to Testnet)</p>`;
  }
}

export function initChecker(getCtx: () => Ctx | null) {
  ctxRef = getCtx;
  const dlg = dialog();
  if (!dlg) return;
  document.addEventListener("click", (ev) => {
    const a = (ev.target as Element | null)?.closest?.<HTMLElement>("[data-tx]");
    if (a?.dataset.tx) {
      if ((ev as MouseEvent).metaKey || (ev as MouseEvent).ctrlKey) return; // let a new tab open the ?tx= link
      ev.preventDefault();
      openChecker(a.dataset.tx);
      return;
    }
    if ((ev.target as Element | null)?.closest?.("[data-retry]")) {
      const h = dlg.querySelector(".checker-hash")?.textContent;
      if (h) openChecker(h);
    }
  });
  dlg.addEventListener("click", (ev) => {
    if (ev.target === dlg) dlg.close(); // a click on the backdrop
  });
  dlg.querySelector("[data-close]")?.addEventListener("click", () => dlg.close());
  dlg.addEventListener("close", () => {
    const url = new URL(location.href);
    url.searchParams.delete("tx");
    history.replaceState(null, "", url);
  });
}
