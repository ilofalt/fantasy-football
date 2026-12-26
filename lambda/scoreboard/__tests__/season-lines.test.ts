/**
 * @jest-environment node
 *
 * Each finished game's stat lines go in data/season-lines.json beside its points, for the popup on a
 * player's points in his game log. Games scored before that get their lines a few at a time, points untouched.
 */
import type { S3Client } from "@aws-sdk/client-s3";
import type { SeasonLines, SeasonPoints } from "../../../src/lib/live/season";

const shape = { teams: 2, rows: 40, plays: 140, drives: 22, touches: 60, score: 40, parts: [] };
const scoreEvent = jest.fn(async (id: string) => ({
  players: [{ name: "Jonah Coleman", team: "DEN", points: 99, line: `line ${id}`, box: "10 car, 48 yds" }],
  defenses: [{ name: "DEN", team: "DEN", points: 5, line: "3 Sack" }],
  shape,
}));
jest.mock("../espn", () => ({
  scoreEvent: (id: string) => scoreEvent(id),
  getScoreboard: jest.fn(),
  seasonStarted: () => true,
}));

import { updateSeasonPoints } from "../season";
import type { EspnScoreboard } from "../espn";

const NOW = Date.parse("2026-12-25T12:00:00Z");
const board = (state: "in" | "pre") =>
  ({
    season: { year: 2026, type: 2 },
    week: { number: 17 },
    events: [{ id: "w17", date: "2026-12-25T18:00:00Z", status: { type: { state } } }],
  }) as unknown as EspnScoreboard;

function fakeS3(files: Record<string, unknown>, failPut?: string) {
  const send = jest.fn(async (cmd: { input: { Key: string; Body?: string }; constructor: { name: string } }) => {
    const { Key, Body } = cmd.input;
    if (cmd.constructor.name === "GetObjectCommand") {
      if (!(Key in files)) throw Object.assign(new Error("missing"), { name: "NoSuchKey" });
      return { Body: { transformToString: async () => JSON.stringify(files[Key]) } };
    }
    if (Key === failPut) throw new Error("AccessDenied");
    files[Key] = JSON.parse(Body!);
    return {};
  });
  return { send } as unknown as S3Client;
}

const old = (): SeasonPoints => ({
  season: 2026,
  version: 2,
  weeksDone: Array.from({ length: 16 }, (_, i) => i + 1),
  updatedAt: "",
  games: {
    a: { week: 3, checks: 2, players: { jonahcoleman: 12.3 }, defenses: { DEN: 4 }, shape },
    b: { week: 1, checks: 2, players: { jonahcoleman: 8 }, defenses: { DEN: 7 }, shape },
  },
});

beforeEach(() => scoreEvent.mockClear());

describe("season stat lines", () => {
  it("fills in old games' lines, first week first, leaving their points as they were", async () => {
    const files: Record<string, unknown> = { "data/season-points.json": old() };
    await updateSeasonPoints(fakeS3(files), "b", "data/season-points.json", board("pre"), null, NOW);
    const sp = files["data/season-points.json"] as SeasonPoints;
    const sl = files["data/season-lines.json"] as SeasonLines;
    expect(scoreEvent.mock.calls.map((c) => c[0])).toEqual(["b", "a"]);
    expect(sp.games.a).toMatchObject({ lined: true, players: { jonahcoleman: 12.3 }, defenses: { DEN: 4 } });
    expect(sp.games.a.corrections).toBeUndefined();
    expect(sl.games.a).toEqual({
      week: 3,
      players: { "jonah coleman": { line: "line a", box: "10 car, 48 yds" } },
      defenses: { DEN: "3 Sack" },
    });

    // Done: the next run reads nothing more.
    scoreEvent.mockClear();
    await updateSeasonPoints(fakeS3(files), "b", "data/season-points.json", board("pre"), null, NOW);
    expect(scoreEvent).not.toHaveBeenCalled();
  });

  it("waits while a game is on", async () => {
    const files: Record<string, unknown> = { "data/season-points.json": old() };
    await updateSeasonPoints(fakeS3(files), "b", "data/season-points.json", board("in"), null, NOW);
    expect(scoreEvent).not.toHaveBeenCalled();
  });

  it("tries again next time if the lines file can't be written", async () => {
    const files: Record<string, unknown> = { "data/season-points.json": old() };
    await updateSeasonPoints(
      fakeS3(files, "data/season-lines.json"),
      "b",
      "data/season-points.json",
      board("pre"),
      null,
      NOW,
    );
    const sp = files["data/season-points.json"] as SeasonPoints;
    expect(sp.games.a.lined).toBeUndefined();
    expect(sp.games.a.players.jonahcoleman).toBe(12.3);
  });
});
