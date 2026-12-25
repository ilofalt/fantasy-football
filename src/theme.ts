import { createColorScheme, extendTheme } from "@mui/material/styles";
import type { ColorSystemOptions, CSSObject, Theme } from "@mui/material/styles";

// The yellow first-down line that marks the open tab.
export const FIRST_DOWN_YELLOW = "#facc15";
const display = "var(--font-display), 'Oswald', 'Arial Narrow', Impact, sans-serif";

const base = {
  colorSchemeSelector: "data-mui-color-scheme",
} as const;
const shared = {
  typography: {
    fontFamily: "var(--font-roboto), Helvetica, Arial, sans-serif",
    h1: { fontFamily: display, textTransform: "uppercase", letterSpacing: "0.02em" },
    h2: { fontFamily: display, textTransform: "uppercase", letterSpacing: "0.02em" },
    h3: { fontFamily: display, textTransform: "uppercase", letterSpacing: "0.02em" },
    h4: { fontFamily: display, letterSpacing: "0.01em" },
    h5: { fontFamily: display, letterSpacing: "0.01em" },
    overline: { fontFamily: display, letterSpacing: "0.14em", fontWeight: 600 },
  },
  shape: {
    borderRadius: 12,
  },
  components: {
    // Space between items is a gap, not a margin on each: rows that wrap line up at the left edge.
    MuiStack: { defaultProps: { useFlexGap: true } },
    MuiTabs: {
      styleOverrides: {
        // The selected tab is marked with the yellow first-down line.
        indicator: { height: 4, borderRadius: 2, backgroundColor: FIRST_DOWN_YELLOW },
      },
    },
    MuiTab: {
      styleOverrides: {
        root: {
          fontFamily: display,
          fontSize: "0.95rem",
          fontWeight: 500,
          letterSpacing: "0.06em",
          textTransform: "uppercase",
        },
      },
    },
  },
} as const;

declare module "@mui/material/styles" {
  interface ColorSchemeOverrides {
    turf: true;
    blackout: true;
    fieldday: true;
    throwback: true;
  }
}

type ColorwayId = "light" | "dark" | "turf" | "blackout" | "fieldday" | "throwback";

export interface Colorway {
  /** The MUI color scheme: "light" and "dark" are the two that "Match my phone" switches between. */
  id: ColorwayId;
  name: string;
  /** What it looks like, for the picker. */
  blurb: string;
  mode: "light" | "dark";
  palette: ColorSystemOptions["palette"] & {
    primary: { main: string };
    secondary: { main: string };
    background: { default: string; paper: string };
  };
  /** The phone's status bar while this colorway is picked. */
  bar: string;
}

// The colorways anyone can pick from the palette button in the header (Dec 2026). Daylight and Night game
// came first (Daylight was picked for the beta from the color options, and the league site took the beta's
// look); "Match my phone" switches between those two. In each, primary marks what you can press and
// secondary is the brand (header line, bottom bar). Each position also keeps its own color in every
// colorway: see POS_COLORS in src/components/beta/ui.tsx.
export const COLORWAYS: Colorway[] = [
  {
    id: "light",
    name: "Daylight",
    blurb: "White and blue",
    mode: "light",
    bar: "#1b6e3a",
    palette: {
      primary: { main: "#1d5fd6" },
      secondary: { main: "#1b6e3a" },
      // Dark enough to read as small text on the page and on the tint behind a player whose game is on.
      success: { main: "#176c36" },
      error: { main: "#b71c1c" },
      warning: { main: "#9a5100" },
      background: { default: "#f4f6f8", paper: "#ffffff" },
      text: { primary: "#111a22", secondary: "#566370" },
      divider: "#e1e6ec",
    },
  },
  {
    id: "dark",
    name: "Night game",
    blurb: "Navy, close to Sleeper",
    mode: "dark",
    bar: "#07100b",
    palette: {
      // Light enough to read as text on navy; buttons filled with it get dark text.
      primary: { main: "#6aa2ff", contrastText: "#0a1424" },
      secondary: { main: "#3ddc97", contrastText: "#06210f" },
      success: { main: "#3ddc97" },
      error: { main: "#ff6b6b" },
      warning: { main: "#ffc247" },
      background: { default: "#0e141b", paper: "#161e27" },
      text: { primary: "#eef2f6", secondary: "#93a1b0" },
      divider: "#26313d",
    },
  },
  {
    id: "turf",
    name: "Turf",
    blurb: "Dark green and gold",
    mode: "dark",
    bar: "#0b1d13",
    palette: {
      primary: { main: "#ffd34d", contrastText: "#1d1600" },
      secondary: { main: "#7fe3a7", contrastText: "#06210f" },
      success: { main: "#5fe08f" },
      error: { main: "#ff7b72" },
      warning: { main: "#ffb454" },
      // Teal, so the beta banner isn't navy on the green.
      info: { main: "#4fd1b5" },
      background: { default: "#0b1d13", paper: "#12291b" },
      text: { primary: "#eef6f0", secondary: "#a2bcab" },
      divider: "#22412f",
    },
  },
  {
    id: "blackout",
    name: "Blackout",
    blurb: "Black and orange",
    mode: "dark",
    bar: "#0a0a0b",
    palette: {
      primary: { main: "#ff8c42", contrastText: "#1a0b00" },
      secondary: { main: "#ffd166", contrastText: "#1d1600" },
      success: { main: "#4ade80" },
      error: { main: "#f87171" },
      warning: { main: "#fbbf24" },
      info: { main: "#7cc4ff" },
      background: { default: "#0a0a0b", paper: "#161618" },
      text: { primary: "#f2f2f3", secondary: "#a1a1aa" },
      divider: "#2a2a2e",
    },
  },
  {
    id: "fieldday",
    name: "Field Day",
    blurb: "Light green and gold",
    mode: "light",
    bar: "#1e7a46",
    palette: {
      primary: { main: "#1e7a46" },
      secondary: { main: "#b8860b" },
      // Dark enough to read as small text on the page and on the tint behind a player whose game is on.
      success: { main: "#176c36" },
      error: { main: "#b71c1c" },
      warning: { main: "#9a5100" },
      info: { main: "#1565c0" },
      background: { default: "#eef4ee", paper: "#ffffff" },
      text: { primary: "#10201a", secondary: "#4f6358" },
      divider: "#d6e3d8",
    },
  },
  {
    id: "throwback",
    name: "Throwback",
    blurb: "Cream, navy and red, like an old program",
    mode: "light",
    bar: "#1f3a68",
    palette: {
      primary: { main: "#1f3a68" },
      secondary: { main: "#a12b2f" },
      success: { main: "#256a34" },
      error: { main: "#b3261e" },
      warning: { main: "#8a5000" },
      info: { main: "#1f5fa8" },
      background: { default: "#f3ecdf", paper: "#fffaf1" },
      text: { primary: "#2a2018", secondary: "#6b5b4a" },
      divider: "#e3d7c2",
    },
  },
];

/** The dark colorways, for styles that only apply on a dark page. */
export const DARK_SCHEMES = COLORWAYS.filter((c) => c.mode === "dark").map((c) => c.id);

/** `styles` on every dark colorway: theme.applyStyles("dark") alone only covers Night game. */
export function darkStyles(t: Theme, styles: CSSObject): CSSObject {
  return Object.assign({}, ...DARK_SCHEMES.map((id) => t.applyStyles(id, styles)));
}

const scheme = (c: Colorway) => ({ palette: { mode: c.mode, ...c.palette } });
const byId = (id: ColorwayId) => COLORWAYS.find((c) => c.id === id)!;

const theme = extendTheme({
  ...base,
  colorSchemes: {
    light: scheme(byId("light")),
    dark: scheme(byId("dark")),
    // MUI fills in the rest of a palette (hover shades, text on buttons) only for light and dark, so the
    // others are filled in here.
    ...(Object.fromEntries(
      COLORWAYS.filter((c) => c.id !== "light" && c.id !== "dark").map((c) => [c.id, createColorScheme(scheme(c))]),
    ) as Record<Exclude<ColorwayId, "light" | "dark">, ColorSystemOptions>),
  },
  ...shared,
});

export default theme;
