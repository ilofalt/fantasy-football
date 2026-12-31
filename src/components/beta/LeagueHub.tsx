"use client";

import type { ComponentType } from "react";
import Box from "@mui/material/Box";
import ButtonBase from "@mui/material/ButtonBase";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import type { SvgIconProps } from "@mui/material/SvgIcon";
import ChatBubbleOutlineIcon from "@mui/icons-material/ChatBubbleOutlineOutlined";
import CasinoOutlinedIcon from "@mui/icons-material/CasinoOutlined";
import GroupsOutlinedIcon from "@mui/icons-material/GroupsOutlined";
import SportsKabaddiIcon from "@mui/icons-material/SportsKabaddi";
import CompareArrowsIcon from "@mui/icons-material/CompareArrows";
import StyleOutlinedIcon from "@mui/icons-material/StyleOutlined";
import EmojiEventsOutlinedIcon from "@mui/icons-material/EmojiEventsOutlined";
import HistoryEduOutlinedIcon from "@mui/icons-material/HistoryEduOutlined";
import LightbulbOutlinedIcon from "@mui/icons-material/LightbulbOutlined";
import ReceiptLongOutlinedIcon from "@mui/icons-material/ReceiptLongOutlined";
import HistoryOutlinedIcon from "@mui/icons-material/HistoryOutlined";
import NewReleasesOutlinedIcon from "@mui/icons-material/NewReleasesOutlined";
import GavelIcon from "@mui/icons-material/Gavel";
import AdminPanelSettingsOutlinedIcon from "@mui/icons-material/AdminPanelSettingsOutlined";

// The League button's page: everything visited now and then, as tiles on one screen, in place of a
// pop-up list. Each tile opens its page; the strip at the top of that page leads back here. A tile with
// something happening shows it under its name (the chat's newest message, the newest move).

const ICONS: Record<string, ComponentType<SvgIconProps>> = {
  chat: ChatBubbleOutlineIcon,
  sportsbook: CasinoOutlinedIcon,
  managers: GroupsOutlinedIcon,
  rivalries: SportsKabaddiIcon,
  swap: CompareArrowsIcon,
  cards: StyleOutlinedIcon,
  seasons: EmojiEventsOutlinedIcon,
  history: HistoryEduOutlinedIcon,
  suggestions: LightbulbOutlinedIcon,
  activity: ReceiptLongOutlinedIcon,
  rules: GavelIcon,
  actions: HistoryOutlinedIcon,
  releases: NewReleasesOutlinedIcon,
  commissioner: AdminPanelSettingsOutlinedIcon,
};

export type HubTile = { id: string; label: string; blurb: string };
export type HubGroup = { title: string; tiles: readonly HubTile[] };

export default function LeagueHub({
  groups,
  onOpen,
  badges = {},
  live = {},
}: {
  groups: readonly HubGroup[];
  onOpen: (id: string) => void;
  badges?: Partial<Record<string, number>>;
  /** What's happening on a tile's page right now, shown in place of its blurb. */
  live?: Partial<Record<string, string>>;
}) {
  return (
    <>
      {groups.map((g) => (
        <Box key={g.title} component="section" aria-label={g.title} sx={{ mb: { xs: 2, sm: 3 } }}>
          <Typography
            component="h3"
            color="textSecondary"
            sx={{
              fontWeight: 700,
              fontSize: { xs: "0.75rem", sm: "0.78rem" },
              textTransform: "uppercase",
              letterSpacing: "0.04em",
              mb: 1,
            }}
          >
            {g.title}
          </Typography>
          <Box
            sx={{
              display: "grid",
              gap: 1,
              gridTemplateColumns: { xs: "repeat(2, minmax(0, 1fr))", sm: "repeat(3, minmax(0, 1fr))" },
            }}
          >
            {g.tiles.map((t) => {
              const Icon = ICONS[t.id];
              const now = live[t.id];
              return (
                <ButtonBase
                  key={t.id}
                  onClick={() => onOpen(t.id)}
                  sx={{
                    // Its text starts at the top: a button would center it in a row with a taller tile.
                    display: "flex",
                    flexDirection: "column",
                    alignItems: "stretch",
                    justifyContent: "flex-start",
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
                  <Stack direction="row" spacing={0.75} sx={{ alignItems: "center" }}>
                    {Icon && (
                      <Icon sx={{ fontSize: { xs: 18, sm: 20 }, color: "secondary.main", flexShrink: 0 }} aria-hidden />
                    )}
                    <Typography sx={{ fontWeight: 700, fontSize: { xs: "0.875rem", sm: "1rem" }, minWidth: 0 }}>
                      {t.label}
                      {(badges[t.id] ?? 0) > 0 && (
                        <Box
                          component="span"
                          aria-label={`${badges[t.id]} new`}
                          sx={{
                            ml: 0.75,
                            px: 0.75,
                            minWidth: 18,
                            display: "inline-block",
                            textAlign: "center",
                            borderRadius: 9,
                            bgcolor: "error.main",
                            color: "error.contrastText",
                            fontSize: "0.75rem",
                            fontWeight: 700,
                            lineHeight: "18px",
                            verticalAlign: "middle",
                          }}
                        >
                          {badges[t.id]}
                        </Box>
                      )}
                    </Typography>
                  </Stack>
                  <Typography
                    color={now ? "textPrimary" : "textSecondary"}
                    sx={{
                      fontSize: { xs: "0.75rem", sm: "0.8125rem" },
                      mt: 0.25,
                      // A live line is someone's words: two lines at most.
                      ...(now
                        ? {
                            display: "-webkit-box",
                            WebkitLineClamp: 2,
                            WebkitBoxOrient: "vertical",
                            overflow: "hidden",
                            overflowWrap: "anywhere",
                          }
                        : {}),
                    }}
                  >
                    {now ?? t.blurb}
                  </Typography>
                </ButtonBase>
              );
            })}
          </Box>
        </Box>
      ))}
    </>
  );
}
