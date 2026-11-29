/**
 * td.ts - the Title Deed command line.
 *
 *   pnpm td accounts                 create (once) and show the five test accounts
 */
import { NAMES, account, balanceUqor, pqcRegistered, qor, windowStatus } from "./lib.js";

const cmds: Record<string, (args: string[]) => Promise<void>> = {
  async accounts() {
    for (const n of NAMES) {
      const a = await account(n, true);
      const [bal, reg] = await Promise.all([balanceUqor(a.cosmos), pqcRegistered(a).catch(() => false)]);
      const w = await windowStatus(a).catch(() => ({ found: false }) as { found: false });
      console.log(`${n.padEnd(9)} ${a.cosmos}  ${a.evm}  ${qor(bal).padStart(9)} QOR  pqc:${reg ? "yes" : "no "}  window:${w.found ? "yes" : "no"}`);
    }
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
