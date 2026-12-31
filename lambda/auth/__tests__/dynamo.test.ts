/**
 * @jest-environment node
 */
import { gunzipSync } from "node:zlib";
import type { DynamoDBDocumentClient } from "@aws-sdk/lib-dynamodb";
import type { ChatMessage } from "../../../src/lib/beta/chat";
import type { BetaState, BoxEntry } from "../../../src/lib/beta/types";
import type { ActionEntry } from "../../../src/lib/beta/actions";
import { createDynamoStore } from "../dynamo";

// The DynamoDB store against a stand-in for DynamoDB that understands the few calls and conditions the
// store makes: enough to check the league state's box scores and the chat archive are saved apart.

type Item = Record<string, unknown>;
type Input = {
  Key?: { pk: string };
  Item?: Item;
  ConditionExpression?: string;
  ExpressionAttributeValues?: Record<string, unknown>;
  UpdateExpression?: string;
  ExpressionAttributeNames?: Record<string, string>;
  TransactItems?: { Put?: Input; Delete?: Input; Update?: Input }[];
};

class FakeDynamo {
  items = new Map<string, Item>();
  writes: string[] = [];
  /** Reasons to turn down the last write of the next transactions. */
  trouble: string[] = [];

  private passes(input: Input): boolean {
    const cur = this.items.get((input.Item ?? input.Key)!.pk as string);
    if (input.ConditionExpression === "attribute_not_exists(pk)") return !cur;
    if (input.ConditionExpression === "version = :v") return cur?.version === input.ExpressionAttributeValues![":v"];
    if (input.ConditionExpression === "entries[0] = :first")
      return (cur?.entries as string[] | undefined)?.[0] === input.ExpressionAttributeValues![":first"];
    return true;
  }

  private apply(kind: "Put" | "Delete" | "Update", input: Input) {
    if (kind === "Update" && input.UpdateExpression === "SET #m = :n") {
      // One attribute set, the rest of the item kept (a manager's release-note reactions).
      const cur = this.items.get(input.Key!.pk) ?? { pk: input.Key!.pk };
      this.items.set(input.Key!.pk, {
        ...cur,
        [input.ExpressionAttributeNames!["#m"]]: input.ExpressionAttributeValues![":n"],
      });
      this.writes.push(`Update ${input.Key!.pk}`);
      return;
    }
    if (kind === "Update") {
      // The two the action log makes: adding to a list, and taking the first few off it.
      const cur = this.items.get(input.Key!.pk) ?? { pk: input.Key!.pk };
      const list = (cur.entries as string[] | undefined) ?? [];
      const off = input.UpdateExpression!.startsWith("REMOVE ") ? input.UpdateExpression!.split(",").length : 0;
      this.items.set(input.Key!.pk, {
        ...cur,
        entries: off ? list.slice(off) : [...list, ...(input.ExpressionAttributeValues![":new"] as string[])],
      });
      this.writes.push(`Update ${input.Key!.pk}`);
      return;
    }
    if (kind === "Put") this.items.set(input.Item!.pk as string, JSON.parse(JSON.stringify(input.Item)));
    else this.items.delete(input.Key!.pk);
    this.writes.push(`${kind} ${(input.Item ?? input.Key)!.pk}`);
  }

  async send(cmd: { constructor: { name: string }; input: Input }) {
    const { input } = cmd;
    switch (cmd.constructor.name) {
      case "GetCommand": {
        const item = this.items.get(input.Key!.pk);
        return { Item: item && JSON.parse(JSON.stringify(item)) };
      }
      case "PutCommand":
        if (!this.passes(input))
          throw Object.assign(new Error("condition"), { name: "ConditionalCheckFailedException" });
        this.apply("Put", input);
        return {};
      case "DeleteCommand":
        this.apply("Delete", input);
        return {};
      case "UpdateCommand":
        this.apply("Update", input);
        return {};
      case "TransactWriteCommand": {
        const ops = input.TransactItems!;
        const reasons = ops.map((op) => ({
          Code: this.passes((op.Put ?? op.Delete ?? op.Update)!) ? "None" : "ConditionalCheckFailed",
        }));
        if (this.trouble.length) reasons.at(-1)!.Code = this.trouble.shift()!;
        if (reasons.some((r) => r.Code !== "None"))
          throw Object.assign(new Error("cancelled"), {
            name: "TransactionCanceledException",
            CancellationReasons: reasons,
          });
        for (const op of ops)
          this.apply(op.Put ? "Put" : op.Delete ? "Delete" : "Update", (op.Put ?? op.Delete ?? op.Update)!);
        return {};
      }
    }
    throw new Error(`Not faked: ${cmd.constructor.name}`);
  }
}

const storeOn = (db: FakeDynamo) => createDynamoStore("t", db as unknown as DynamoDBDocumentClient);

const box = (week: number, points: number): Record<string, BoxEntry[]> => ({
  Isaiah: Array.from({ length: 14 }, (_, i) => ({
    id: `p${week}-${i}|DAL`,
    name: `Player ${i} with a long name`,
    pos: "WR",
    team: "DAL",
    slot: i < 9 ? "WR" : "BN",
    points: points + i,
    line: "100 Rec Yds, 1 Rec TD",
  })),
});

const state = (boxes: BetaState["boxes"], week = 16): BetaState =>
  ({
    season: 2026,
    week,
    settings: {},
    teams: {},
    onWaivers: {},
    claims: [],
    waiverPriority: [],
    trades: [],
    matchups: {},
    scores: {},
    adjustments: [],
    log: [],
    ...(boxes ? { boxes } : {}),
  }) as unknown as BetaState;

/** The saved league state, without its box scores, as it's stored. */
const stored = (db: FakeDynamo) =>
  JSON.parse(gunzipSync(Buffer.from(db.items.get("BETA#STATE")!.stateGz as string, "base64")).toString()) as BetaState;

describe("league state with box scores", () => {
  it("saves each week's box scores in an item of its own and reads them back together", async () => {
    const db = new FakeDynamo();
    const store = storeOn(db);
    const s = state({ "14": box(14, 1), "15": box(15, 2) });
    expect(await store.putBeta(s, 0)).toBe(true);
    expect(stored(db).boxes).toBeUndefined();
    expect([...db.items.keys()].sort()).toEqual(["BETA#BOXES#14", "BETA#BOXES#15", "BETA#STATE"]);
    // A cold Lambda (a new store) reads everything back.
    expect(await storeOn(db).getBeta()).toEqual({ state: s, version: 1 });
  });

  it("writes only the weeks that changed, and nothing but the state when none did", async () => {
    const db = new FakeDynamo();
    const store = storeOn(db);
    await store.putBeta(state({ "14": box(14, 1), "15": box(15, 2) }), 0);
    const read = (await store.getBeta())!;
    db.writes = [];
    expect(await store.putBeta({ ...read.state, week: 17 }, read.version)).toBe(true);
    expect(db.writes).toEqual(["Put BETA#STATE"]);

    const again = (await store.getBeta())!;
    db.writes = [];
    await store.putBeta({ ...again.state, boxes: { ...again.state.boxes, "15": box(15, 9) } }, again.version);
    expect(db.writes).toEqual(["Put BETA#STATE", "Put BETA#BOXES#15"]);
    expect((await storeOn(db).getBeta())!.state.boxes!["15"]).toEqual(box(15, 9));
  });

  it("deletes a week's item when the state no longer has it (a new season)", async () => {
    const db = new FakeDynamo();
    const store = storeOn(db);
    await store.putBeta(state({ "14": box(14, 1) }), 0);
    const read = (await store.getBeta())!;
    await store.putBeta(state({}), read.version);
    expect(db.items.has("BETA#BOXES#14")).toBe(false);
    expect((await storeOn(db).getBeta())!.state.boxes).toBeUndefined();
  });

  it("reads a state saved before box scores had their own items, and moves them out on the next save", async () => {
    const db = new FakeDynamo();
    const old = state({ "15": box(15, 3) });
    db.items.set("BETA#STATE", { pk: "BETA#STATE", version: 7, state: JSON.stringify(old) });
    const store = storeOn(db);
    const read = (await store.getBeta())!;
    expect(read).toEqual({ state: old, version: 7 });
    await store.putBeta(read.state, 7);
    expect(db.items.has("BETA#BOXES#15")).toBe(true);
    expect(stored(db).boxes).toBeUndefined();
  });

  it("saves the state gzipped, reads an older plain one, and warns as it nears DynamoDB's 400 KB", async () => {
    const db = new FakeDynamo();
    const plain = state(undefined);
    db.items.set("BETA#STATE", { pk: "BETA#STATE", version: 3, state: JSON.stringify(plain) });
    const store = storeOn(db);
    expect(await store.getBeta()).toEqual({ state: plain, version: 3 });
    // A big league: every trade offer with a long message.
    const big = {
      ...plain,
      log: Array.from({ length: 3000 }, (_, i) => ({ at: i, kind: "trade", text: `Offer ${i} ${"x".repeat(40)}` })),
    } as unknown as BetaState;
    expect(await store.putBeta(big, 3)).toBe(true);
    const item = db.items.get("BETA#STATE")!;
    expect(item.state).toBeUndefined();
    expect((item.stateGz as string).length).toBeLessThan(JSON.stringify(big).length / 5);
    expect((await storeOn(db).getBeta())!.state).toEqual(big);
    expect(stored(db)).toEqual(big);
    // Past the warning size: the tick's alarm hears about it.
    const error = jest.spyOn(console, "error").mockImplementation(() => {});
    const random = (n: number) => Array.from({ length: n }, () => Math.random().toString(36).slice(2)).join("");
    expect(await store.putBeta({ ...big, log: [{ at: 0, kind: "trade", text: random(40_000) }] } as BetaState, 4)).toBe(
      true,
    );
    expect(error).toHaveBeenCalledWith(expect.stringMatching(/^tick failed: the BETA league's saved state is \d+ KB/));
    error.mockRestore();
  });

  it("refuses a save over a newer version, with or without box scores", async () => {
    const db = new FakeDynamo();
    const a = storeOn(db);
    const b = storeOn(db);
    await a.putBeta(state({ "14": box(14, 1) }), 0);
    const readA = (await a.getBeta())!;
    const readB = (await b.getBeta())!;
    expect(await b.putBeta({ ...readB.state, week: 17 }, readB.version)).toBe(true);
    expect(await a.putBeta({ ...readA.state, week: 18 }, readA.version)).toBe(false);
    expect(await a.putBeta({ ...readA.state, boxes: { "14": box(14, 5) } }, readA.version)).toBe(false);
    expect((await storeOn(db).getBeta())!.state.week).toBe(17);
  });

  it("keeps Second Season's league apart", async () => {
    const db = new FakeDynamo();
    const store = storeOn(db);
    await store.putSecond(state({ "19": box(19, 1) }, 19), 0);
    expect(db.items.has("SS#BOXES#19")).toBe(true);
    expect(await store.getBeta()).toBeNull();
    expect((await store.getSecond())!.state.boxes!["19"]).toEqual(box(19, 1));
  });

  it("stays well under DynamoDB's 400 KB item limit over a whole season", async () => {
    const db = new FakeDynamo();
    const store = storeOn(db);
    const boxes = Object.fromEntries(
      Array.from({ length: 17 }, (_, i) => [
        String(i + 1),
        {
          ...box(i + 1, i),
          ...Object.fromEntries(
            ["A", "B", "C", "D", "E", "F", "G", "H", "I", "J", "K"].map((m) => [m, box(i + 1, i).Isaiah]),
          ),
        },
      ]),
    );
    await store.putBeta(state(boxes), 0);
    for (const [, item] of db.items) expect(JSON.stringify(item).length).toBeLessThan(100_000);
  });
});

describe("chat archive", () => {
  const msg = (n: number, at: number): ChatMessage => ({ id: `m${n}`, at, manager: "Isaiah", text: `message ${n}` });
  const DEC_2026 = Date.UTC(2026, 11, 1);
  const SEP_2027 = Date.UTC(2027, 8, 10);

  it("moves older messages to their season's archive and counts them", async () => {
    const db = new FakeDynamo();
    const store = storeOn(db);
    await store.putChat([msg(1, DEC_2026)], 0);
    const first = await store.getChat();
    expect(await store.putChat([msg(3, SEP_2027)], first.version, [msg(1, DEC_2026), msg(2, SEP_2027)])).toBe(true);
    const chat = await storeOn(db).getChat();
    expect(chat.messages).toEqual([msg(3, SEP_2027)]);
    expect(chat.archived).toEqual({ "2026": 1, "2027": 1 });
    expect(await store.getChatArchive(2026)).toEqual([msg(1, DEC_2026)]);
    expect(await store.getChatArchive(2027)).toEqual([msg(2, SEP_2027)]);
  });

  it("adds later batches as new pages, oldest first", async () => {
    const db = new FakeDynamo();
    const store = storeOn(db);
    await store.putChat([], 0, [msg(1, DEC_2026)]);
    const read = await store.getChat();
    await store.putChat([], read.version, [msg(2, DEC_2026 + 1)]);
    expect(await storeOn(db).getChatArchive(2026)).toEqual([msg(1, DEC_2026), msg(2, DEC_2026 + 1)]);
    expect((await store.getChat()).archived).toEqual({ "2026": 2 });
  });

  it("refuses a save over a newer chat without archiving anything", async () => {
    const db = new FakeDynamo();
    const a = storeOn(db);
    await a.putChat([msg(1, DEC_2026)], 0);
    const read = await a.getChat();
    expect(await storeOn(db).putChat([msg(1, DEC_2026), msg(2, DEC_2026)], read.version)).toBe(true);
    expect(await a.putChat([], read.version, [msg(1, DEC_2026)])).toBe(false);
    expect(await a.getChatArchive(2026)).toEqual([]);
  });

  it("keeps Second Season's chat and archive apart", async () => {
    const db = new FakeDynamo();
    const store = storeOn(db);
    await store.putSecondChat([], 0, [msg(1, DEC_2026)]);
    expect(await store.getChatArchive(2026)).toEqual([]);
    expect(await store.getSecondChatArchive(2026)).toEqual([msg(1, DEC_2026)]);
  });
});

describe("the action log", () => {
  const entry = (id: string, manager = "Isaiah"): ActionEntry => ({
    id,
    at: Date.UTC(2026, 11, 28),
    manager,
    by: manager,
    kind: "lineup",
    text: `move ${id}`,
  });
  const ids = async (db: FakeDynamo, manager = "Isaiah") =>
    (await storeOn(db).getActions("BETA", manager)).map((e) => e.id);

  it("saves entries with the move or not at all", async () => {
    const db = new FakeDynamo();
    const store = storeOn(db);
    expect(await store.putBeta(state(undefined), 0, [entry("a"), entry("b", "Raymond")])).toBe(true);
    expect(await store.putBeta(state(undefined), 0, [entry("lost")])).toBe(false);
    expect(await ids(db)).toEqual(["a"]);
    expect(await ids(db, "Raymond")).toEqual(["b"]);
  });

  it("files sealed entries once, keeping any that came in since", async () => {
    const db = new FakeDynamo();
    const store = storeOn(db);
    await store.addActions("BETA", [entry("a"), entry("b", "Raymond")]);
    const batch = await store.newActions("BETA");
    await store.addActions("BETA", [entry("c")]);
    await store.fileActions("BETA", batch);
    await store.fileActions("BETA", batch); // a second run of the same minute
    expect((await store.newActions("BETA")).map((e) => e.id)).toEqual(["c"]);
    expect(await ids(db)).toEqual(["a", "c"]);
    expect(await ids(db, "Raymond")).toEqual(["b"]);
  });

  it("tries again after a collision, and never holds the league up when it's full", async () => {
    const db = new FakeDynamo();
    const store = storeOn(db);
    db.trouble = ["TransactionConflict"];
    expect(await store.putBeta(state(undefined), 0, [entry("a")])).toBe(true);
    expect(await ids(db)).toEqual(["a"]);
    const error = jest.spyOn(console, "error").mockImplementation(() => {});
    db.trouble = ["ValidationError"];
    expect(await store.putBeta(state(undefined), 1, [entry("b")])).toBe(true);
    expect(error).toHaveBeenCalledWith(expect.stringContaining("full"), expect.stringContaining("move b"));
    error.mockRestore();
  });
});

describe("release-note reactions", () => {
  it("saves each manager's apart, so one doesn't undo another's, and keeps Second Season's separate", async () => {
    const fake = new FakeDynamo();
    const store = storeOn(fake);
    expect(await store.getReleaseReactions("league")).toEqual({});
    // Both read before either saved: each writes only his own.
    await store.putReleaseReactions("league", "Isaiah", { "1.2.0/A": "fire" });
    await store.putReleaseReactions("league", "Daniel", { "1.2.0/A": "clown" });
    await store.putReleaseReactions("ss", "Daniel", { "1.2.0/B": "laugh" });
    expect(await store.getReleaseReactions("league")).toEqual({
      Isaiah: { "1.2.0/A": "fire" },
      Daniel: { "1.2.0/A": "clown" },
    });
    expect(await store.getReleaseReactions("ss")).toEqual({ Daniel: { "1.2.0/B": "laugh" } });
  });
});
