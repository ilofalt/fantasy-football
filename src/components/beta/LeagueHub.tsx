"use client";

import Box from "@mui/material/Box";
import ButtonBase from "@mui/material/ButtonBase";
import Typography from "@mui/material/Typography";

// The League button's page: everything visited now and then, as tiles on one screen, in place of a
// pop-up list. Each tile opens its page; the strip at the top of that page leads back here.

export type HubTile = { id: string; label: string; blurb: string };
export type HubGroup = { title: string; tiles: readonly HubTile[] };

export default function LeagueHub({ groups, onOpen }: { groups: readonly HubGroup[]; onOpen: (id: string) => void }) {
  return (
    <>
      {groups.map((g) => (
        <Box key={g.title} component="section" aria-label={g.title} sx={{ mb: { xs: 2, sm: 3 } }}>
          <Typography
            component="h3"
            color="text.secondary"
            sx={{ fontWeight: 700, fontSize: { xs: "0.72rem", sm: "0.78rem" }, textTransform: "uppercase", letterSpacing: "0.04em", mb: 1 }}
          >
            {g.title}
          </Typography>
          <Box sx={{ display: "grid", gap: 1, gridTemplateColumns: { xs: "repeat(2, minmax(0, 1fr))", sm: "repeat(3, minmax(0, 1fr))" } }}>
            {g.tiles.map((t) => (
              <ButtonBase
                key={t.id}
                onClick={() => onOpen(t.id)}
                sx={{
                  display: "block",
                  textAlign: "left",
                  border: 1,
                  borderColor: "divider",
                  borderRadius: 1,
                  bgcolor: "background.paper",
                  px: { xs: 1.5, sm: 2 },
                  py: { xs: 1.25, sm: 1.5 },
                  minHeight: 60,
                  "&:hover": { bgcolor: "action.hover" },
                  "&.Mui-focusVisible": { outline: 2, outlineColor: "primary.main" },
                }}
              >
                <Typography sx={{ fontWeight: 700, fontSize: { xs: "0.875rem", sm: "1rem" } }}>{t.label}</Typography>
                <Typography color="text.secondary" sx={{ fontSize: { xs: "0.75rem", sm: "0.8125rem" }, mt: 0.25 }}>
                  {t.blurb}
                </Typography>
              </ButtonBase>
            ))}
          </Box>
        </Box>
      ))}
    </>
  );
}
