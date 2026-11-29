# Title Deed

**Land that moves only with the money.** A land sale on QoreChain where the buyer's money, the title and a public receipt move in one transaction, across the EVM and Native lanes, or nothing moves. Every change of title needs a post-quantum ML-DSA-87 signature, so a stolen classical key can't sell your land.

Built for [Build Before Q-Day](https://build.qorechain.io/), Cross-VM category. Runs on the QoreChain testnet (`qorechain-diana`, EVM chain id 9800). Test QOR has no value; the plot and the deed are labelled samples.

- **Try it (no wallet, no sign-up):** _live link added at deploy_
- **Video (under 3 minutes):** _link_
- **Contract:** _address added at deploy_

## The problem

66% of civil cases in India's district courts are about land or property ([DAKSH Access to Justice survey, 9,000 litigants, 2016](https://www.dakshindia.org/wp-content/uploads/2016/05/Daksh-access-to-justice-survey.pdf)). When a family buys a plot, the money goes through a bank and the title goes through a registrar: two systems, two moments. That gap is where a seller can take the money and sell the same plot again.

A title also has to outlive every key that signs it. Experts put the chance of a quantum computer that breaks today's signatures at 28 to 49% within ten years ([Global Risk Institute, 2025](https://globalriskinstitute.org/publication/quantum-threat-timeline-report-2025b/)).

## What I built

A registry contract on QoreChain's EVM lane where a sale is one transaction that moves the title, pays the seller and writes a receipt into a contract on QoreChain Native.

## How it works

1. **The seller signs the offer in plain words.** Plot, buyer, price, deadline and the deed's SHA-256, as text the seller can read in the QoreX wallet. The signature is ML-DSA-87 (NIST FIPS 204), in QoreX's message-signing format.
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

_The recorded testnet run goes here: the sale, the refused double sale, the rollback drills and the leaked-key attacks, each with its transaction link._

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
```

## Credits

- QoreChain kits: `@qorechain/sdk`, `@qorechain/evm`, `@qorechain/qoresign`, `@qorechain/pqc` (Apache-2.0).
- The `qday-receipts` Native contract and the window, vault and cross-VM patterns from [qorechain/build-before-qday](https://github.com/qorechain/build-before-qday) workshops 2 and 3 (Apache-2.0).
- `viem`, `cosmjs`, Foundry and `forge-std`, Vite. Fonts: Rozha One and Hind (Indian Type Foundry), IBM Plex Mono (SIL OFL).
- Copper-plate history: Leiden University Libraries.
- Built with an AI coding agent: see [AI_USAGE.md](AI_USAGE.md).

## Licence

Apache-2.0, see [LICENSE](LICENSE).
