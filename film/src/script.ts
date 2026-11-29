/**
 * The narration, one line per scene, in the voice of the plot itself: plot 1, the sample plot
 * from the real run (labelled a sample on chain and in web/public/offer-a.txt).
 *
 * Every fact is from the repo's README and the site, with their sources:
 * - 66% of civil cases in India's district courts are about land or property: DAKSH Access to
 *   Justice survey, 9,000 litigants, 2016.
 * - Rome's sale by bronze and scales (mancipatio): five Roman citizens as witnesses and a
 *   scale-holder; the buyer strikes the scale with bronze and gives it to the seller "quasi pretii
 *   loco", as if in place of the price: Gaius, Institutes 1.119.
 * - Against forgers, tablets were bored, a cord passed through the holes three times, and then
 *   sealed ("obsignarentur"): Suetonius, Nero 17.
 * - 28 to 49% within ten years: Global Risk Institute, Quantum Threat Timeline 2025.
 * - The run on qorechain-diana, 29 Nov 2026 (web/public/run.json): buyer A paid 1 test QOR, title
 *   to A, seller paid, Native receipt #76 in the same transaction; buyer B refused with
 *   TitleAlreadyMoved(0, 1), receipts stayed at 76; 7 of 7 stolen-key attempts refused.
 * - The forge on the site: a fresh ML-DSA-87 key signs an offer, pqcVerify says genuine, the
 *   contract's buy reverts with BadPqcSignature.
 *
 * `text` is what the captions show; `say` is what the voice reads, where the two differ.
 */
export interface Line {
  id: string;
  text: string;
  say?: string;
  /** Deepgram voice for this line; the narrator's when left out. */
  voice?: string;
  /** Seconds of picture before the voice starts. */
  lead?: number;
  /** Seconds of picture after the voice stops. */
  tail?: number;
  /** Speeds the take up, keeping pitch. */
  tempo?: number;
}

/** Calm, mature, a storyteller: a plot of land that has seen a few owners. */
export const NARRATOR = "aura-2-athena-en";

export const SCRIPT: Line[] = [
  {
    id: "open",
    text: "I'm a plot of land. I was here before the people who own me, and I'll be here long after them.",
    lead: 1.0,
    tail: 0.5,
  },
  {
    id: "hook",
    text: "On the 29th of November, my seller signed me over to two different buyers. Only one of them got me.",
    say: "On the twenty-ninth of November, my seller signed me over to two different buyers. Only one of them got me.",
    lead: 0.3,
    tail: 0.7,
  },
  {
    id: "site",
    text: "Here's why. My owner bought me through Title Deed, where land moves only with the money.",
    lead: 0.3,
    tail: 1.1,
  },
  {
    id: "gap",
    text: "Most land is sold in two places. The money crosses at a bank. The title crosses at a registrar. And in the gap between them, a seller can take your money, and sell me again.",
    lead: 0.4,
    tail: 0.5,
  },
  {
    id: "count",
    text: "66% of civil cases in India's district courts are about land or property.",
    say: "Sixty-six percent of civil cases in India's district courts are about land, or property.",
    lead: 0.5,
    tail: 1.2,
  },
  {
    id: "plates",
    text: "Two thousand years ago, Rome sold land by bronze and scales. Before five witnesses, the buyer struck the scales with bronze, and handed it to the seller. Land and price changed hands in one act. And against forgers, the deed was bound with a cord, and sealed.",
    lead: 0.5,
    tail: 1.3,
  },
  {
    id: "ring",
    text: "Title Deed keeps the one act, and changes the seal. My title sits on QoreChain's EVM lane, my receipt on its Native lane. One transaction moves the title, pays the seller, and writes the receipt. Or nothing moves at all.",
    say: "Title Deed keeps the one act, and changes the seal. My title sits on CoreChain's E V M lane, my receipt on its Native lane. One transaction moves the title, pays the seller, and writes the receipt. Or nothing moves at all.",
    lead: 0.4,
    tail: 0.8,
  },
  {
    id: "sale",
    text: "This is the real sale, on QoreChain's testnet. I'm only a sample plot, but this happened. Buyer A paid one test QOR. In that same transaction, my title moved, my seller was paid, and receipt number 76 was written.",
    say: "This is the real sale, on CoreChain's testnet. I'm only a sample plot, but this happened. Buyer A paid one test core. In that same transaction, my title moved, my seller was paid, and receipt number seventy-six was written.",
    lead: 0.5,
    tail: 0.6,
  },
  {
    id: "twice",
    text: "Then buyer B paid, with the second offer. Refused. Title already moved. B's money never left, and the receipt book stayed at 76.",
    say: "Then buyer B paid, with the second offer. Refused. Title already moved. B's money never left, and the receipt book stayed at seventy-six.",
    lead: 0.3,
    tail: 0.9,
  },
  {
    id: "keys",
    text: "Land outlives its owners. It outlives their keys, too. Experts put the chance of a quantum computer breaking today's signatures at 28 to 49% within ten years. So every change of my title needs a post-quantum signature, checked inside the contract.",
    say: "Land outlives its owners. It outlives their keys, too. Experts put the chance of a quantum computer breaking today's signatures at twenty-eight to forty-nine percent, within ten years. So every change of my title needs a post-quantum signature, checked inside the contract.",
    lead: 0.6,
    tail: 0.6,
  },
  {
    id: "attacks",
    text: "We handed an attacker buyer A's classical key, and let them try everything. Steal the money. Forge an offer. Swap the key. Seven attempts. Seven refusals.",
    lead: 0.3,
    tail: 1.0,
  },
  {
    id: "forge",
    text: "You can try it too. No wallet. Press forge, and your browser makes a fresh post-quantum key and signs an offer for me. The chain checks it. Genuine. The contract still says no. A perfect signature from the wrong hand is still the wrong hand.",
    lead: 0.4,
    tail: 0.9,
  },
  {
    id: "close",
    text: "Keys will fall. A deed shouldn't fall with them. I'm still here. Sold once. Come and try to take me.",
    say: "Keys will fall. A deed shouldn't fall with them. I'm still here. Sold once. Come... and try to take me.",
    lead: 0.6,
    tail: 0.8,
  },
];
