"use client";

import Box from "@mui/material/Box";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import { leaderboard, type Bet } from "@/lib/bets/types";
import ManagerAvatar from "@/components/ManagerAvatar";

// Who's up and who's down on side bets: net FAAB won or lost on settled bets, best first.

const display = "var(--font-display), 'Oswald', 'Arial Narrow', Impact, sans-serif";

export default function Leaderboard({ bets, me }: { bets: Bet[]; me: string }) {
  const rows = leaderboard(bets);
  if (!rows.length)
    return (
      <Typography color="textSecondary">
        Nobody&rsquo;s won or lost a bet yet. The board fills in as bets settle.
      </Typography>
    );
  return (
    <Stack
      component="ol"
      spacing={0.5}
      sx={{ listStyle: "none", p: 0, m: 0, mt: 1 }}
      aria-label="SportsBook leaderboard"
    >
      {rows.map((r, i) => {
        const record = `${r.wins}-${r.losses}${r.pushes ? `-${r.pushes}` : ""}`;
        return (
          <Stack
            key={r.manager}
            component="li"
            direction="row"
            spacing={1.5}
            sx={{
              alignItems: "center",
              px: 1,
              py: 0.75,
              borderRadius: 2,
              bgcolor: r.manager === me ? "action.selected" : undefined,
            }}
          >
            <Typography sx={{ width: 22, textAlign: "right", color: "text.secondary", fontWeight: 700 }}>
              {i + 1}
            </Typography>
            <ManagerAvatar name={r.manager} size={30} />
            <Box sx={{ flex: 1, minWidth: 0 }}>
              <Typography sx={{ fontWeight: 600 }} noWrap>
                {r.manager}
              </Typography>
              <Typography variant="caption" color="textSecondary">
                {record} · {r.wagered} FAAB bet
              </Typography>
            </Box>
            <Typography
              aria-label={`Net ${r.net} FAAB`}
              sx={{
                fontFamily: display,
                fontSize: "1.35rem",
                fontWeight: 700,
                color: r.net > 0 ? "success.main" : r.net < 0 ? "error.main" : "text.secondary",
              }}
            >
              {r.net > 0 ? `+${r.net}` : r.net < 0 ? `−${-r.net}` : "0"}
            </Typography>
          </Stack>
        );
      })}
    </Stack>
  );
}
