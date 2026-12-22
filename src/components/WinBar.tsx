"use client";

import Box from "@mui/material/Box";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";

/**
 * The win probability bar, used by the league site's and the beta's matchup windows. The logged-in
 * manager's side is green and their opponent's red; a game they're not in keeps the league colors.
 */
export default function WinBar({ a, b, chance, me }: { a: string; b: string; chance: number; me?: string | null }) {
  // Never 0% or 100% while there's something left to play (a decided game doesn't show the bar).
  const pct = Math.min(99, Math.max(1, Math.round(chance * 100)));
  const colorOf = (m: string, other: string) =>
    me && m === me ? "success.main" : me && other === me ? "error.main" : null;
  const left = colorOf(a, b);
  const right = colorOf(b, a);
  return (
    <Box sx={{ mb: { xs: 1, sm: 2 } }}>
      <Stack direction="row" sx={{ justifyContent: "space-between", mb: { xs: 0.25, sm: 0.5 } }}>
        <Typography variant="caption" sx={{ fontWeight: 700, color: left ?? undefined }}>
          {pct}%
        </Typography>
        <Typography variant="caption" color="text.secondary">
          Win probability
        </Typography>
        <Typography variant="caption" sx={{ fontWeight: 700, color: right ?? undefined }}>
          {100 - pct}%
        </Typography>
      </Stack>
      <Box
        role="img"
        aria-label={`${a} ${pct}% to win, ${b} ${100 - pct}%`}
        sx={{ display: "flex", height: 8, borderRadius: 4, overflow: "hidden", bgcolor: "action.hover" }}
      >
        <Box sx={{ width: `${pct}%`, bgcolor: left ?? "primary.main" }} />
        <Box sx={{ flex: 1, bgcolor: right ?? "secondary.main" }} />
      </Box>
    </Box>
  );
}
