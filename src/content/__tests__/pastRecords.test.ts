import { readFileSync } from "node:fs";
import path from "node:path";
import { recordsOf } from "@/lib/seasons/records";
import type { SeasonData } from "@/lib/seasons/types";
import { pastRecords } from "../pastRecords";
import { seasonRecaps } from "../previousSeasons";

it("has the records every finished season's lineups say", () => {
  const seasons = seasonRecaps.map(
    (s) => JSON.parse(readFileSync(path.join(process.cwd(), "public/seasons", `${s.year}.json`), "utf8")) as SeasonData,
  );
  expect(pastRecords).toEqual(recordsOf(seasons));
});
