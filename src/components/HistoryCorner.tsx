import Box from "@mui/material/Box";
import Card from "@mui/material/Card";
import Container from "@mui/material/Container";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import { history } from "@/content/history";
import { historyArticles } from "@/content/historyCorner";
import { allManagers, managerGames, recordText, tally, winPct } from "@/lib/history/stats";
import { ArticleCard } from "./News";
import { RecordWatch } from "./SeasonInsights";
import Permalink from "./Permalink";

const fmt = (n: number) => n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

/** Career totals for every manager, from every game since 2022. */
export function allTimeStandings() {
  const { current, former } = allManagers(history);
  return [...current, ...former]
    .map((manager) => {
      const regular = tally(managerGames(history, manager, ["regular"]));
      const playoffs = tally(managerGames(history, manager, ["playoff"]));
      const all = tally(managerGames(history, manager));
      const seasons = new Set(managerGames(history, manager).map((g) => g.year)).size;
      const titles = history.seasons.filter((s) => s.finish?.[0] === manager).length;
      return { manager, former: former.includes(manager), seasons, regular, playoffs, all, titles };
    })
    .sort((a, b) => winPct(b.regular) - winPct(a.regular) || b.regular.pf - a.regular.pf);
}

function AllTimeStandings() {
  const rows = allTimeStandings();
  return (
    <Card variant="outlined" id="all-time" sx={{ p: { xs: 2.5, md: 3 } }}>
      <Stack direction="row" sx={{ alignItems: "center", mb: 0.5 }}>
        <Typography variant="h6" component="h3" sx={{ fontWeight: 700 }}>
          All-time standings
        </Typography>
        <Permalink tab="history" anchor="all-time" label="the all-time standings" />
      </Stack>
      <Typography variant="body2" color="textSecondary" sx={{ mb: 2 }}>
        Cumulative records since 2022, sorted by regular-season win percentage. Points for and against include every
        game: regular season, playoffs, and the Toilet Bowl.
      </Typography>
      <Box sx={{ overflowX: "auto" }}>
        <Box
          component="table"
          aria-label="All-time standings"
          sx={{
            width: "100%",
            borderCollapse: "collapse",
            fontVariantNumeric: "tabular-nums",
            "& th, & td": {
              py: 1,
              px: 1,
              borderBottom: 1,
              borderColor: "divider",
              textAlign: "right",
              whiteSpace: "nowrap",
            },
            "& th": { fontSize: "0.8125rem", fontWeight: 600, color: "text.secondary" },
            "& th:first-of-type, & td:first-of-type": { textAlign: "left" },
            "& tbody tr:last-of-type td": { borderBottom: 0 },
          }}
        >
          <thead>
            <tr>
              <th scope="col">Manager</th>
              <th scope="col">Seasons</th>
              <th scope="col">Record</th>
              <th scope="col">Win %</th>
              <th scope="col">Playoffs</th>
              <th scope="col">Titles</th>
              <th scope="col">PF</th>
              <th scope="col">PA</th>
              <th scope="col">PF / game</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.manager}>
                <td>
                  {r.manager}
                  {r.former && (
                    <Typography component="span" variant="caption" color="textSecondary">
                      {" "}
                      (former)
                    </Typography>
                  )}
                </td>
                <td>{r.seasons}</td>
                <td>{recordText(r.regular)}</td>
                <td>{(winPct(r.regular) * 100).toFixed(1)}%</td>
                <td>{r.playoffs.games ? recordText(r.playoffs) : "—"}</td>
                <td>{r.titles || "—"}</td>
                <td>{fmt(r.all.pf)}</td>
                <td>{fmt(r.all.pa)}</td>
                <td>{(r.all.pf / r.all.games).toFixed(2)}</td>
              </tr>
            ))}
          </tbody>
        </Box>
      </Box>
    </Card>
  );
}

export default function HistoryCorner() {
  return (
    <Box component="section" id="history" sx={{ pb: { xs: 8, md: 12 } }}>
      <Container maxWidth="md">
        <Typography variant="h5" component="h2" sx={{ fontWeight: 700, mb: 1 }}>
          History Corner
        </Typography>
        <Typography color="textSecondary" sx={{ mb: 3 }}>
          Every season since 2022: career records, the best and worst teams and drafts, the biggest steals and busts,
          the luckiest managers, the worst benchings, the best pickups, and the managers who never stop trading or
          working the wire. Every lineup, draft, and pickup from past years is in Previous Seasons.
        </Typography>
        <Stack spacing={3}>
          <RecordWatch />
          <AllTimeStandings />
          {historyArticles.map((article) => (
            <ArticleCard key={article.id} article={article} featured={false} tab="history" />
          ))}
        </Stack>
      </Container>
    </Box>
  );
}
