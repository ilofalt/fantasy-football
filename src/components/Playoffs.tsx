import Box from "@mui/material/Box";
import Card from "@mui/material/Card";
import Chip from "@mui/material/Chip";
import Container from "@mui/material/Container";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import { seedingNote, standings } from "@/content/standings";
import { playoffBracket } from "@/content/postseason";
import { gamesBack, PLAYOFF_TEAMS, seedTeams, type SeededTeam } from "@/lib/playoffs/seed";
import BracketView from "./BracketView";
import Permalink from "./Permalink";

function record(t: SeededTeam): string {
  return t.ties ? `${t.wins}-${t.losses}-${t.ties}` : `${t.wins}-${t.losses}`;
}

export default function Playoffs() {
  const seeded = seedTeams(standings);

  return (
    <Box component="section" id="playoffs" sx={{ pb: { xs: 8, md: 12 } }}>
      <Container maxWidth="lg">
        <Stack
          direction={{ xs: "column", sm: "row" }}
          spacing={1}
          sx={{ justifyContent: "space-between", alignItems: { sm: "baseline" }, mb: 1 }}
        >
          <Typography variant="h5" component="h2" sx={{ fontWeight: 700 }}>
            Playoffs
          </Typography>
          <Typography variant="body2" color="text.secondary">
            {seedingNote()}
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
            <BracketView bracket={playoffBracket} seeded={seeded} label="Playoff bracket" />
            <Typography variant="body2" color="text.secondary" sx={{ mt: 2.5, lineHeight: 1.6 }}>
              The bracket reseeds after round 1: the 1 seed plays the lowest remaining seed and the 2 seed plays the
              other winner. In a tied playoff game, the higher seed advances.
            </Typography>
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
    </Box>
  );
}
