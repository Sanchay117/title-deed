/**
 * td.ts - the Title Deed command line (qorechain-diana testnet only).
 *
 *   pnpm td accounts      create (once) and show the five test accounts
 *   pnpm td setup         registrar registers its ML-DSA-87 key, funds the others,
 *                         and every account registers its own key
 *   pnpm td deploy        deploy TitleDeed (writes deployments/diana.json)
 *   pnpm td demo          run the whole story for real, write web/public/run.json
 *   pnpm td status [id]   a plot on the EVM side and the latest receipts on Native
 */
import { NAMES, account, balanceUqor, pqcRegistered, qor, registerPqc, sleep, windowStatus, deployment } from "./lib.js";

const cmds: Record<string, (args: string[]) => Promise<void>> = {
  async accounts() {
    for (const n of NAMES) {
      const a = await account(n, true);
      const [bal, reg] = await Promise.all([balanceUqor(a.cosmos), pqcRegistered(a).catch(() => false)]);
      const w = await windowStatus(a).catch(() => ({ found: false }) as { found: false });
      console.log(`${n.padEnd(9)} ${a.cosmos}  ${a.evm}  ${qor(bal).padStart(9)} QOR  pqc:${reg ? "yes" : "no "}  window:${w.found ? "yes" : "no"}`);
    }
  },

  async setup() {
    const registrar = await account("registrar");
    if ((await balanceUqor(registrar.cosmos)) === 0n) throw new Error(`fund the registrar first: ${registrar.cosmos}`);
    const h = await registerPqc(registrar);
    if (h) {
      console.log(`registrar ML-DSA-87 key registered: ${h}`);
      await sleep(7000);
    }
    const { fundAll } = await import("./scenario.js");
    await fundAll();
    for (const n of NAMES.filter((x) => x !== "registrar")) {
      const a = await account(n);
      const r = await registerPqc(a);
      if (r) console.log(`${n} ML-DSA-87 key registered: ${r}`);
    }
    await sleep(7000);
    await cmds.accounts([]);
  },

  async deploy() {
    const { deploy } = await import("./scenario.js");
    await deploy();
  },

  async demo() {
    const { demo } = await import("./scenario.js");
    await demo();
  },

  async status(args) {
    const { plot, read, native } = await import("./chain.js");
    const d = deployment();
    const count = await read<bigint>("plotCount");
    console.log(`TitleDeed ${d.titleDeed} (${d.titleDeedQor}), ${count} plots`);
    const id = BigInt(args[0] ?? count.toString());
    if (id > 0n) console.log(await plot(id));
    const latest = await native<{ receipts: unknown[] }>({ latest: { limit: 5 } });
    console.log(latest.receipts);
  },
};

const [cmd, ...args] = process.argv.slice(2);
if (!cmd || !cmds[cmd]) {
  console.log(`commands: ${Object.keys(cmds).join(", ")}`);
  process.exit(cmd ? 1 : 0);
}
cmds[cmd](args).catch((e: Error) => {
  console.error(`error: ${e.message}`);
  process.exit(1);
});
