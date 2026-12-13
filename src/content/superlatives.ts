import { MANAGERS_BY_TEAM } from "./managers";
import { trades } from "./trades";

// The awards managers vote on in the Superlatives tab. Add, cut, or reword
// freely; votes are keyed by `id`, so renaming a title keeps its votes but
// changing an id starts that award over.
export interface Superlative {
  id: string;
  title: string;
  blurb: string;
  /** What gets voted for: a manager, one of the season's trades, or a waiver flop. */
  kind: "manager" | "trade" | "pickup";
}

export const SUPERLATIVES: Superlative[] = [
  { id: "nosiest", title: "Nosiest League Member", blurb: "Knows everyone's roster better than their own.", kind: "manager" },
  { id: "fleece", title: "Biggest Trade Fleece of the Year", blurb: "Which trade was the biggest heist?", kind: "trade" },
  { id: "worst-pickup", title: "Worst Waiver Pickup", blurb: "FAAB spent, nothing back.", kind: "pickup" },
  { id: "waiver-warrior", title: "Waiver Wire Warrior", blurb: "Lives on the wire.", kind: "manager" },
  { id: "laziest", title: "Laziest Manager Award", blurb: "Set it and forget it.", kind: "manager" },
  { id: "villain", title: "Villain of the League", blurb: "The one everyone roots against.", kind: "manager" },
  { id: "trash-talker", title: "Biggest Trash Talker", blurb: "Mouth writes checks the roster can't cash.", kind: "manager" },
  { id: "trade-spammer", title: "Trade Offer Spammer", blurb: "Sends lopsided offers every single week.", kind: "manager" },
  { id: "homer", title: "Biggest Homer", blurb: "Drafts their favorite team no matter what.", kind: "manager" },
  { id: "overthinker", title: "Biggest Overthinker", blurb: "Changes the lineup 14 times before kickoff.", kind: "manager" },
  { id: "ghost", title: "Group Chat Ghost", blurb: "Hasn't been heard from since the draft.", kind: "manager" },
  { id: "delusional", title: "Most Delusional", blurb: "Still thinks they're turning it all around. Still thinks they have a chance.", kind: "manager" },
  { id: "if-man", title: "The \"If\" Man", blurb: "Would've won the whole league if not for injuries, bye weeks, Monday night, the refs...", kind: "manager" },
  { id: "luckiest", title: "Luckiest Manager", blurb: "Always draws the opponent having a bad week. Wins ugly and doesn't care.", kind: "manager" },
];

// Waiver claims that didn't pay off, for the Worst Waiver Pickup vote. Keep
// `id`s stable once voting starts; add more any time.
export const WAIVER_FLOPS: { id: string; manager: string; label: string }[] = [
  { id: "daniel-woody-marks", manager: "Daniel", label: "Daniel: Woody Marks for $65, the biggest bid of the year, cut in November" },
  { id: "isaiah-jaylen-wright", manager: "Isaiah", label: "Isaiah: Jaylen Wright, bid more on him than on Ollie Gordon" },
  { id: "raymond-jordan-mason", manager: "Raymond", label: "Raymond: Jordan Mason for $25 in Week 13, then eliminated anyway" },
  { id: "andrew-eagles", manager: "Andrew", label: "Andrew: Eagles D/ST for $20, his first real bid, in a loss" },
  { id: "matthew-cam-ward", manager: "Matthew", label: "Matthew: Cam Ward for $3, dropped a day later; Ward scored 26.6 for Ethan" },
  { id: "raymond-lions", manager: "Raymond", label: "Raymond: Lions D/ST for $5, benched them, lost by 2.78" },
  { id: "chris-eagles", manager: "Chris", label: "Chris: Eagles D/ST for $5, dropped hours later" },
];

export interface Candidate {
  /** What's stored as the vote: a manager's name or a trade id. */
  value: string;
  label: string;
  /** Managers who can't vote for this one (themselves, or their own trade). */
  involves: string[];
}

const MANAGERS = Object.values(MANAGERS_BY_TEAM).sort((a, b) => a.localeCompare(b));

const shortDate = (iso: string) =>
  new Date(`${iso}T12:00:00Z`).toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" });

const tradeLabel = (t: (typeof trades)[number]) =>
  `${shortDate(t.date)}: ` +
  t.sides.map((s) => `${s.manager} gets ${s.received.map((p) => p.name).join(", ")}`).join(" / ");

export function candidatesFor(award: Superlative): Candidate[] {
  if (award.kind === "pickup") {
    return WAIVER_FLOPS.map((f) => ({ value: f.id, label: f.label, involves: [f.manager] }));
  }
  if (award.kind === "trade") {
    return trades.map((t) => ({ value: t.id, label: tradeLabel(t), involves: t.sides.map((s) => s.manager) }));
  }
  return MANAGERS.map((m) => ({ value: m, label: m, involves: [m] }));
}
