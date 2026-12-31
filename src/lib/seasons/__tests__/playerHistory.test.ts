import { readFileSync } from "node:fs";
import path from "node:path";
import { trades } from "@/content/trades";
import { SEASON } from "@/lib/season/config";
import type { CurrentMoves } from "../current";
import { moveText, ownerAfter, playerHistory } from "../playerHistory";

const moves: CurrentMoves = JSON.parse(
  readFileSync(path.join(process.cwd(), "public/seasons", `${SEASON}-moves.json`), "utf8"),
);
const textOf = (name: string, them = false) => playerHistory(name, moves, trades).map((m) => moveText(m, them));

describe("playerHistory", () => {
  it("follows a player from the draft through pickups, drops and trades, in order", () => {
    const all = textOf("Zach Charbonnet");
    expect(all.at(-2)).toBe("Traded from Andrew to Chris");
    expect(all.at(-1)).toBe("Traded from Chris to Daniel");
    expect(ownerAfter(playerHistory("Zach Charbonnet", moves, trades))).toBe("Daniel");
    expect(textOf("Ja'Marr Chase")).toEqual(["Daniel drafted him in Round 1 (pick 1)"]);
  });

  it("finds him however his name is written, and says so when he went undrafted", () => {
    expect(textOf("Kenneth Walker")).toEqual(textOf("Kenneth Walker III"));
    expect(textOf("Kenneth Walker").length).toBeGreaterThan(0);
    expect(textOf("Cade Klubnik")[0]).toBe("Went undrafted");
    expect(textOf("Steelers", true).join()).toMatch(/picked them up/);
  });

  it("has nothing for someone nobody has had", () => {
    expect(textOf("Nobody Atall")).toEqual([]);
  });

  // The whole season has to connect: nobody drops, trades or picks up a player he couldn't have. When this fails
  // after a weekly update, a move is missing from the log.
  it("never skips a move for any player this season", () => {
    const names = new Set([
      ...moves.draft.map((d) => d[2]),
      ...moves.log.flatMap((l) => [l[2], l[4]]),
      ...trades.flatMap((t) => t.sides.flatMap((s) => s.received.map((p) => p.name))),
    ]);
    names.delete("");
    const broken: string[] = [];
    for (const name of names) {
      let owner: string | null = null;
      for (const m of playerHistory(name, moves, trades)) {
        const from = "from" in m ? m.from : null;
        if (from !== owner) broken.push(`${name}: ${moveText(m)}, but he was ${owner ? `${owner}'s` : "a free agent"}`);
        owner = "to" in m ? m.to : null;
      }
    }
    expect(broken).toEqual([]);
  });
});
