# Title Deed

[![Built on QoreChain](https://build.qorechain.io/badge/title-deed.svg)](https://build.qorechain.io/p/title-deed)

**Land that moves only with the money.** A land sale on QoreChain where the buyer's money, the title and a public receipt move in one transaction, across the EVM and Native lanes, or nothing moves. Every change of title needs a post-quantum ML-DSA-87 signature, so a stolen classical key can't sell your land.

Built for [Build Before Q-Day](https://build.qorechain.io/), Cross-VM category. Runs on the QoreChain testnet (`qorechain-diana`, EVM chain id 9800). Test QOR has no value; the plot and the deed are labelled samples.

- **Try it (no wallet, no sign-up):** [title-deed.vercel.app](https://title-deed.vercel.app/). Press **Try to take the plot** to forge the owner's post-quantum signature yourself, or replay the double sale, against the live contract.
- **Video (2:34):** https://youtu.be/x6gMcF6n_iA
- **Project page:** [build.qorechain.io/p/title-deed](https://build.qorechain.io/p/title-deed)
- **Contract (EVM lane):** `TitleDeed` at [`0x1687552822cd39607faf5781010ffb125d5728b0`](https://title-deed.vercel.app/?tx=0xdf86bbec6f51baad878bf111ce59827df4e972cb79b302154fd3026832d2714a) (`qor1z6r422pze5ukqla027qszrlmzfw4w29sjg5498`)
- **Receipt book (Native lane):** `qday-receipts` at `qor1xjayq5ev55tkzpml9klxwyshr7gdrha0nurha9jhm0f0gdckksgs3gltw8`

![Title Deed](docs/featured.png)

## The problem

66% of civil cases in India's district courts are about land or property ([DAKSH Access to Justice survey, 9,000 litigants, 2016](https://www.dakshindia.org/wp-content/uploads/2016/05/Daksh-access-to-justice-survey.pdf)). When a family buys a plot, the money goes through a bank and the title goes through a registrar: two systems, two moments. That gap is where a seller can take the money and sell the same plot again.

A title also has to outlive every key that signs it. Experts put the chance of a quantum computer that breaks today's signatures at 28 to 49% within ten years ([Global Risk Institute, 2025](https://globalriskinstitute.org/publication/quantum-threat-timeline-report-2025b/)).

## What I built

A registry contract on QoreChain's EVM lane where a sale is one transaction that moves the title, pays the seller and writes a receipt into a contract on QoreChain Native.

## How it works

1. **The seller signs the offer in plain words.** Plot, buyer, price, deadline and the deed's SHA-256, as plain text the seller reads before signing. The signature is ML-DSA-87 (NIST FIPS 204), in QoreX's message-signing format. In the demo run the CLI signs with test keys through the SDK's `pqcSign`.
2. **The buyer pays inside a tight window.** QoreChain admits an Ethereum-style transaction only while the account has an EVM window, opened with both of the account's keys. The buyer's window admits one transaction, to Title Deed only, for the price plus fee.
3. **One transaction moves everything.** `TitleDeed.buy` checks the seller's signature against the key the seller registered on chain (`pqcKeyStatus`, then `pqcVerify`), moves the title, writes a receipt into `qday-receipts` on the Native lane through the cross-VM bridge, and pays the seller. If any part fails, all of it is undone.

## Why it needs QoreChain

| QoreChain piece | Its job here |
|---|---|
| Cross-VM bridge (`0x…0901`) to `qday-receipts` | The title (EVM) and the receipt (Native) change in the same transaction, or neither does |
| `pqcVerify` precompile (`0x…0a01`) | Checks the seller's and the registrar's ML-DSA-87 signatures inside the contract |
| `pqcKeyStatus` precompile (`0x…0a02`) | Reads the signer's registered key and refuses keys never proven |
| Scoped EVM windows | The buyer's payment can only go to Title Deed, once, for the price plus fee |
| Hybrid ML-DSA-87 transactions and key registration | A classical key alone can't move QOR, open a window or replace the key |
| QoreX message-signing format | The offer the contract checks is the text the seller reads and signs |

## Proof

Recorded on `qorechain-diana` on 29 Nov 2026 by `pnpm td demo` ([web/public/run.json](web/public/run.json)). The plot is a labelled sample; test QOR has no value.

> Each link opens the live site's own check, which reads the transaction from the testnet's public endpoints and follows a sale across to its Native receipt. The QoreChain explorer has the same transactions but opens on mainnet: switch it to **Testnet** in its top bar.

| What happened | Result | Transaction |
|---|---|---|
| The registrar signs plot 1 onto the register (ML-DSA-87, 4,627-byte signature). Title on EVM and Native receipt #75, one transaction | success | [0x8eb9…5d21](https://title-deed.vercel.app/?tx=0x8eb9c7b3ad19e099d4bfcc9dd35684118e75f092a9e920e5995f24ef42285d21) |
| The seller signs two offers for plot 1, to buyer A and to buyer B | both valid | off chain |
| Buyer A opens a window: 1 transaction, to TitleDeed only, price plus fee | success | [F8A4…9729](https://title-deed.vercel.app/?tx=F8A40830175417A387E191BF9A5E15F72A247A69C1820CD19EDE578440829729) |
| Buyer A pays 1 QOR: title to A, seller paid 1 QOR, Native receipt #76, one transaction | success | [0x6b69…b379](https://title-deed.vercel.app/?tx=0x6b69a340aaafa232e611d37dea7d60c9a76934eb757ae8209dba438b006bb379) |
| Buyer B pays with the second offer | refused, `TitleAlreadyMoved(0, 1)`; B's 1 QOR never left, receipts stayed at 76 | [0x647e…8b14](https://title-deed.vercel.app/?tx=0x647e5266c7c46606af8817d2e1d076008d55557bff69876415f044f839fa8b14) |
| Drill 1: the Native receipt is written, then the EVM side fails | whole transaction undone, no receipt | [0x9b1d…40c6](https://title-deed.vercel.app/?tx=0x9b1deb4dd9aa28a6890ec28d52378f21392ede91191dbeb8159338c842d140c6) |
| Drill 2: the title moves on EVM, then the Native contract refuses | whole transaction undone, title unchanged | [0x1a99…6cfa](https://title-deed.vercel.app/?tx=0x1a99e2d261ef9b3a6d07b32e71d4327f1c3ba415d237e9884071d030748d6cfa) |

**An attacker holds buyer A's classical (secp256k1) key. 7 of 7 attempts refused:**

| Attempt | Refused by |
|---|---|
| Send buyer A's QOR to the attacker (classical signature only) | the chain: `hybrid PQC signature required` (never reached a block) |
| Open an EVM window on buyer A's account | the chain: `hybrid PQC signature required` (never reached a block) |
| Send QOR from buyer A's account on the EVM lane | the chain: A's window lists only TitleDeed and is used up |
| Sell A's plot to the attacker with an offer signed by a fresh ML-DSA-87 key | the contract: `BadPqcSignature()`, [0xaed6…3381](https://title-deed.vercel.app/?tx=0xaed66738c7f6c26113af06752434ec7a1903c7e58741cbc47fcf05fca2233381) |
| Reuse the seller's old offer to buyer B | the contract: `TitleAlreadyMoved(0, 1)`, [0xe0fb…cbf7](https://title-deed.vercel.app/?tx=0xe0fb76bb3fb42655548979547e3459ca10c677043a51fce27fffaf3f898bcbf7) |
| Replace buyer A's ML-DSA-87 key with the attacker's | the chain: `PQC key maintenance from a keyed account needs the hybrid signature` |
| Put a second title for plot 1 on the register, in the attacker's name | the contract: `BadPqcSignature()`, [0x7ec8…6ea2](https://title-deed.vercel.app/?tx=0x7ec8196cbf1fb8946c3548927b84dd6741ff1c0582ac09546ddd91b79c5d6ea2) |

Testnet accounts used (the project page lists the contract and the first four; it takes five addresses):

| Role | qor1 address | EVM address |
|---|---|---|
| registrar | `qor1w58qxz80m0emakp58j2ym7yy7fy4k4k0snv433` | `0x750e0308eFdbf3BeD8343C944df884F2495b56cF` |
| seller | `qor12lc037jnjz9lvv9udlk7e2n62fusknty6af8hm` | `0x57F0f8fA53908Bf630bc6FEDECaA7A52790B4D64` |
| buyer A | `qor1wv96ql852wfs9zj53h45sj0fa3g66cxru25jrg` | `0x730Ba07cF45393028A548deB4849E9eC51AD60C3` |
| buyer B | `qor18xzq92m6rj8cm9heeul2qlczctgwnvwuk8sfqe` | `0x398402Ab7A1c8f8D96f9cF3EA07f02C2d0E9b1DC` |
| attacker | `qor1za6rrgm8hctfv49zem8v0jnjamq67scyyg8an7` | `0x177431A367BE169654a2CeCec7Ca72EEc1af4304` |

## Limits

- **One registrar key.** Registration needs one ML-DSA-87 signature from the registrar. A real land office would want several officials to sign; the contract checks one.
- **"Can't be sold twice" holds inside the register.** Once a plot is registered, its title can't be sold twice. The contract can't stop a dishonest registrar from registering the same real land again as a new plot; every registration writes a public Native receipt, so a second one would be on the record for anyone to see.
- **The rollback drills stay in the contract.** `drill` and `drillNativeRefuses` always revert, so anyone can call them and neither lane ever changes. They are kept so the two rollback proofs can be re-run against the live contract.
- **Four attacks have no transaction hash.** The chain refused them before they reached a block, so the proof is the node's own refusal message, recorded in [run.json](web/public/run.json). `pnpm td demo` repeats all seven.
- **The receipt carries a fingerprint, not the deed.** Receipt notes are capped at 140 characters, so each receipt holds the first 8 hex characters of the deed's SHA-256. The full hash is in the signed offer and on the EVM lane.
- **Samples on a testnet.** The plot and the deed are labelled samples, not real land records, and test QOR has no value.

## Run it yourself

Needs Node 22+, pnpm and Foundry.

```bash
pnpm install
cd contracts && forge test && forge build && cd ..
pnpm td accounts        # creates five testnet-only accounts in ~/.config/titledeed
# claim test QOR from the dashboard faucet to the registrar's qor1 address
pnpm td setup           # registers ML-DSA-87 keys, funds the other accounts
pnpm td deploy
pnpm td demo            # the whole story on chain; writes web/public/run.json
pnpm --dir web dev
pnpm tsx scripts/try-live.ts   # the site's two live attempts, from Node; sends nothing
```

## Credits

- QoreChain kits: `@qorechain/sdk`, `@qorechain/evm`, `@qorechain/pqc` (Apache-2.0).
- The `qday-receipts` Native contract and the window, vault and cross-VM patterns from [qorechain/build-before-qday](https://github.com/qorechain/build-before-qday) workshops 2 and 3 (Apache-2.0).
- `viem`, `cosmjs`, Foundry and `forge-std`, Vite. Fonts: Rozha One and Hind (Indian Type Foundry), IBM Plex Mono (SIL OFL).
- Rome's sale by bronze and scales: Gaius, Institutes 1.119 ([Latin](https://thelatinlibrary.com/gaius1.html), [English summary](https://en.wikipedia.org/wiki/Mancipatio)). Deeds bound with a cord and sealed against forgers: [Suetonius, Nero 17](https://penelope.uchicago.edu/Thayer/E/Roman/Texts/Suetonius/12Caesars/Nero*.html#17).
- Engraved scenes (helmet, broken bridge, aqueduct, bronze horse): re-toned from a wallpaper set shared on X; creator not yet identified.
- Built with an AI coding agent: see [AI_USAGE.md](AI_USAGE.md).

## Licence

Apache-2.0, see [LICENSE](LICENSE).
