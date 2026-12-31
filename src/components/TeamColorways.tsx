"use client";

import { useMemo, useState } from "react";
import Box from "@mui/material/Box";
import ButtonBase from "@mui/material/ButtonBase";
import ToggleButton from "@mui/material/ToggleButton";
import ToggleButtonGroup from "@mui/material/ToggleButtonGroup";
import Typography from "@mui/material/Typography";
import { TEAMS, teamColorway, teamPick } from "@/lib/colorways/teams";
import { teamLogo, type TeamPick } from "@/lib/colorways/teamStore";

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
          const h = c.header;
          // A small picture of the page: the team's header with its stripe, over the page with what you press.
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
                alignItems: "stretch",
                overflow: "hidden",
                borderRadius: 1.5,
                border: 2,
                borderColor: on ? "primary.main" : "divider",
                bgcolor: p.background.default,
                "&:focus-visible": { outline: 2, outlineColor: "primary.main", outlineOffset: 2 },
              }}
            >
              <Box
                sx={{
                  display: "flex",
                  flexDirection: "column",
                  alignItems: "center",
                  gap: 0.25,
                  px: 0.5,
                  pt: 0.75,
                  pb: 0.5,
                  bgcolor: h.bg,
                  color: h.text,
                  borderBottom: 4,
                  borderColor: h.stripe,
                }}
              >
                <Box component="img" src={teamLogo(c.team.id)} alt="" loading="lazy" sx={{ width: 32, height: 32 }} />
                <Typography variant="caption" sx={{ fontWeight: on ? 800 : 600, lineHeight: 1.2 }}>
                  {c.team.name}
                </Typography>
              </Box>
              <Box sx={{ display: "flex", justifyContent: "center", gap: 0.5, py: 1 }} aria-hidden>
                {[p.primary.main, p.secondary.main].map((d, i) => (
                  <Box key={i} sx={{ width: 14, height: 14, borderRadius: "50%", bgcolor: d }} />
                ))}
              </Box>
            </ButtonBase>
          );
        })}
      </Box>
    </Box>
  );
}
