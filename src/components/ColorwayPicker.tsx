"use client";

import { lazy, Suspense, useEffect, useState } from "react";
import { useColorScheme } from "@mui/material/styles";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Divider from "@mui/material/Divider";
import IconButton from "@mui/material/IconButton";
import List from "@mui/material/List";
import ListItemButton from "@mui/material/ListItemButton";
import ListItemIcon from "@mui/material/ListItemIcon";
import ListItemText from "@mui/material/ListItemText";
import ListSubheader from "@mui/material/ListSubheader";
import Menu from "@mui/material/Menu";
import MenuItem from "@mui/material/MenuItem";
import Tooltip from "@mui/material/Tooltip";
import Typography from "@mui/material/Typography";
import CheckIcon from "@mui/icons-material/Check";
import PaletteOutlinedIcon from "@mui/icons-material/PaletteOutlined";
import { COLORWAYS, type Colorway } from "@/theme";
import { restoreTeam, setTeam, type TeamPick, useTeam } from "@/lib/colorways/teamStore";

/** "Match my phone": Daylight when the phone is light, Night game when it's dark. */
const AUTO = "auto";
const DAYLIGHT = COLORWAYS.find((c) => c.id === "light")!;
const NIGHT = COLORWAYS.find((c) => c.id === "dark")!;

/** A chip of the colorway: its page color, with dots for what you press and the brand. */
function Swatch({ background, dots }: { background: string; dots: string[] }) {
  return (
    <Box
      aria-hidden
      sx={{
        width: 36,
        height: 24,
        borderRadius: 1,
        border: 1,
        borderColor: "divider",
        background,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        gap: 0.5,
      }}
    >
      {dots.map((d, i) => (
        <Box key={i} sx={{ width: 9, height: 9, borderRadius: "50%", bgcolor: d }} />
      ))}
    </Box>
  );
}

const swatchOf = (c: Colorway) => (
  <Swatch background={c.palette.background.default} dots={[c.palette.primary.main, c.palette.secondary.main]} />
);

/** The colorway picked ("auto" while following the phone), and a way to pick one. Null until the page knows. */
function useColorway() {
  const { mode, lightColorScheme, darkColorScheme, setMode, setColorScheme } = useColorScheme();
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    // Deliberately setting state on mount: this is the standard pattern for
    // deferring client-only rendering until after hydration, to avoid an
    // SSR/CSR mismatch (the picked colorway is unknown on the server).
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setMounted(true);
  }, []);

  const team = useTeam();
  const current = !mounted
    ? null
    : team
      ? team.id
      : mode === "system"
        ? AUTO
        : mode === "dark"
          ? darkColorScheme
          : lightColorScheme;

  const pick = (id: string) => {
    setTeam(null);
    if (id === AUTO) {
      setColorScheme({ light: "light", dark: "dark" });
      setMode("system");
      return;
    }
    const c = COLORWAYS.find((w) => w.id === id);
    if (!c) return;
    setColorScheme(c.mode === "dark" ? { dark: c.id } : { light: c.id });
    setMode(c.mode);
  };

  /** An NFL team's colorway: its colors laid over Daylight or Night game. */
  const pickTeam = (p: TeamPick) => {
    setTeam(p);
    setColorScheme(p.mode === "dark" ? { dark: "dark" } : { light: "light" });
    setMode(p.mode);
  };

  return { current, team, pick, pickTeam };
}

/**
 * Always in the header: puts back an NFL team colorway picked on an earlier visit, and gives the phone's
 * status bar the picked colorway's color ("Match my phone" keeps the page's own).
 */
export function ColorwayStatusBar() {
  const { current, team } = useColorway();
  useEffect(restoreTeam, []);
  useEffect(() => {
    if (!current) return;
    const bar = team?.bar ?? COLORWAYS.find((c) => c.id === current)?.bar;
    document.querySelectorAll<HTMLMetaElement>('meta[name="theme-color"]').forEach((m) => {
      m.dataset.original ??= m.content;
      m.content = bar ?? m.dataset.original;
    });
  }, [current, team]);
  return null;
}

/** Every choice, "Match my phone" first: [id, name, blurb, swatch]. */
const CHOICES: [string, string, string, React.ReactNode][] = [
  [
    AUTO,
    "Match my phone",
    "Daylight or Night game",
    <Swatch
      key="auto"
      background={`linear-gradient(135deg, ${DAYLIGHT.palette.background.default} 50%, ${NIGHT.palette.background.default} 50%)`}
      dots={[DAYLIGHT.palette.primary.main, NIGHT.palette.primary.main]}
    />,
  ],
  ...COLORWAYS.map((c): [string, string, string, React.ReactNode] => [c.id, c.name, c.blurb, swatchOf(c)]),
];

/** Downloaded only when "NFL teams" is opened. */
const TeamColorways = lazy(() => import("./TeamColorways"));

/**
 * The colorways as a list on a page (Edit profile): light and dark mode and the league's colorways, then
 * a light and a dark one for every NFL team, behind a button so they're only downloaded when wanted.
 */
export function ColorwayOptions() {
  const { current, team, pick, pickTeam } = useColorway();
  const [teamsOpen, setTeamsOpen] = useState(false);
  return (
    <>
      <LeagueColorways current={current} pick={pick} />
      {team && !teamsOpen && (
        <ListItemButton selected sx={{ borderRadius: 1, mt: 0.5 }} onClick={() => setTeamsOpen(true)}>
          <ListItemText primary={team.name} secondary="NFL team colors" />
          <CheckIcon fontSize="small" sx={{ ml: 2, color: "primary.main" }} />
        </ListItemButton>
      )}
      {teamsOpen ? (
        <Suspense
          fallback={
            <Typography variant="body2" color="textSecondary" sx={{ py: 2, px: 2 }}>
              Loading the teams…
            </Typography>
          }
        >
          <TeamColorways current={team?.id ?? null} onPick={pickTeam} />
        </Suspense>
      ) : (
        <Button variant="outlined" sx={{ mt: 1.5 }} onClick={() => setTeamsOpen(true)}>
          NFL teams
        </Button>
      )}
    </>
  );
}

function LeagueColorways({ current, pick }: { current: string | null; pick: (id: string) => void }) {
  return (
    <List dense disablePadding aria-label="Colors" role="radiogroup">
      {CHOICES.map(([id, name, blurb, swatch], i) => {
        const on = current === id;
        return (
          <Box key={id}>
            {i === 1 && <Divider component="div" sx={{ my: 0.5 }} />}
            <ListItemButton
              role="radio"
              aria-checked={on}
              selected={on}
              onClick={() => pick(id)}
              sx={{ borderRadius: 1 }}
            >
              <ListItemIcon sx={{ mr: 1.5 }}>{swatch}</ListItemIcon>
              <ListItemText primary={name} secondary={blurb} />
              <CheckIcon
                fontSize="small"
                sx={{ ml: 2, color: "primary.main", visibility: on ? "visible" : "hidden" }}
              />
            </ListItemButton>
          </Box>
        );
      })}
    </List>
  );
}

/** The palette button in the header (for visitors who aren't logged in; managers pick in Edit profile). */
export default function ColorwayPicker() {
  const { current, pick } = useColorway();
  const [anchor, setAnchor] = useState<HTMLElement | null>(null);

  if (!current) {
    return (
      <IconButton aria-label="Colors" sx={{ visibility: "hidden" }}>
        <PaletteOutlinedIcon />
      </IconButton>
    );
  }

  const item = ([id, name, blurb, swatch]: (typeof CHOICES)[number]) => {
    const on = current === id;
    return (
      <MenuItem
        key={id}
        role="menuitemradio"
        aria-checked={on}
        selected={on}
        onClick={() => {
          setAnchor(null);
          pick(id);
        }}
      >
        <ListItemIcon sx={{ mr: 1.5 }}>{swatch}</ListItemIcon>
        <ListItemText primary={name} secondary={blurb} />
        <CheckIcon fontSize="small" sx={{ ml: 2, color: "primary.main", visibility: on ? "visible" : "hidden" }} />
      </MenuItem>
    );
  };

  return (
    <>
      <Tooltip title="Colors">
        <IconButton
          aria-label="Colors"
          aria-haspopup="menu"
          aria-expanded={anchor ? true : undefined}
          onClick={(e) => setAnchor(e.currentTarget)}
          color="inherit"
        >
          <PaletteOutlinedIcon />
        </IconButton>
      </Tooltip>
      <Menu
        anchorEl={anchor}
        open={Boolean(anchor)}
        onClose={() => setAnchor(null)}
        anchorOrigin={{ vertical: "bottom", horizontal: "right" }}
        transformOrigin={{ vertical: "top", horizontal: "right" }}
        slotProps={{ list: { "aria-label": "Colors", dense: true } }}
      >
        <ListSubheader role="presentation" sx={{ lineHeight: 2.5, bgcolor: "transparent" }}>
          Colors
        </ListSubheader>
        {item(CHOICES[0])}
        <Divider />
        {CHOICES.slice(1).map(item)}
      </Menu>
    </>
  );
}
