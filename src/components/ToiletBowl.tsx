"use client";

import Box from "@mui/material/Box";
import Card from "@mui/material/Card";
import Container from "@mui/material/Container";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import { seedingStatus, seedingStandings } from "@/content/projectedStandings";
import { toiletBowlBracket } from "@/content/postseason";
import { seedTeams } from "@/lib/playoffs/seed";
import BracketView from "./BracketView";
import { liveWeekOf, useLiveSnapshot } from "@/lib/live/useLiveWeek";
import { fillBracket, withDecided } from "@/lib/season/auto";
import { useLeague } from "@/lib/season/leagueStore";
import { canOpenWeek, useBracketMatchup } from "./BracketMatchup";
import Permalink from "./Permalink";

const RULES = [
  "Seeds 7–12 play the Toilet Bowl in Weeks 15–17, and the loser moves on.",
  "Week 15: 7 plays 10 and 8 plays 9. Seeds 11 and 12 have a bye.",
  "Week 16: the two Week 15 losers play seeds 11 and 12. The 12 seed gets the higher remaining seed.",
  "Week 17: the two Week 16 losers play for the Toilet Bowl, and the loser takes it.",
  "Teams that get out play for their final place: the Week 15 winners for 7th in Week 16, and the Week 16 winners for 9th in Week 17.",
  "To lose the Toilet Bowl, seeds 7–10 have to lose all three games. Seeds 11 and 12 only have to lose two.",
];

export default function ToiletBowl() {
  const seeded = seedTeams(seedingStandings());
  const snapshot = useLiveSnapshot();
  const live = liveWeekOf(snapshot);
  const { results } = useLeague();
  const { onOpen, dialog } = useBracketMatchup(snapshot);

  return (
    <Box component="section" id="toiletbowl" sx={{ pb: { xs: 8, md: 12 } }}>
      <Container maxWidth="md">
        <Stack
          direction={{ xs: "column", sm: "row" }}
          spacing={1}
          sx={{ justifyContent: "space-between", alignItems: { sm: "baseline" }, mb: 1 }}
        >
          <Typography variant="h5" component="h2" sx={{ fontWeight: 700 }}>
            Toilet Bowl
          </Typography>
          <Typography variant="body2" color="text.secondary">
            {seedingStatus()}
          </Typography>
        </Stack>
        <Typography color="text.secondary" sx={{ mb: 3 }}>
          The official Toilet Bowl bracket. Yahoo&apos;s version is wrong; this one counts.
        </Typography>

        <Stack spacing={3}>
          <Card variant="outlined" id="toilet-bowl-bracket" sx={{ p: { xs: 2.5, md: 3 } }}>
            <Stack direction="row" sx={{ alignItems: "center", mb: 2 }}>
              <Typography variant="h6" component="h3" sx={{ fontWeight: 700 }}>
                Bracket
              </Typography>
              <Permalink tab="toiletbowl" anchor="toilet-bowl-bracket" label="the Toilet Bowl bracket" />
            </Stack>
            <BracketView bracket={fillBracket(toiletBowlBracket, seeded, withDecided(results, snapshot))} seeded={seeded} live={live} onOpen={onOpen} canOpen={(week) => canOpenWeek(week, snapshot)} label="Toilet Bowl bracket" />
          </Card>

          <Card variant="outlined" id="rules" sx={{ p: { xs: 2.5, md: 3 } }}>
            <Stack direction="row" sx={{ alignItems: "center", mb: 1 }}>
              <Typography variant="h6" component="h3" sx={{ fontWeight: 700 }}>
                How it works
              </Typography>
              <Permalink tab="toiletbowl" anchor="rules" label="the Toilet Bowl rules" />
            </Stack>
            <Box component="ul" sx={{ m: 0, pl: 2.5 }}>
              {RULES.map((rule) => (
                <Typography component="li" key={rule} sx={{ lineHeight: 1.7, mb: 0.75 }}>
                  {rule}
                </Typography>
              ))}
            </Box>
          </Card>
        </Stack>
      </Container>
      {dialog}
    </Box>
  );
}
