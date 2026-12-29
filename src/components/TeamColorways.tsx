"use client";

import { useMemo, useState } from "react";
import Box from "@mui/material/Box";
import ButtonBase from "@mui/material/ButtonBase";
import ToggleButton from "@mui/material/ToggleButton";
import ToggleButtonGroup from "@mui/material/ToggleButtonGroup";
import Typography from "@mui/material/Typography";
import { TEAMS, teamColorway, teamPick } from "@/lib/colorways/teams";
import type { TeamPick } from "@/lib/colorways/teamStore";

// Edit profile's NFL team colorways: light or dark, then a team. Loaded only when "NFL teams" is opened
// (ColorwayOptions), so the teams and their colors are no part of a page's download.

export default function TeamColorways({
  current,
  onPick,
}: {
  current: string | null;
  onPick: (pick: TeamPick) => void;
}) {
  const [mode, setMode] = useState<"light" | "dark">(current?.endsWith("-light") ? "light" : "dark");
  const colorways = useMemo(() => TEAMS.map((t) => teamColorway(t, mode)), [mode]);

  return (
    <Box sx={{ mt: 2 }}>
      <Box sx={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 1, mb: 1.5 }}>
        <Typography variant="subtitle2" component="h4">
          NFL teams
        </Typography>
        <ToggleButtonGroup
          size="small"
          exclusive
          value={mode}
          onChange={(_, m: "light" | "dark" | null) => m && setMode(m)}
          aria-label="Light or dark"
        >
          <ToggleButton value="light">Light</ToggleButton>
          <ToggleButton value="dark">Dark</ToggleButton>
        </ToggleButtonGroup>
      </Box>
      <Box
        role="radiogroup"
        aria-label="NFL team colors"
        sx={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(84px, 1fr))", gap: 1 }}
      >
        {colorways.map((c) => {
          const on = current === c.id;
          const p = c.palette;
          return (
            <ButtonBase
              key={c.id}
              role="radio"
              aria-checked={on}
              aria-label={`${c.team.name} ${mode}`}
              title={c.team.blurb}
              onClick={() => onPick(teamPick(c))}
              sx={{
                flexDirection: "column",
                gap: 0.75,
                py: 1,
                px: 0.5,
                borderRadius: 1.5,
                border: 2,
                borderColor: on ? "primary.main" : "divider",
                bgcolor: p.background.default,
                color: p.text?.primary,
                "&:focus-visible": { outline: 2, outlineColor: "primary.main", outlineOffset: 2 },
              }}
            >
              <Box sx={{ display: "flex", gap: 0.5 }} aria-hidden>
                {[p.primary.main, p.secondary.main].map((d, i) => (
                  <Box key={i} sx={{ width: 14, height: 14, borderRadius: "50%", bgcolor: d }} />
                ))}
              </Box>
              <Typography variant="caption" sx={{ fontWeight: on ? 700 : 500, lineHeight: 1.2 }}>
                {c.team.name}
              </Typography>
            </ButtonBase>
          );
        })}
      </Box>
    </Box>
  );
}
