# Submission: Title Deed

Answers for the build.qorechain.io project form, in the order judges read them. Check each field against the form's limits.

## Project name

Title Deed

## Category

Cross-VM

## Tagline (15 words)

Land buyers get the title in the same transaction they pay. Nobody can sell it twice.

## About

A family in Lucknow pays for a plot. The money goes through a bank and the title through a registrar: two systems, two moments. In that gap a seller can take the money and sell the same plot again. 66% of civil cases in India's district courts are about land or property (DAKSH survey of 9,000 litigants, 2016).

So I built Title Deed, a land register where the money, the title and a public receipt move in one transaction, or nothing moves.

1. The seller signs the offer in plain words (plot, buyer, price, deadline) with a post-quantum ML-DSA-87 key, in QoreX's message-signing format. (In the demo run, test keys held by the CLI sign it.)
2. The buyer pays from a window that can only reach Title Deed, once, for the price.
3. One transaction checks the seller's signature, moves the title on the EVM lane, writes a receipt on the Native lane and pays the seller. If any part fails, all of it is undone.

A stolen classical key sells nothing: every change of title needs the owner's ML-DSA-87 signature, checked on chain.

Proof, on the diana testnet on 29 Nov: buyer A bought plot 1, and the title and Native receipt #76 changed in the same block. Buyer B paid with a second offer for the same plot and was refused; B's money never left. Two rollback drills undid both lanes. An attacker holding buyer A's classical key tried 7 ways and was refused 7 times. On the site you can try it yourself: forge the owner's signature with a fresh post-quantum key and watch the live contract refuse it.

Try it, no wallet: https://title-deed.vercel.app/ · Video: https://youtu.be/x6gMcF6n_iA · Code: https://github.com/Sanchay117/title-deed

## What to try

Open https://title-deed.vercel.app/ and press "Try to take the plot". Forge the owner's signature with a fresh post-quantum key made in your browser, or replay buyer B's real payment: the live contract refuses both, and the chain shows you why. Then press "See the real sale" and click any transaction to check it live. About two minutes, no wallet.

## How it's made

Why two VMs: the receipt goes into `qday-receipts`, a public receipt book on the Native lane with no admin, which Title Deed does not own. The registry can't quietly rewrite a sale afterwards, and the cross-VM call makes writing that receipt part of the sale itself.

- **Cross-VM bridge** to `qday-receipts`: the title (EVM) and the receipt (Native) change in the same transaction or neither does. Shown both ways on testnet: sales that wrote both, and two drills where one lane failed and both were undone.
- **pqcVerify**: the contract checks the seller's and the registrar's ML-DSA-87 signatures. The signed text names the registry, plot, sale number, buyer, price, deadline and deed hash, so an offer can't be reused on another plot, sale, buyer or contract.
- **pqcKeyStatus**: the contract reads the signer's registered key and refuses keys never proven.
- **Scoped EVM windows**: the buyer's window admits one transaction, to Title Deed only, for at most the price plus fee.
- **Hybrid ML-DSA-87 transactions and key registration**: a classical key alone can't move QOR, open a window or replace the key.
- **QoreX message signing**: the offer the contract checks is the plain text the seller reads and signs.

Threat model: an attacker who has stolen a buyer's classical key. The demo ran seven such attacks on testnet; the README lists each with its transaction or the chain's refusal. The contract has 20 Foundry tests, including the double sale, forged and expired offers, an old offer after the title comes back, and both rollback directions.

The site reads everything live from the public RPC and REST endpoints, with no server. Clicking a transaction opens a check that follows an EVM call across to the receipt it wrote on the Native lane. "Try to take the plot" makes an ML-DSA-87 key in the browser with `@qorechain/pqc`, signs the contract's own offer text, and simulates the purchase against the live contract: `pqcVerify` confirms the forged signature is genuine for the visitor's key, and Title Deed still refuses it because it is not the owner's registered key.

## Links

- Live demo: https://title-deed.vercel.app/
- Video: https://youtu.be/x6gMcF6n_iA
- GitHub: https://github.com/Sanchay117/title-deed
- X post: https://x.com/eepy_engineer/status/2127110620319531214

## Testnet addresses

- TitleDeed contract: `qor1z6r422pze5ukqla027qszrlmzfw4w29sjg5498` (EVM `0x1687552822cd39607faf5781010ffb125d5728b0`)
- registrar: `qor1w58qxz80m0emakp58j2ym7yy7fy4k4k0snv433`
- seller: `qor12lc037jnjz9lvv9udlk7e2n62fusknty6af8hm`
- buyer A: `qor1wv96ql852wfs9zj53h45sj0fa3g66cxru25jrg`
- buyer B: `qor18xzq92m6rj8cm9heeul2qlczctgwnvwuk8sfqe`
- attacker: `qor1za6rrgm8hctfv49zem8v0jnjamq67scyyg8an7`

## Kits and network features (declared)

- Kits: `@qorechain/sdk`, `@qorechain/evm`, `@qorechain/qoresign`, `@qorechain/pqc`
- Features: cross-VM bridge to an approved Native contract, `pqcVerify`, `pqcKeyStatus`, EVM windows, hybrid ML-DSA-87 transactions, PQC key registration

## Special awards

- Best AI-Native Build: tick the box; workflow in [AI_USAGE.md](../AI_USAGE.md)
- Quantum Campus: final-year student at IIIT-Delhi (solo team)
- Country: India
