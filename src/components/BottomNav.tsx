"use client";

import { useState } from "react";
import Badge from "@mui/material/Badge";
import BottomNavigation from "@mui/material/BottomNavigation";
import BottomNavigationAction from "@mui/material/BottomNavigationAction";
import List from "@mui/material/List";
import ListItemButton from "@mui/material/ListItemButton";
import ListItemText from "@mui/material/ListItemText";
import ListSubheader from "@mui/material/ListSubheader";
import Paper from "@mui/material/Paper";
import Typography from "@mui/material/Typography";
import SportsFootballIcon from "@mui/icons-material/SportsFootball";
import CasinoIcon from "@mui/icons-material/Casino";
import NewspaperIcon from "@mui/icons-material/Newspaper";
import EmojiEventsIcon from "@mui/icons-material/EmojiEvents";
import MoreHorizIcon from "@mui/icons-material/MoreHoriz";
import ResponsiveDialog from "./ResponsiveDialog";

export interface NavGroup {
  id: string;
  label: string;
  tabs: readonly string[];
}

const ICONS: Record<string, React.ReactNode> = {
  matchups: <SportsFootballIcon />,
  sportsbook: <CasinoIcon />,
  "news-group": <NewspaperIcon />,
  postseason: <EmojiEventsIcon />,
};

/** How many nav items get their own button; the rest go under More. */
const MAIN = 4;

/**
 * The phone version of the section tabs: a bar fixed to the bottom of the
 * screen, like an iPhone app. Groups (and More) open a sheet to pick a page.
 */
export default function BottomNav({
  nav,
  current,
  labelOf,
  onSelect,
  icons,
  badges,
  sectionBadges,
  onSection,
}: {
  nav: readonly NavGroup[];
  /** The selected tab id. */
  current: string;
  labelOf: (tabId: string) => string;
  onSelect: (tabId: string) => void;
  /** Icons by nav id, in place of the league site's own. */
  icons?: Record<string, React.ReactNode>;
  /** Red counts by tab id (things waiting on you); a group shows the total of its tabs. */
  badges?: Record<string, number>;
  /** When set, only these tabs' counts add up on their group's button (the rest show only inside it). */
  sectionBadges?: Record<string, number>;
  /** When set, every section gets its own button (no More) and a tap calls this in place of opening a sheet. */
  onSection?: (navId: string) => void;
}) {
  // Which sheet is open: a group's id, "more", or nothing.
  const [sheet, setSheet] = useState<string | null>(null);
  const main = onSection ? nav : nav.slice(0, MAIN);
  const more = onSection ? [] : nav.slice(MAIN);
  const currentGroup = nav.find((n) => n.tabs.includes(current));
  const value = currentGroup && main.includes(currentGroup) ? currentGroup.id : "more";
  const countOf = (n: NavGroup) => n.tabs.reduce((sum, id) => sum + ((sectionBadges ?? badges)?.[id] ?? 0), 0);
  const iconFor = (n: NavGroup) => {
    const icon = (icons ?? ICONS)[n.id];
    const count = countOf(n);
    return count > 0 ? (
      <Badge badgeContent={count} color="error" max={9}>
        {icon}
      </Badge>
    ) : (
      icon
    );
  };

  const pick = (tabId: string) => {
    setSheet(null);
    onSelect(tabId);
  };

  const sheetGroups = sheet === "more" ? more : nav.filter((n) => n.id === sheet);
  const sheetTitle = sheet === "more" ? "More" : sheetGroups[0]?.label;

  return (
    <>
      <Paper
        component="nav"
        aria-label="League sections"
        elevation={8}
        square
        sx={{
          position: "fixed",
          left: 0,
          right: 0,
          bottom: 0,
          zIndex: "appBar",
          borderTop: 1,
          borderColor: "divider",
          // The bar's background runs to the bottom edge; the icons sit above the
          // iPhone's home indicator line. iOS doesn't always report that space
          // (env() can be 0), so keep a minimum, more when opened as the Home Screen app.
          pb: "max(env(safe-area-inset-bottom), 10px)",
          "@media (display-mode: standalone)": { pb: "max(env(safe-area-inset-bottom), 24px)" },
          // On the screen's bottom edge even when the phone has lost track of it (useKeyboard).
          transform: "translateY(var(--nav-shift, 0px))",
          // Out of the way while the phone's keyboard is up (useKeyboard).
          "[data-keyboard] &": { display: "none" },
        }}
      >
        <BottomNavigation
          showLabels
          value={value}
          sx={{
            height: 60,
            bgcolor: "transparent",
            "& .MuiBottomNavigationAction-root": { minWidth: 0, px: 0.5 },
            "& .MuiBottomNavigationAction-label": { fontSize: "0.7rem", whiteSpace: "nowrap" },
            "& .MuiBottomNavigationAction-label.Mui-selected": { fontSize: "0.72rem", fontWeight: 700 },
          }}
        >
          {main.map((n) => (
            <BottomNavigationAction
              key={n.id}
              value={n.id}
              label={n.label}
              aria-label={countOf(n) ? `${n.label}, ${countOf(n)} waiting on you` : undefined}
              icon={iconFor(n)}
              aria-haspopup={!onSection && n.tabs.length > 1 ? "dialog" : undefined}
              onClick={() => (onSection ? onSection(n.id) : n.tabs.length === 1 ? pick(n.tabs[0]) : setSheet(n.id))}
            />
          ))}
          {more.length > 0 && (
            <BottomNavigationAction
              value="more"
              label="More"
              icon={
                more.some(countOf) ? (
                  <Badge variant="dot" color="error">
                    <MoreHorizIcon />
                  </Badge>
                ) : (
                  <MoreHorizIcon />
                )
              }
              aria-haspopup="dialog"
              onClick={() => setSheet("more")}
            />
          )}
        </BottomNavigation>
      </Paper>

      <ResponsiveDialog
        open={sheet !== null}
        onClose={() => setSheet(null)}
        fullWidth
        maxWidth="xs"
        aria-labelledby="nav-sheet-title"
      >
        <Typography id="nav-sheet-title" variant="subtitle1" component="h2" sx={{ fontWeight: 700, px: 2.5, pt: 1 }}>
          {sheetTitle}
        </Typography>
        <List sx={{ pb: 2 }}>
          {sheetGroups.map((g) => (
            <li key={g.id}>
              <ul style={{ padding: 0 }}>
                {sheet === "more" && (
                  <ListSubheader sx={{ bgcolor: "transparent", lineHeight: "36px" }}>{g.label}</ListSubheader>
                )}
                {g.tabs.map((id) => (
                  <ListItemButton
                    key={id}
                    selected={id === current}
                    onClick={() => pick(id)}
                    sx={{ px: 2.5, minHeight: 48 }}
                  >
                    <ListItemText primary={labelOf(id)} />
                    {(badges?.[id] ?? 0) > 0 && <Badge badgeContent={badges![id]} color="error" sx={{ mr: 1 }} />}
                  </ListItemButton>
                ))}
              </ul>
            </li>
          ))}
        </List>
      </ResponsiveDialog>
    </>
  );
}
