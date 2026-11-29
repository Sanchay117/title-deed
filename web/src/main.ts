import "./style.css";
import { decodeAbiParameters, type Hex } from "viem";
// Public QoreChain testnet endpoints. Since 28 Nov 2026 they answer browsers
// directly (CORS), so this page reads the chain with no server in between.
import { REST, TITLE_DEED_ABI as abi, client, initChecker, openChecker } from "./checker";
import { initTry } from "./try";

const REPO = "https://github.com/Sanchay117/title-deed";

type TxRec = { label: string; lane: "native" | "evm"; hash: string; status: string; reason?: string };
type Step = { key: string; title: string; txs: TxRec[]; facts: Record<string, string> };
type Attack = { key: string; attempt: string; how: string; expected: string; result: string; blocked: boolean; tx?: string };
type Run = {
  network: string;
  contract: Hex;
  contractQor: string;
  receiptsContract: string;
  deployTx: string;
  ranAt: string;
  accounts: Record<string, { evm: string; qor: string }>;
  plotId: string;
  price: string;
  steps: Step[];
  attacks: Attack[];
};

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T | null;
const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
const short = (h: string, a = 6, b = 4) => (h.length > a + b + 1 ? `${h.slice(0, a)}…${h.slice(-b)}` : h);
// every transaction opens the in-page checker (a cmd/ctrl-click opens it in a new tab)
const txLink = (h: string) => `<a class="hash" href="?tx=${esc(h)}" data-tx="${esc(h)}" title="Check this transaction live">${esc(short(h, 10, 6))}</a>`;
const setText = (id: string, v: string) => {
  const el = $(id);
  if (el && el.textContent !== v) {
    el.textContent = v;
    el.classList.remove("fresh");
    void (el as unknown as SVGElement).getBoundingClientRect();
    el.classList.add("fresh");
  }
};

/** A chain error as recorded: drop a clause the node repeated (whole or cut short) at the end. */
function tidy(reason: string): string {
  const parts = reason.split(": ");
  while (parts.length > 1) {
    const last = parts[parts.length - 1];
    if (!parts.slice(0, -1).some((p) => p.startsWith(last))) break;
    parts.pop();
  }
  return parts.join(": ");
}

/** A revert that wraps Error(string), e.g. BridgeCallFailed(0x08c379a0…), shown as its message. */
function readable(reason: string): string {
  const m = reason.match(/^(\w+)\((0x08c379a0[0-9a-fA-F]+)\)$/);
  if (!m) return tidy(reason);
  try {
    const [msg] = decodeAbiParameters([{ type: "string" }], `0x${m[2].slice(10)}` as Hex);
    return `${m[1]}: "${msg}"`;
  } catch {
    return reason;
  }
}

/** Run a callback once, the first time an element scrolls into view. */
function whenSeen(els: Iterable<Element>, cb: (el: Element) => void, threshold = 0.3) {
  const io = new IntersectionObserver(
    (es) =>
      es.forEach((e) => {
        if (!e.isIntersecting) return;
        io.unobserve(e.target);
        cb(e.target);
      }),
    { threshold },
  );
  for (const el of els) io.observe(el);
}

function stampSeal() {
  const seal = document.querySelector(".seal");
  seal?.classList.remove("stamp");
  void (seal as SVGElement | null)?.getBoundingClientRect();
  seal?.classList.add("stamp");
}

/** Who is who, in words, for an address that appears in the run. */
function nameOf(run: Run, addr: string): string {
  const a = addr.toLowerCase();
  for (const [n, v] of Object.entries(run.accounts)) {
    if (v.evm.toLowerCase() === a || v.qor === addr) return { buyerA: "buyer A", buyerB: "buyer B", mallory: "the attacker" }[n] ?? n;
  }
  return short(addr);
}

/** The EVM window (a native, ML-DSA-87-signed tx) that admitted an EVM tx in the run. */
function windowFor(run: Run, hash: string): string | undefined {
  for (const s of run.steps) {
    const i = s.txs.findIndex((t) => t.hash === hash);
    if (i > 0) return [...s.txs.slice(0, i)].reverse().find((t) => t.lane === "native" && /window/.test(t.label))?.hash;
  }
  const atk = run.attacks.find((a) => a.tx === hash);
  if (atk) {
    const wins = run.steps.find((s) => s.key === "attacks")?.txs.filter((t) => /window/.test(t.label)) ?? [];
    return (atk.key === "fake-title" ? wins.find((t) => /fake title/.test(t.label)) : wins.find((t) => !/fake title/.test(t.label)))?.hash;
  }
  return undefined;
}

const STORY: Record<string, string> = {
  register:
    "The registrar signs the plot onto the register with its ML-DSA-87 key. One transaction writes the title on the EVM lane and a receipt in the Native receipt book.",
  offers:
    "Here is the old trick: the seller signs an offer to buyer A and another to buyer B, for the same plot, at the same time. Both signatures are valid.",
  sale:
    "Buyer A pays. In one transaction the contract checks the seller's signature, moves the title to A, writes the receipt on the Native lane and pays the seller.",
  "double-sale":
    "Buyer B pays with the second offer. The title has already moved, so the contract refuses, and the whole transaction is undone: B's money never leaves B's account. B pays only the gas.",
  drills:
    "Two drills prove the two lanes cannot drift apart. In the first, the Native receipt is written and then the EVM side fails. In the second, the title moves and then the Native contract refuses. Either way, neither lane changes.",
  attacks:
    "An attacker steals buyer A's classical key the day after the sale. Every way they try to take the plot or the money is refused, by the chain or by the contract.",
};

function stampFor(s: Step): string {
  if (s.key === "double-sale") return `<span class="stamp-mark">Refused</span>`;
  if (s.key === "sale") return `<span class="stamp-mark ok">Sold</span>`;
  if (s.key === "drills") return `<span class="stamp-mark ok">Undone</span>`;
  if (s.key === "attacks") return `<span class="stamp-mark ok">Blocked</span>`;
  return "";
}

function renderSteps(run: Run) {
  const ol = $("steps");
  if (!ol) return;
  ol.innerHTML = run.steps
    .map((s) => {
      const facts = Object.entries(s.facts)
        .filter(([k]) => !k.startsWith("signed text"))
        .map(([k, v]) => `<dt>${esc(k)}</dt><dd>${esc(/^0x[0-9a-fA-F]{40}$/.test(v) ? `${nameOf(run, v)} (${v})` : v)}</dd>`)
        .join("");
      const txs = s.txs
        .map(
          (t) =>
            `<li><span class="lane ${t.lane}">${t.lane}</span><span class="status ${esc(t.status)}">${esc(t.status)}</span>${txLink(t.hash)}<span>${esc(t.label)}</span>${
              t.reason ? `<code>${esc(readable(t.reason))}</code>` : ""
            }</li>`,
        )
        .join("");
      return `<li class="step" data-key="${esc(s.key)}"><div>${stampFor(s)}<h3>${esc(s.title)}</h3><p>${esc(STORY[s.key] ?? "")}</p>${
        txs ? `<ul class="txs">${txs}</ul>` : ""
      }<dl class="facts">${facts}</dl></div></li>`;
    })
    .join("");
  whenSeen(ol.querySelectorAll(".step"), (el) => el.classList.add("in"), 0.35);
}

function renderAttacks(run: Run) {
  const tb = $("attack-rows");
  if (!tb) return;
  tb.innerHTML = run.attacks
    .map(
      (a, i) =>
        `<tr style="--i:${i}"><td>${esc(a.attempt)}</td><td>${esc(a.how)}</td><td><span class="verdict ${a.blocked ? "blocked" : "open"}">${
          a.blocked ? "blocked" : "NOT blocked"
        }</span><div class="result">${esc(readable(a.result))}</div>${a.tx ? `<div>${txLink(a.tx)}</div>` : ""}</td></tr>`,
    )
    .join("");
  whenSeen([tb], (el) => el.classList.add("in"), 0.15);
  const n = run.attacks.filter((a) => a.blocked).length;
  setText("live-attacks", `${n} of ${run.attacks.length}`);
  $("live-attacks")?.classList.toggle("ok", n === run.attacks.length);
}

function renderProof(run: Run) {
  const dl = $("proof-facts");
  if (!dl) return;
  const rows: [string, string][] = [
    ["network", `${run.network} (EVM chain id 9800)`],
    ["TitleDeed (EVM)", `${run.contract}<br>${run.contractQor}`],
    ["deploy tx", txLink(run.deployTx)],
    ["Native receipt book", `qday-receipts ${run.receiptsContract} (governance proposal 40, code 865, no admin)`],
    ...Object.entries(run.accounts).map(([n, a]) => [`account: ${n}`, `${a.evm}<br>${a.qor}`] as [string, string]),
    ["run recorded", run.ranAt],
    ["source", `<a href="${REPO}">${REPO}</a>`],
  ];
  dl.innerHTML = rows.map(([k, v]) => `<dt>${esc(k)}</dt><dd>${v}</dd>`).join("");
}

// ------------------------------------------------------------- live reads

async function nativeReceipt(id: number) {
  const q = btoa(JSON.stringify({ receipt: { id } }));
  const r = await fetch(`${REST}/cosmwasm/wasm/v1/contract/${RUN?.receiptsContract}/smart/${q}`);
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
  return ((await r.json()) as { data: { id: number; sender: string; note: string; height: number } }).data;
}

let RUN: Run | null = null;

async function refreshPlot(stamp: boolean) {
  if (!RUN?.plotId) return;
  const id = BigInt(RUN.plotId);
  const [owner, sales, , label] = await client.readContract({ address: RUN.contract, abi, functionName: "plot", args: [id] });
  setText("live-plot-id", `#${id}`);
  setText("live-owner", `${nameOf(RUN, owner)}`);
  setText("pl-plot", `plot ${id}`);
  // the plate has room for about 30 characters: drop trailing ", place" parts until it fits
  let place = label.replace(/ \(sample\)$/, "");
  while (place.length > 30 && place.includes(", ")) place = place.slice(0, place.lastIndexOf(", "));
  setText("pl-label", place.slice(0, 30));
  setText("pl-owner", `${owner.slice(0, 12)}…${owner.slice(-8)}`);
  setText("pl-sales", `${sales} sale${sales === 1n ? "" : "s"} · ${nameOf(RUN, owner)}`);
  if (sales > 0n) {
    const reply = await client.readContract({ address: RUN.contract, abi, functionName: "receiptReply", args: [id, sales] });
    const json = JSON.parse(new TextDecoder().decode(Uint8Array.from((reply.slice(2).match(/../g) ?? []).map((b) => parseInt(b, 16))))) as { id?: number };
    if (json.id) {
      const r = await nativeReceipt(json.id);
      setText("live-receipt", `#${r.id} at block ${r.height}`);
      setText("pl-receipt", `receipt #${r.id}`);
      const m = r.note.match(/p=(\d+) n=(\d+) from=([0-9a-f]+) to=([0-9a-f]+) uqor=(\d+)/);
      if (m) {
        setText("pl-note1", `TD1 sale p=${m[1]} n=${m[2]} · ${(Number(m[5]) / 1e6).toFixed(2)} QOR`);
        setText("pl-note2", `from 0x${m[3].slice(0, 10)}…${m[3].slice(-6)}`);
        setText("pl-note3", `to   0x${m[4].slice(0, 10)}…${m[4].slice(-6)}`);
      }
      setText("pl-height", `block ${r.height} · sender = TitleDeed`);
    }
  }
  if (stamp) stampSeal();
}

async function tickBlock() {
  try {
    setText("live-block", (await client.getBlockNumber()).toLocaleString("en-US"));
  } catch {
    setText("live-block", "unreachable");
  }
}

function motion() {
  // the hero is cut in on load; headings are cut in as they scroll into view
  requestAnimationFrame(() => document.body.classList.add("ready"));
  const cuts = document.querySelectorAll(".section-head h2, .big-number, .bridge h2, .close-text p");
  cuts.forEach((el) => el.classList.add("cut"));
  whenSeen(cuts, (el) => el.classList.add("in"), 0.4);
  // the seal comes down on the plates the first time they are seen
  whenSeen(document.querySelectorAll(".plates"), () => {
    document.querySelector(".plates")?.classList.add("in");
    setTimeout(stampSeal, 700);
  }, 0.45);
}

async function main() {
  motion();
  tickBlock();
  setInterval(tickBlock, 4000);
  try {
    const r = await fetch("/run.json", { cache: "no-store" });
    if (!r.ok) throw new Error("no run yet");
    RUN = (await r.json()) as Run;
  } catch {
    $("steps")!.innerHTML = `<li class="empty">The testnet run has not been recorded yet.</li>`;
    return;
  }
  $("run-date")!.textContent = new Date(RUN.ranAt).toUTCString().replace(" GMT", " UTC");
  const run = RUN;
  initChecker(() => ({
    receiptsContract: run.receiptsContract,
    titleDeed: run.contract,
    titleDeedQor: run.contractQor,
    nameOf: (a) => nameOf(run, a),
    windowFor: (h) => windowFor(run, h),
  }));
  const sale = RUN.steps.find((s) => s.key === "sale")?.txs.find((t) => t.lane === "evm");
  if (sale)
    document.querySelectorAll<HTMLAnchorElement>("#hero-tx, .sale-link").forEach((a) => {
      a.href = `?tx=${sale.hash}`;
      a.dataset.tx = sale.hash;
    });
  const asked = new URLSearchParams(location.search).get("tx");
  if (asked && /^(0x)?[0-9a-fA-F]{64}$/.test(asked)) openChecker(asked);
  const repo = $<HTMLAnchorElement>("repo-link");
  if (repo) repo.href = REPO;
  renderSteps(RUN);
  renderAttacks(RUN);
  renderProof(RUN);
  const second = RUN.steps.find((s) => s.key === "double-sale")?.txs.find((t) => t.lane === "evm");
  if (second && RUN.accounts.mallory)
    initTry({
      contract: run.contract,
      plotId: BigInt(run.plotId),
      attacker: run.accounts.mallory.evm as Hex,
      doubleSaleTx: second.hash as Hex,
      nameOf: (a) => nameOf(run, a),
    });
  fetch("/offer-a.txt")
    .then((x) => (x.ok ? x.text() : ""))
    .then((t) => t && ($("offer-text")!.textContent = t));
  try {
    await refreshPlot(false);
  } catch {
    setText("live-owner", "read failed, retrying");
    setTimeout(() => refreshPlot(false).catch(() => {}), 5000);
  }
  document.querySelectorAll("[data-replay]").forEach((b) => b.addEventListener("click", () => refreshPlot(true).catch(() => {})));
  setInterval(() => refreshPlot(false).catch(() => {}), 20000);
}

main();
