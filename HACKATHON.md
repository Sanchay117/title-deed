# HACKATHON.md

The source of truth for this entry. Check every decision against it, and keep it current.

## The event
- **Name and link:** Build Before Q-Day: The QoreChain Developer Fest, https://build.qorechain.io/
- **Track:** Cross-VM (entry: Title Deed).
- **Deadline:** 2 Dec 2026 23:59 UTC = **Thu 3 Dec 2026 05:29 IST**. Target: submitted by Wed 2 Dec 23:00 IST.
- **After the deadline:** checks 3 to 5 Dec, jury 6 to 15 Dec, winners at the live demo show 16 Dec, paid in stablecoin 17 to 22 Dec. Repos are read only after the deadline, except jury change requests to finalists (48 h to answer).
- **Judges:** a jury (QoreChain team), after automatic and manual checks. People's Choice is a QoreX mainnet vote (wallets with 10+ QOR).
- **Prizes:** $20,000 total, 61 prizes. Rules say prizes and dates "may still change until the end of the event".

| Category | Prizes | Team | Field on 29 Nov 15:00 IST |
|---|---|---|---|
| Quantum Pass | 10 x $150, then 20 x $50 raffle | 1 to 2 | 67 |
| Post-Quantum dApp | $1,500 / $750 / $500 | 1 to 3 | 62 |
| Post-Quantum AI Agents | $1,500 / $750 | 1 to 4 | 49 |
| Encrypted Apps | $1,500 / $750 | 1 to 4 | 41 |
| Cross-VM | **TBA** | 1 to 4 | **10** |
| Protocol Builders | $3,000 / $1,500 | **2 to 4** | 17 |

Field counts are a floor: expect a late surge, mostly in the easy lanes (Quantum Pass). Cross-VM is gated by the governance allowlist, so it should grow least.

Special awards on top of the category (a project can stack these):
- **Quantum Campus**, 1 x $500: every team member a verified student. The user is a final-year IIIT-Delhi student, so we qualify solo.
- **Best AI-Native Build**, 1 x $500: tick the box and add `AI_USAGE.md` (workflow, generated work, human contribution).
- **Top-Quality**, 7 x $250: highest scores that won nothing else, at least 70/100 with the jury.
- **Regional**, 5 x $200: India is Asia-Pacific. Highest-scored project of the region that won nothing else.
- **People's Choice**, $500 / $300 / $200: QoreX mainnet vote 6 to 15 Dec.
- Q-Day Survivor: closed (drill was 18 Nov).

## Judging criteria (quoted exactly, FAQ "Is the jury rubric the same for every category?")
Same five for every category; what changes is what the jury checks under each (the category requirements).

| Criterion | Weight | What would score a 10 here |
|---|---|---|
| Works as described | 25% | Judge path works on the live URL with no wallet; every claim in the README is a link to a real diana tx |
| QoreChain tech usage, verified in the repo and on chain | 25% | Many features show VERIFIED on the project page (kits in package.json, features proven by txs from listed qor1 addresses) |
| Post-quantum correctness and security | 20% | Domain-separated ML-DSA-87 messages, pqcKeyStatus with possessionProven, scoped window, a leaked-ECDSA attack run with its log |
| Originality | 15% | Not one of the 10 Cross-VM entries' ideas; a reason for two VMs that is not just "a receipt" |
| Clarity, UX and documentation | 15% | Plain README top, one-click demo, 3-minute video |

## Must-do items
- [x] Registration complete: GitHub, X and QoreX testnet address connected on build.qorechain.io (user, confirmed 29 Nov)
- [x] Every team member registers individually (solo)
- [x] Public GitHub repo, **MIT or Apache-2.0** licence file (github.com/Sanchay117/title-deed, Apache-2.0)
- [x] README crediting every kit, template and library used
- [x] Featured image (`docs/featured.png`, 1600x900; share card `web/public/og.png`)
- [ ] Video, **up to 3 minutes**
- [ ] Testnet address(es) used, listed on the project page (only listed qor1 addresses count for Verified)
- [ ] Built during the event (fresh repo, commits from now)
- [ ] Country on the project form: India (Asia-Pacific)
- [ ] Tick AI-native and add `AI_USAGE.md`
- [ ] Category requirements (Cross-VM): "A working EVM-to-Native call to an approved Native contract, with atomic execution shown on testnet."
- [ ] Never commit keys, mnemonics, recovery codes or `.env`

## Submission form
| Field | Limit | Status |
|---|---|---|
| Project name, tagline, category | ? | |
| About | ? | |
| How it's made | ? (mention audit / threat model here) | |
| GitHub, demo, video links | | |
| Testnet addresses | | |
| Kits and network features (Declared) | | |
| Special awards: AI-native, country | | |

(Fill limits once the user opens the project form: it is behind login.)

## What the sponsor is pushing this round
- 28 Nov: public REST, RPC and EVM RPC now send CORS `*`, so a web page can read the chain with no server (FAQ, "Can I call the REST and RPC endpoints straight from a browser?").
- 28 Nov: a second diana node "gives you a second source" for cross-checks.
- Stated gaps: "The explorer has no cross-VM view yet that links a call to its final outcome"; no source verification on the explorer; QCAI has no QoreChain EVM setting yet; no wallet button for native AMM swaps or KEM key registration.
- QoreX `signArbitrary` (ML-DSA-87 message signing) and `verifyMessageWithChain`; QoreX handles.
- Approved Native contracts for the bridge (crossvm params, 29 Nov): `qday-receipts` (code 865, no admin, open to every builder, notes up to 140 chars), plus test and two builders' own contracts (aegis-flight, sealbook-escrow via governance).

## Past winners
- First edition; no past winners. The strongest live rival seen: **Whisper** (Encrypted Apps): plain-words README with four real cases, a no-wallet `/demo` and `/check`, an 8-attack leaked-key test log, Playwright runs with the real QoreX extension, AI_USAGE.md. That is the bar.

## The user
- Hours available: (ask)
- Team and skills: solo; final-year CSAM at IIIT-Delhi (student).
- Already built: nothing for this event.

## Chosen idea: Title Deed (Cross-VM)
- **Who:** a family in Lucknow buying a plot; the seller takes their money and sells the same plot again.
- **What they lose (number + source):** 66% of civil cases in Indian district courts are about land or property (DAKSH Access to Justice survey, 9,000 litigants, 2016). Quantum risk: 28 to 49% chance of a signature-breaking quantum computer within 10 years (Global Risk Institute, Quantum Threat Timeline 2025).
- **The demo moment:** the seller signs two offers; buyer A pays and gets the plot (title on EVM + receipt on Native, one tx); buyer B pays and is refused, money never leaves; an attacker with A's classical key is refused 7 ways.
- **What's real:** every tx on diana; the plot and deed are labelled samples.
- **Why it needs the sponsor's tech:** cross-VM bridge to qday-receipts (atomic title + receipt), pqcVerify and pqcKeyStatus (signatures checked in the contract), scoped EVM windows (buyer's money can only reach TitleDeed), hybrid txs (classical key alone moves nothing), QoreX message-signing format.
- **Design thread:** Rome's sale by bronze and scales (land and price in one act, Gaius 1.119) and deeds bound with a cord and sealed against forgers (Suetonius, Nero 17). Switched from the Chola plates on 29 Nov: judges are unlikely to know the Cholas, and the Roman act is the product's mechanism itself. The mark (plates bound on one ring under one seal) stays.
- **Picked by the user on:** 29 Nov 2026

## Timeline (local time, IST; 86.5 h from Sun 29 Nov 15:00)
| By | Milestone | Done |
|---|---|---|
| 40% · Tue 1 Dec 01:30 | Core flow live at the public URL: contract on diana, cross-VM call works from the site | |
| 70% · Wed 2 Dec 03:30 | Judge path on the live URL, real txs. Feature freeze. | |
| 80% · Wed 2 Dec 12:00 | Judge test done, fixes on the live URL | |
| Wed 2 Dec 23:00 | Submitted (6.5 h before the deadline) | |

Public updates: one X post with #BuildBeforeQDay and @QoreChain when the core flow is live (Tue 1 Dec), one with the video before submitting. Done in one: the trailer thread went up on 30 Nov (link below).

## On chain (diana)
- TitleDeed `0x1687552822cd39607faf5781010ffb125d5728b0` (`qor1z6r422pze5ukqla027qszrlmzfw4w29sjg5498`), deploy tx `0xdf86…714a`, 29 Nov.
- Demo run 29 Nov 10:42 UTC: plot 1 registered (receipt #75), sold to buyer A (receipt #76), buyer B refused `TitleAlreadyMoved(0, 1)`, both drills undone, 7 of 7 stolen-key attacks blocked. Recorded in `web/public/run.json`.
- Re-running `pnpm td demo` registers a new plot and overwrites run.json; the site then shows that plot.

## Sponsor gaps found (report early, as help)
- Explorer deep links: `dashboard.qorechain.io/explorer/tx/<hash>` opens on mainnet (network is a `qore-network` cookie, no URL parameter), so a testnet link shows "Transaction Not Found" until the reader switches to Testnet. Suggest `?network=testnet`. Workaround on our site and README: a one-line tip.
- Nice: the explorer already shows "Authorised by a PQC window" with the window tx on our EVM sale.

## Judge-test findings
Blind judge 1 (Sonnet subagent, 29 Nov, on localhost with the submission text only): **about 78/100** (Works 8, Tech 8, PQ 8, Originality 8, Clarity 7). It read the pitch correctly from the first three lines and finished the judge path with no help.
- No public deploy and no video (its top deduction) → user deploys on Vercel; video next → re-tested on live: no
- One attack's chain error was cut mid-word ("window exha") → page drops the clause the node repeated; `pnpm td demo` no longer clips at 300 characters → re-tested on live: no (checked locally)
- Hero "Check it on chain ↗" looked like an external link that did the same job as the tx links → renamed "Check the sale live" (it opens the in-page check of the sale) → re-tested on live: no (checked locally)
- Registrar is a single trusted signer; four attacks have no tx hash → README "Limits" section says both plainly, plus the 8-character deed fingerprint in the receipt
- Explorer opens on mainnet → already handled by the in-page checker; once the site is live, point README proof links at `<site>/?tx=<hash>`
- Wallpaper credit "creator not yet identified" looks unfinished → ask the user if they know the source
- Repo has no description or topics → set on GitHub (needs the user's OK: public change)
- Chola ring story felt like a detour before the proof → kept; "See the real sale" skips straight to the proof

Blind judge 2 (Sonnet subagent, 29 Nov, on the live site, told to assume a good video and X post exist): **about 82/100** (Works 8, Tech 8.5, PQ 8, Originality 8, Clarity 8.5), "top three, plausibly first". Matched every page number against the README.
- Biggest ask: let a judge do something live instead of replaying a recorded run (e.g. "try to buy plot 1 now") → idea: in-browser forged offer and replayed offer, simulated against the live contract with `eth_call` (no wallet, no keys, no cost) → built as "Try to take the plot" (hero button, nav, section after the attacks); forge shows `pqcVerify` = genuine for the visitor's key, then `BadPqcSignature`; replay shows `TitleAlreadyMoved(0, 1)`; uses `@qorechain/pqc` in the browser → re-tested on live: see below
- Second ask: hashes for the 4 attacks the chain refused before a block → not possible (nothing reached a block); README Limits says so
- README contract link still opened the explorer on mainnet → now opens the site's check of the deploy tx
- "Nobody can sell it twice" read as an overclaim for a real registry (one registrar key, sample deed) → Limits section covers it; tagline kept
- Ring story still felt long before the proof; engraving credit still unattributed

Blind judge 3 (Opus subagent, 30 Nov, live site at desktop and 375 px, video and X post): **about 80.5/100** (Works 9, Tech 9, PQ 8, Originality 6, Clarity 7). Finished the whole judge path (forge, replay, real sale, tx checks) and checked txs over RPC itself: the buy, B's revert, receipts #75 and #76, the window's max_txs 1 and single target.
- B's spend line "0.175750 QOR (gas only: 0.075750)" left 0.1 QOR unexplained → it is the Native window tx fee; run.json and `scenario.ts` now say "all of it fees: 0.100000 to open the window, 0.075750 gas for the refused buy. The 1 QOR price never left." → re-tested on live: no (checked locally)
- Replay verdict "offer was for sale 1, the plot has had 1 sale" didn't match `TitleAlreadyMoved(0, 1)` → now "the offer was made when the plot had 0 sales; it has had 1 since" → re-tested on live: no (checked locally)
- "Try it" links landed with the forge button below the fold; on phone the verdict landed below the fold → `#try` scroll margin skips the art above the heading; the verdict scrolls into view → re-tested on live: no (checked locally at 375 px: button at 513 of 812, verdict in view)
- "Signs ... in the QoreX wallet" not shown: every signature in the run comes from CLI-held test keys → README, site and form now say QoreX's message-signing format, and that the demo signs with test keys
- `drill()` and `drillNativeRefuses()` ship in the deployed contract; "nobody can sell it twice" holds only inside the register (the registrar could register the same land again) → both in README Limits now
- Originality 6: the EVM action plus a `qday-receipts` note is the workshop pattern (also Haven Ledger, Mentari, Sealbook); its ask, a Native lien book that can refuse a sale, needs our own Native contract (two governance votes), so not before the deadline
- Open, the user's call: HACKATHON.md is public and reads as strategy ("what would score a 10", rival named as the bar); engraving art still uncredited; YouTube page has no description or links; X display name "Foobar"
- Not on build.qorechain.io/projects yet (not submitted), so Verified badges couldn't be checked

## Links
- Live (no sign-up): https://title-deed.vercel.app/
- Video: https://youtu.be/x6gMcF6n_iA (trailer for X: film/out/title-deed-trailer.mp4)
- Code: https://github.com/Sanchay117/title-deed
- Social post: https://x.com/eepy_engineer/status/2127110620319531214 (30 Nov, with the trailer, two replies)

## Retro (after results)
- Result:
- What placed in the track, and why:
- What we'd do differently:
