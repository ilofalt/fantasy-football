import { extendTheme } from "@mui/material/styles";

// Game-day palette: turf green, pigskin brown, and the yellow first-down line.
export const FIRST_DOWN_YELLOW = "#facc15";
const display = "var(--font-display), 'Oswald', 'Arial Narrow', Impact, sans-serif";

// Everything but the colors, shared by the league site and the beta.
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

const theme = extendTheme({
  ...base,
  colorSchemes: {
    light: {
      palette: {
        primary: { main: "#1b6e3a" },
        secondary: { main: "#8a4b22" },
        background: { default: "#f5f6f1", paper: "#ffffff" },
        text: { primary: "#14211a", secondary: "#5b6660" },
        divider: "rgba(20, 50, 30, 0.12)",
      },
    },
    dark: {
      palette: {
        primary: { main: "#5ad17f" },
        secondary: { main: "#d39360" },
        background: { default: "#07100b", paper: "#0c1811" },
        text: { primary: "#eef3ef", secondary: "#9fb0a5" },
        divider: "rgba(200, 255, 220, 0.1)",
      },
    },
  },
  ...shared,
});

export default theme;

// The beta's colors (picked from the color options, Dec 2026). Light is "Daylight": blue marks what you
// can press, green is kept for the brand (header line, bottom bar). Dark is "Night game": navy, close to Sleeper.
// Each position also gets its own color: see POS_COLORS in src/components/beta/ui.tsx.
export const betaTheme = extendTheme({
  ...base,
  colorSchemes: {
    light: {
      palette: {
        primary: { main: "#1d5fd6" },
        secondary: { main: "#1b6e3a" },
        success: { main: "#1b7a3e" },
        error: { main: "#c62828" },
        warning: { main: "#b25e00" },
        background: { default: "#f4f6f8", paper: "#ffffff" },
        text: { primary: "#111a22", secondary: "#566370" },
        divider: "#e1e6ec",
      },
    },
    dark: {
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
  },
  ...shared,
});
