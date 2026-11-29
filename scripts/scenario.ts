/**
 * scenario.ts - the full Title Deed story, run for real on the qorechain-diana
 * testnet, with every transaction recorded in web/public/run.json for the site.
 *
 *   1. The registrar puts a plot on the register (registrar's ML-DSA-87 signature).
 *   2. The seller signs TWO offers for the same plot: to buyer A and to buyer B.
 *   3. Buyer A pays: title, money and the Native receipt move in one transaction.
 *   4. Buyer B pays with the other offer: refused, and B's money never moves.
 *   5. Rollback drills: a Native receipt written, then the EVM side fails, and
 *      the other way round. Nothing changes on either lane.
 *   6. Leaked-key attacks: an attacker holds buyer A's classical key and tries
 *      every way to take the plot or the money.
 */
import { createHash } from "node:crypto";
import { mkdirSync, readFileSync, writeFileSync, existsSync } from "node:fs";
import { join } from "node:path";
import { generatePqcKeypair, pqcSign } from "@qorechain/sdk";
import { encodeFunctionData, parseEther, toHex, type Hex } from "viem";
import {
  CHAIN_ID,
  DEPLOY_FILE,
  EXPLORER_TX,
  RECEIPTS,
  ROOT,
  account,
  balanceUqor,
  broadcast,
  deployment,
  openWindow,
  pub,
  qor,
  sendMsg,
  sleep,
  wallet,
} from "./lib.js";
import { ABI, BYTECODE, fees, mldsa, plot, read, receipt, receiptCount, replyReceiptId, sendScoped, signBytes, why, revertData, decodeRevert, chainError } from "./chain.js";
import { evmWindowCost } from "@qorechain/evm";
import { evmToQor } from "@qorechain/sdk";

const RUN_FILE = join(ROOT, "web", "public", "run.json");
const sha256 = (s: string) => ("0x" + createHash("sha256").update(s).digest("hex")) as Hex;

type TxRec = { label: string; lane: "native" | "evm"; hash: string; status: "success" | "reverted" | "refused"; reason?: string };
type StepRec = { key: string; title: string; txs: TxRec[]; facts: Record<string, string> };
type Run = {
  network: string;
  evmChainId: number;
  contract: string;
  contractQor: string;
  receiptsContract: string;
  deployTx: string;
  ranAt: string;
  accounts: Record<string, { evm: string; qor: string }>;
  plotId: string;
  price: string;
  steps: StepRec[];
  attacks: { key: string; attempt: string; how: string; expected: string; result: string; blocked: boolean; tx?: string }[];
};

const log = (s: string) => console.log(s);
const link = (h: string) => `${EXPLORER_TX}${h}`;

export async function deploy(): Promise<void> {
  if (existsSync(DEPLOY_FILE)) {
    log(`already deployed: ${deployment().titleDeed}`);
    return;
  }
  const registrar = await account("registrar");
  const f = await fees();
  const gas = 4_000_000n;
  // A window with no target list: contract creation is refused under allowed_targets.
  const w = await openWindow(registrar, { blocks: 200, maxTxs: 1, maxValueUqor: evmWindowCost({ gas, maxFeePerGas: f.maxFeePerGas }) + 1000n });
  log(`registrar window (hybrid ML-DSA-87): ${w}`);
  await sleep(7000);
  const hash = await wallet(registrar).deployContract({
    abi: ABI,
    bytecode: BYTECODE,
    args: [registrar.evm, RECEIPTS, CHAIN_ID],
    gas,
    ...f,
  });
  const r = await pub.waitForTransactionReceipt({ hash });
  if (r.status !== "success" || !r.contractAddress) throw new Error(`deploy failed: ${hash}`);
  mkdirSync(join(ROOT, "deployments"), { recursive: true });
  const out = { titleDeed: r.contractAddress, titleDeedQor: evmToQor(r.contractAddress), deployTx: hash, windowTx: w, block: Number(r.blockNumber) };
  writeFileSync(DEPLOY_FILE, JSON.stringify(out, null, 2) + "\n");
  log(`TitleDeed ${r.contractAddress}  (${out.titleDeedQor})  ${link(hash)}`);
}

/** Native transfer, signed classically only, from an account whose ML-DSA-87 key is registered. */
async function tryClassicalTransfer(from: Awaited<ReturnType<typeof account>>, to: string): Promise<string> {
  try {
    const h = await broadcast(from, [sendMsg(from.cosmos, to, 100_000n)], "classical");
    return `ACCEPTED ${h}`;
  } catch (e) {
    return chainError((e as Error).message);
  }
}

export async function demo(): Promise<void> {
  const [registrar, seller, buyerA, buyerB, mallory] = await Promise.all(
    ["registrar", "seller", "buyerA", "buyerB", "mallory"].map((n) => account(n)),
  );
  const dep = deployment();
  const price = parseEther(process.env.PRICE_QOR ?? "1");
  const run: Run = {
    network: CHAIN_ID,
    evmChainId: 9800,
    contract: dep.titleDeed,
    contractQor: dep.titleDeedQor,
    receiptsContract: RECEIPTS,
    deployTx: dep.deployTx,
    ranAt: new Date().toISOString(),
    accounts: Object.fromEntries(
      [["registrar", registrar], ["seller", seller], ["buyerA", buyerA], ["buyerB", buyerB], ["mallory", mallory]].map(([n, a]) => [
        n as string,
        { evm: (a as typeof seller).evm, qor: (a as typeof seller).cosmos },
      ]),
    ),
    plotId: "",
    price: `${Number(price) / 1e18} QOR`,
    steps: [],
    attacks: [],
  };
  const save = () => {
    mkdirSync(join(ROOT, "web", "public"), { recursive: true });
    writeFileSync(RUN_FILE, JSON.stringify(run, null, 2) + "\n");
  };

  // ---- 1. register the plot
  const label = process.env.PLOT_LABEL ?? "Khasra 112/4, Gomti Nagar, Lucknow (sample)";
  const record = readFileSync(join(ROOT, "docs", "samples", "khatauni-112-4.txt"), "utf8");
  const docHash = sha256(record);
  const nextId = (await read<bigint>("plotCount")) + 1n;
  const regText = await read<string>("registerText", [nextId, seller.evm, docHash, label]);
  const regSig = mldsa(registrar, await signBytes(regText));
  const countBefore = await receiptCount();
  log(`\n1. registrar signs plot ${nextId} for the seller (ML-DSA-87, ${(regSig.length - 2) / 2} bytes)`);
  const reg = await sendScoped(registrar, [{ functionName: "register", args: [seller.evm, docHash, label, regSig] }]);
  const p1 = await plot(nextId);
  const regReply = await read<Hex>("receiptReply", [nextId, 0n]);
  const regReceiptId = replyReceiptId(regReply);
  run.plotId = nextId.toString();
  run.steps.push({
    key: "register",
    title: "The registrar puts the plot on the register",
    txs: [
      { label: "registrar opens a scoped EVM window (hybrid ML-DSA-87 signature)", lane: "native", hash: reg.windowTx, status: "success" },
      { label: "register: title on EVM + receipt on Native, one transaction", lane: "evm", hash: reg.txs[0].hash, status: reg.txs[0].status, reason: reg.txs[0].reason },
    ],
    facts: {
      plot: `${nextId}`,
      label,
      owner: p1.owner,
      "record sha256": docHash,
      "Native receipt": regReceiptId ? `#${regReceiptId}` : "?",
      "receipts before → after": `${countBefore} → ${await receiptCount()}`,
    },
  });
  save();
  log(`   owner ${p1.owner}, receipt #${regReceiptId}  ${link(reg.txs[0].hash)}`);

  // ---- 2. the seller signs two offers for the same plot
  const deed = readFileSync(join(ROOT, "docs", "samples", "sale-deed-112-4.txt"), "utf8");
  const deedHash = sha256(deed);
  const deadline = BigInt(Math.floor(Date.now() / 1000) + 3600);
  const textA = await read<string>("offerText", [nextId, 0n, buyerA.evm, price, deadline, deedHash]);
  const textB = await read<string>("offerText", [nextId, 0n, buyerB.evm, price, deadline, deedHash]);
  const sigA = mldsa(seller, await signBytes(textA));
  const sigB = mldsa(seller, await signBytes(textB));
  writeFileSync(join(ROOT, "web", "public", "offer-a.txt"), textA + "\n");
  run.steps.push({
    key: "offers",
    title: "The seller signs two offers for the same plot",
    txs: [],
    facts: {
      "offer to buyer A": `${(sigA.length - 2) / 2}-byte ML-DSA-87 signature`,
      "offer to buyer B": `${(sigB.length - 2) / 2}-byte ML-DSA-87 signature`,
      "deed sha256": deedHash,
      "valid until": new Date(Number(deadline) * 1000).toISOString(),
      "signed text (offer to A)": textA,
    },
  });
  save();
  log(`\n2. seller signed offers to A and B for plot ${nextId}`);

  // ---- 3. buyer A pays
  const sellerBefore = await pub.getBalance({ address: seller.evm as Hex });
  const cBefore = await receiptCount();
  log(`\n3. buyer A pays ${qor(price / 1_000_000_000_000n)} QOR`);
  const a = await sendScoped(buyerA, [{ functionName: "buy", args: [nextId, 0n, deadline, deedHash, sigA], value: price }]);
  const p2 = await plot(nextId);
  const saleReply = await read<Hex>("receiptReply", [nextId, 1n]);
  const saleReceiptId = replyReceiptId(saleReply);
  const saleReceipt = saleReceiptId ? await receipt(saleReceiptId) : null;
  const sellerAfter = await pub.getBalance({ address: seller.evm as Hex });
  run.steps.push({
    key: "sale",
    title: "Buyer A pays: title, money and receipt move together",
    txs: [
      { label: "buyer A opens a window: 1 transaction, to TitleDeed only, price plus fee", lane: "native", hash: a.windowTx, status: "success" },
      { label: "buy: title to A + seller paid + Native receipt, one transaction", lane: "evm", hash: a.txs[0].hash, status: a.txs[0].status, reason: a.txs[0].reason },
    ],
    facts: {
      "owner now": p2.owner,
      "seller received": `${(Number(sellerAfter - sellerBefore) / 1e18).toFixed(6)} QOR`,
      "receipts before → after": `${cBefore} → ${await receiptCount()}`,
      "Native receipt": saleReceipt ? `#${saleReceipt.id} "${saleReceipt.note}" from ${saleReceipt.sender} at block ${saleReceipt.height}` : "?",
    },
  });
  save();
  log(`   owner ${p2.owner}  ${link(a.txs[0].hash)}`);

  // ---- 4. buyer B pays with the other offer
  const bBefore = await pub.getBalance({ address: buyerB.evm as Hex });
  const cBefore2 = await receiptCount();
  log(`\n4. buyer B pays with the second offer`);
  const b = await sendScoped(buyerB, [{ functionName: "buy", args: [nextId, 0n, deadline, deedHash, sigB], value: price, expectRevert: true }]);
  const bAfter = await pub.getBalance({ address: buyerB.evm as Hex });
  const bRcpt = await pub.getTransactionReceipt({ hash: b.txs[0].hash });
  const bGas = bRcpt.gasUsed * bRcpt.effectiveGasPrice;
  run.steps.push({
    key: "double-sale",
    title: "Buyer B pays with the second offer: refused",
    txs: [
      { label: "buyer B opens a window", lane: "native", hash: b.windowTx, status: "success" },
      { label: "buy with the second offer", lane: "evm", hash: b.txs[0].hash, status: b.txs[0].status, reason: b.txs[0].reason },
    ],
    facts: {
      "owner still": (await plot(nextId)).owner,
      "buyer B spent": `${(Number(bBefore - bAfter) / 1e18).toFixed(6)} QOR, all of it fees: ${(Number(bBefore - bAfter - bGas) / 1e18).toFixed(6)} to open the window, ${(Number(bGas) / 1e18).toFixed(6)} gas for the refused buy. The ${(Number(price) / 1e18).toString()} QOR price never left.`,
      "receipts before → after": `${cBefore2} → ${await receiptCount()}`,
    },
  });
  save();
  log(`   ${b.txs[0].status} ${b.txs[0].reason}  ${link(b.txs[0].hash)}`);

  // ---- 5. rollback drills
  const cBefore3 = await receiptCount();
  log(`\n5. rollback drills`);
  const d = await sendScoped(registrar, [
    { functionName: "drill", args: [nextId], expectRevert: true },
    { functionName: "drillNativeRefuses", args: [nextId], expectRevert: true },
  ]);
  run.steps.push({
    key: "drills",
    title: "Rollback drills: one lane fails, neither changes",
    txs: [
      { label: "window", lane: "native", hash: d.windowTx, status: "success" },
      { label: "drill: Native receipt written, then the EVM side fails", lane: "evm", hash: d.txs[0].hash, status: d.txs[0].status, reason: d.txs[0].reason },
      { label: "drillNativeRefuses: title moved on EVM, then Native refuses", lane: "evm", hash: d.txs[1].hash, status: d.txs[1].status, reason: d.txs[1].reason },
    ],
    facts: {
      "owner still": (await plot(nextId)).owner,
      "receipts before → after": `${cBefore3} → ${await receiptCount()}`,
    },
  });
  save();
  log(`   ${d.txs.map((t) => `${t.status} ${t.reason}`).join(" | ")}`);

  // ---- 6. leaked-key attacks on buyer A, the new owner
  log(`\n6. attacker holds buyer A's classical (secp256k1) key`);
  const attacks: Run["attacks"] = [];

  // 6a. move A's QOR on the native lane, classical signature only
  const r6a = await tryClassicalTransfer(buyerA, mallory.cosmos);
  attacks.push({
    key: "native-transfer",
    attempt: "Send buyer A's QOR to the attacker",
    how: "native MsgSend signed with the classical key only",
    expected: "refused by the chain: A has an ML-DSA-87 key, so every native tx needs both signatures",
    result: r6a,
    blocked: !r6a.startsWith("ACCEPTED"),
  });

  // 6b. open an EVM window with the classical key only
  let r6b: string;
  try {
    const { openEvmWindowMsg } = await import("@qorechain/sdk");
    const h = await broadcast(buyerA, [openEvmWindowMsg({ sender: buyerA.cosmos, blocks: 100, maxTxs: 5, maxValue: 5_000_000n })], "classical");
    r6b = `ACCEPTED ${h}`;
  } catch (e) {
    r6b = chainError((e as Error).message);
  }
  attacks.push({
    key: "open-window",
    attempt: "Open an EVM window on buyer A's account",
    how: "MsgOpenEVMWindow signed with the classical key only",
    expected: "refused by the chain: opening a window needs the hybrid signature",
    result: r6b,
    blocked: !r6b.startsWith("ACCEPTED"),
  });

  // 6c. send an EVM transaction from A's account (A's window was used up by the purchase)
  let r6c: string;
  try {
    const f = await fees();
    const h = await wallet(buyerA).sendTransaction({ to: mallory.evm as Hex, value: 100_000_000_000_000_000n, gas: 21000n, ...f });
    r6c = `ACCEPTED ${h}`;
  } catch (e) {
    r6c = chainError(why(e));
  }
  attacks.push({
    key: "evm-send",
    attempt: "Send QOR from buyer A's account on the EVM lane",
    how: "an Ethereum-style transaction signed with A's secp256k1 key",
    expected: "refused: A's only window admitted one transaction, to TitleDeed, and it is used",
    result: r6c,
    blocked: !r6c.startsWith("ACCEPTED"),
  });

  // 6d/6e. from the attacker's own account: a forged sale of A's plot, and a replay of the old offer
  const forgedText = await read<string>("offerText", [nextId, 1n, mallory.evm, 1_000_000_000_000n, deadline, deedHash]);
  const forged = toHex(pqcSign(generatePqcKeypair().secretKey, await signBytes(forgedText)));
  const m = await sendScoped(mallory, [
    { functionName: "buy", args: [nextId, 1n, deadline, deedHash, forged], value: 1_000_000_000_000n, expectRevert: true },
    { functionName: "buy", args: [nextId, 0n, deadline, deedHash, sigB], value: price, expectRevert: true },
  ]);
  attacks.push({
    key: "forged-offer",
    attempt: "Sell buyer A's plot to the attacker for 0.000001 QOR",
    how: "a sale offer signed with an ML-DSA-87 key the attacker made (A's real one never left A)",
    expected: "refused by TitleDeed: pqcVerify checks the offer against the key A registered on chain",
    result: `${m.txs[0].status}: ${m.txs[0].reason}`,
    blocked: m.txs[0].status === "reverted",
    tx: m.txs[0].hash,
  });
  attacks.push({
    key: "replay-offer",
    attempt: "Reuse the seller's old offer (to buyer B) to take the plot",
    how: "submit the second offer again, now that A owns the plot",
    expected: "refused: the offer names sale 1 and the old owner, and the title has moved",
    result: `${m.txs[1].status}: ${m.txs[1].reason}`,
    blocked: m.txs[1].status === "reverted",
    tx: m.txs[1].hash,
  });

  // 6f. replace A's ML-DSA-87 key with the attacker's, classical signature only
  let r6f: string;
  try {
    const { buildRegisterPqcKeyMsg, signProofOfPossession } = await import("@qorechain/sdk");
    const kp = generatePqcKeypair();
    const pop = signProofOfPossession({ chainId: CHAIN_ID, account: buyerA.cosmos, keypair: kp });
    const h = await broadcast(buyerA, [buildRegisterPqcKeyMsg(buyerA.cosmos, { pqcKeypair: kp, proofOfPossession: pop })], "classical");
    r6f = `ACCEPTED ${h}`;
  } catch (e) {
    r6f = chainError((e as Error).message);
  }
  attacks.push({
    key: "replace-key",
    attempt: "Replace buyer A's ML-DSA-87 key with the attacker's",
    how: "MsgRegisterPQCKey for a new key, signed with the classical key only",
    expected: "refused by the chain: the account already has a key; changing it needs the old one",
    result: r6f,
    blocked: !r6f.startsWith("ACCEPTED"),
  });

  // 6g. a fake title: the registrar's classical key leaked too
  const fakeText = await read<string>("registerText", [(await read<bigint>("plotCount")) + 1n, mallory.evm, docHash, "Khasra 112/4, Gomti Nagar, Lucknow (sample)"]);
  const fakeSig = toHex(pqcSign(generatePqcKeypair().secretKey, await signBytes(fakeText)));
  const m2 = await sendScoped(mallory, [
    { functionName: "register", args: [mallory.evm, docHash, "Khasra 112/4, Gomti Nagar, Lucknow (sample)", fakeSig], expectRevert: true },
  ]);
  attacks.push({
    key: "fake-title",
    attempt: "Put a second title for the same plot on the register, in the attacker's name",
    how: "a registration signed with an ML-DSA-87 key that is not the registrar's",
    expected: "refused by TitleDeed: only the registrar's registered key can create a title",
    result: `${m2.txs[0].status}: ${m2.txs[0].reason}`,
    blocked: m2.txs[0].status === "reverted",
    tx: m2.txs[0].hash,
  });

  run.attacks = attacks;
  run.steps.push({
    key: "attacks",
    title: "An attacker with buyer A's classical key",
    txs: [
      { label: "attacker's own window (for the two contract attempts)", lane: "native", hash: m.windowTx, status: "success" },
      { label: "attacker's window (fake title)", lane: "native", hash: m2.windowTx, status: "success" },
    ],
    facts: {
      "attempts": String(attacks.length),
      "blocked": String(attacks.filter((x) => x.blocked).length),
      "owner still": (await plot(nextId)).owner,
    },
  });
  save();
  for (const x of attacks) log(`   ${x.blocked ? "BLOCKED" : "NOT BLOCKED"}  ${x.attempt}: ${x.result}`);
  log(`\nrun written to ${RUN_FILE}`);
}

export async function fundAll(): Promise<void> {
  const registrar = await account("registrar");
  const want: Record<string, bigint> = { seller: 1_000_000n, buyerA: 4_000_000n, buyerB: 4_000_000n, mallory: 3_000_000n };
  for (const [n, amt] of Object.entries(want)) {
    const a = await account(n);
    const have = await balanceUqor(a.cosmos);
    if (have >= amt) continue;
    const h = await broadcast(registrar, [sendMsg(registrar.cosmos, a.cosmos, amt - have)], "hybrid");
    log(`sent ${qor(amt - have)} QOR to ${n}  ${h}`);
    await sleep(6000);
  }
}

export { encodeFunctionData, revertData, decodeRevert };
