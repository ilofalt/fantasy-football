"use client";

import { useEffect, useState } from "react";
import { useColorScheme } from "@mui/material/styles";
import Box from "@mui/material/Box";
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
import CheckIcon from "@mui/icons-material/Check";
import PaletteOutlinedIcon from "@mui/icons-material/PaletteOutlined";
import { COLORWAYS, type Colorway } from "@/theme";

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

  const current = !mounted ? null : mode === "system" ? AUTO : mode === "dark" ? darkColorScheme : lightColorScheme;

  const pick = (id: string) => {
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

  return { current, pick };
}

/** The phone's status bar takes the picked colorway's color; "Match my phone" keeps the page's own. Always in the header. */
export function ColorwayStatusBar() {
  const { current } = useColorway();
  useEffect(() => {
    if (!current) return;
    const bar = COLORWAYS.find((c) => c.id === current)?.bar;
    document.querySelectorAll<HTMLMetaElement>('meta[name="theme-color"]').forEach((m) => {
      m.dataset.original ??= m.content;
      m.content = bar ?? m.dataset.original;
    });
  }, [current]);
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

/** The colorways as a list on a page (Edit profile): light and dark mode and the league's colorways. */
export function ColorwayOptions() {
  const { current, pick } = useColorway();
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
