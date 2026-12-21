"use client";

import Box from "@mui/material/Box";
import Card from "@mui/material/Card";
import Chip from "@mui/material/Chip";
import Container from "@mui/material/Container";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import { seedingStatus, seedingStandings } from "@/content/projectedStandings";
import { playoffBracket } from "@/content/postseason";
import { POINTS_PRIZE_LAST_WEEK, pointsRace } from "@/content/pointsRace";
import { gamesBack, PLAYOFF_TEAMS, seedTeams, type SeededTeam } from "@/lib/playoffs/seed";
import BracketView from "./BracketView";
import { liveWeekOf, useLiveSnapshot } from "@/lib/live/useLiveWeek";
import { fillBracket, withDecided } from "@/lib/season/auto";
import { useLeague } from "@/lib/season/leagueStore";
import { canOpenWeek, useBracketMatchup } from "./BracketMatchup";
import Permalink from "./Permalink";

function record(t: SeededTeam): string {
  return t.ties ? `${t.wins}-${t.losses}-${t.ties}` : `${t.wins}-${t.losses}`;
}

export default function Playoffs() {
  const seeded = seedTeams(seedingStandings());
  const snapshot = useLiveSnapshot();
  const live = liveWeekOf(snapshot);
  const { results } = useLeague();
  const { onOpen, dialog } = useBracketMatchup(snapshot);
  const race = pointsRace(snapshot, results);
  const leader = race.rows[0];
  const raceAsOf =
    race.liveWeek !== null
      ? `Through Week ${race.finalThroughWeek}, plus Week ${race.liveWeek} in progress`
      : `Through Week ${race.finalThroughWeek}`;

  return (
    <Box component="section" id="playoffs" sx={{ pb: { xs: 8, md: 12 } }}>
      <Container maxWidth="md">
        <Stack
          direction={{ xs: "column", sm: "row" }}
          spacing={1}
          sx={{ justifyContent: "space-between", alignItems: { sm: "baseline" }, mb: 1 }}
        >
          <Typography variant="h5" component="h2" sx={{ fontWeight: 700 }}>
            Playoffs
          </Typography>
          <Typography variant="body2" color="text.secondary">
            {seedingStatus()}
          </Typography>
        </Stack>
        <Typography color="text.secondary" sx={{ mb: 3 }}>
          The top {PLAYOFF_TEAMS} play for the title, Weeks 15–17. Seeds 1 and 2 have a first-round bye.
        </Typography>

        <Stack spacing={3}>
          <Card variant="outlined" id="playoff-bracket" sx={{ p: { xs: 2.5, md: 3 } }}>
            <Stack direction="row" sx={{ alignItems: "center", mb: 2 }}>
              <Typography variant="h6" component="h3" sx={{ fontWeight: 700 }}>
                Bracket
              </Typography>
              <Permalink tab="playoffs" anchor="playoff-bracket" label="the playoff bracket" />
            </Stack>
            <BracketView bracket={fillBracket(playoffBracket, seeded, withDecided(results, snapshot))} seeded={seeded} live={live} onOpen={onOpen} canOpen={(week) => canOpenWeek(week, snapshot)} label="Playoff bracket" />
            <Typography variant="body2" color="text.secondary" sx={{ mt: 2.5, lineHeight: 1.6 }}>
              The bracket reseeds after round 1: the 1 seed plays the lowest remaining seed and the 2 seed plays the
              other winner. In a tied playoff game, the higher seed advances. The Round 1 losers play for 5th in Week 16, and
              the semifinal losers play for 3rd in Week 17.
            </Typography>
          </Card>

          <Card variant="outlined" id="points-race" sx={{ p: { xs: 2.5, md: 3 } }}>
            <Stack direction="row" sx={{ alignItems: "center", mb: 0.5 }}>
              <Typography variant="h6" component="h3" sx={{ fontWeight: 700 }}>
                Most Points Race
              </Typography>
              <Permalink tab="playoffs" anchor="points-race" label="the most points race" />
            </Stack>
            <Typography variant="body2" color="text.secondary" sx={{ mb: 2, lineHeight: 1.6 }}>
              Most total points from Week 1 through Week {POINTS_PRIZE_LAST_WEEK} gets their league dues back. Every
              week counts for every team, including playoff byes and Toilet Bowl weeks. {raceAsOf}.
            </Typography>
            {leader && (
              <Stack direction="row" spacing={1} sx={{ alignItems: "center", flexWrap: "wrap", mb: 2 }}>
                <Typography sx={{ fontWeight: 700 }}>
                  {leader.manager} leads with {leader.total.toFixed(2)}
                </Typography>
                <Chip size="small" color="primary" label="Dues back" />
              </Stack>
            )}
            <Box sx={{ overflowX: "auto" }}>
              <Box
                component="table"
                aria-label="Most points race"
                sx={{
                  width: "100%",
                  borderCollapse: "collapse",
                  fontVariantNumeric: "tabular-nums",
                  "& th, & td": { py: 1, px: 1, borderBottom: 1, borderColor: "divider", textAlign: "right", whiteSpace: "nowrap" },
                  "& th": { fontSize: "0.8125rem", fontWeight: 600, color: "text.secondary" },
                  "& th:nth-of-type(2), & td:nth-of-type(2)": { textAlign: "left", width: "100%" },
                  "& tbody tr:last-of-type td": { borderBottom: 0 },
                }}
              >
                <thead>
                  <tr>
                    <th scope="col">#</th>
                    <th scope="col">Manager</th>
                    <th scope="col">Points</th>
                    <th scope="col">Behind</th>
                  </tr>
                </thead>
                <tbody>
                  {race.rows.map((r) => (
                    <tr key={r.manager}>
                      <td>{r.rank}</td>
                      <td>{r.manager}</td>
                      <td>{r.total.toFixed(2)}</td>
                      <td>{r.behind ? r.behind.toFixed(2) : "—"}</td>
                    </tr>
                  ))}
                </tbody>
              </Box>
            </Box>
          </Card>

          <Card variant="outlined" id="standings" sx={{ p: { xs: 2.5, md: 3 } }}>
            <Stack direction="row" sx={{ alignItems: "center", mb: 2 }}>
              <Typography variant="h6" component="h3" sx={{ fontWeight: 700 }}>
                Standings
              </Typography>
              <Permalink tab="playoffs" anchor="standings" label="the standings" />
            </Stack>
            <Box sx={{ overflowX: "auto" }}>
              <Box
                component="table"
                aria-label="Standings"
                sx={{
                  width: "100%",
                  minWidth: { xs: 0, sm: 420 },
                  borderCollapse: "collapse",
                  fontVariantNumeric: "tabular-nums",
                  "& th, & td": { py: 1, px: 1, borderBottom: 1, borderColor: "divider", textAlign: "right", whiteSpace: "nowrap" },
                  "& th": { fontSize: "0.8125rem", fontWeight: 600, color: "text.secondary" },
                  "& th:nth-of-type(2), & td:nth-of-type(2)": { textAlign: "left", width: "100%" },
                  "& tbody tr:last-of-type td": { borderBottom: 0 },
                  // PA and Streak are hidden on phones so the table fits without scrolling.
                  "& th:nth-of-type(5), & td:nth-of-type(5), & th:nth-of-type(6), & td:nth-of-type(6)": {
                    display: { xs: "none", sm: "table-cell" },
                  },
                }}
              >
                <thead>
                  <tr>
                    <th scope="col">Seed</th>
                    <th scope="col">Manager</th>
                    <th scope="col">W-L</th>
                    <th scope="col">PF</th>
                    <th scope="col">PA</th>
                    <th scope="col">Streak</th>
                    <th scope="col">GB</th>
                  </tr>
                </thead>
                <tbody>
                  {seeded.map((t) => {
                    const gb = gamesBack(t, seeded);
                    const cutLine = t.seed === PLAYOFF_TEAMS;
                    return (
                      <Box
                        component="tr"
                        key={t.manager}
                        sx={cutLine ? { "& td": { borderBottom: 2, borderBottomColor: "primary.main" } } : undefined}
                      >
                        <td>{t.seed}</td>
                        <td>
                          <Stack direction="row" spacing={1} sx={{ alignItems: "center" }}>
                            <span>{t.manager}</span>
                            {t.seed <= 2 && <Chip size="small" variant="outlined" color="primary" label="Bye" />}
                          </Stack>
                        </td>
                        <td>{record(t)}</td>
                        <td>{t.pointsFor.toFixed(2)}</td>
                        <td>{t.pointsAgainst.toFixed(2)}</td>
                        <td>{t.streak}</td>
                        <td>{gb ?? "—"}</td>
                      </Box>
                    );
                  })}
                </tbody>
              </Box>
            </Box>
            <Typography variant="caption" color="text.secondary" sx={{ display: "block", mt: 1.5 }}>
              The line marks the playoff cut; everyone below it plays the Toilet Bowl. Ties in the standings are broken by
              total points for.
            </Typography>
          </Card>
        </Stack>
      </Container>
      {dialog}
    </Box>
  );
}
