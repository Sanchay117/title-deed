# AI usage

Title Deed was built for Build Before Q-Day with an AI coding agent doing most of the typing and a person making the calls. This file says who did what, so the jury can weigh it.

## The workflow

- **Agent:** Claude Code (Claude Opus 5.5) in the Claude desktop app, working in this repository with a terminal, a browser pane and git.
- **Playbook:** a written hackathon playbook (a Claude Code skill the author keeps) that forces the same order every time: read the rules and rubric first, pitch ideas with a named person and a sourced number, let the human pick, build the judge's path first, then run a blind judge test with a fresh agent that has never seen the code.
- **Ground truth over memory:** before writing any QoreChain code the agent read the fest rules, the FAQ, the workshop guides and the kits' published TypeScript types, and cloned the official `qorechain/build-before-qday` examples to copy their patterns (window sizing, `pqcVerify` usage, the bridge call), credited in the README.

## What the agent did

| Stage | Work |
|---|---|
| Research | Read build.qorechain.io (rules, prizes, FAQ, projects list), counted entries per category, read the crossvm params on chain to find which Native contracts the bridge can reach, found the sourced numbers used in the pitch |
| Ideas | Pitched five ideas with a person, a number, a demo moment and a skeptical judge's objection each, and recommended one |
| Contract | Wrote `contracts/src/TitleDeed.sol` and its 20 Foundry tests, with stand-ins for the PQC precompiles and the bridge |
| Scripts | Wrote `scripts/` (accounts, key registration, scoped EVM windows, deploy, the full on-chain run and the leaked-key attack run) |
| Site | Wrote `web/` (the one-page judge path, live chain reads in the browser) |
| Docs | Drafted this file, the README and the submission text |
| Video | Wrote and built the demo video and its trailer in code: the script (the plot of land narrates its own sale), Deepgram Aura-2 narration with Nova-3 word timing for the captions, real screenshots of the live site taken by a script (including a real forge attempt), motion graphics in Remotion, and the music and sound effects synthesized in code (a plucked lyre over low strings, cut to the narration, and a bronze bell, no samples) |

## What the human did

- Chose the idea out of the five pitched, and the category (Cross-VM).
- Registered for the fest (GitHub, X, QoreX) and claimed test QOR from the faucet, which is behind a sign-in.
- Reviewed the contract, the run and the site, and decided what shipped.
- Recorded and published the video and posts.

## Checks on the agent's work

- The agent never trusted its own claims about the chain: every claim on the site comes from a transaction recorded by `pnpm td demo` (`web/public/run.json`), and the page reads the plot and the receipt live from the testnet.
- The leaked-key attacks are real transactions and real refusals, not simulations, except where the chain refuses a transaction before it reaches a block (then the refusal message is recorded).
- A blind judge test: a fresh agent with no context gets only the submission text, the links and the rubric, and reports where it got stuck. Three such runs (29 and 30 Nov) led to the fixes in the commit history: a clearer first screen, the in-browser forge, plain-language refusals, and the README's Limits section.

## What the agent got wrong (and how it was caught)

- The first fake bridge in the tests double-encoded its reply, so two tests failed; fixed by returning the bytes the way the published bridge interface does.
