import { createColorScheme, extendTheme } from "@mui/material/styles";
import { COLORWAYS, type Colorway } from "@/theme";
import type { TeamPick } from "./teamStore";

// A light and a dark colorway for every NFL team. Only downloaded when a manager opens "NFL teams" in
// Edit profile's Colors, so it adds nothing to a page's download (src/components/TeamColorways.tsx).
// Each team's colors make a whole palette here, with what you press dark enough to read on a light page
// and light enough on a dark one. The page keeps the picked one's colors in the browser (teamStore.ts).

export interface Team {
  /** "kc": with "-light" or "-dark", its colorways' ids. */
  id: string;
  name: string;
  blurb: string;
  /** What you press, then the brand color (header line, bottom bar), on a light page. */
  light: [string, string];
  /** The same on a dark page. */
  dark: [string, string];
  /** The color the dark page's background is tinted with. */
  tint: string;
}

export const TEAMS: Team[] = [
  { id: "ari", name: "Cardinals", blurb: "Cardinal red and gold", light: ["#97233F", "#000000"], dark: ["#97233F", "#FFB612"], tint: "#97233F" },
  { id: "atl", name: "Falcons", blurb: "Red and black", light: ["#A71930", "#000000"], dark: ["#A71930", "#A5ACAF"], tint: "#A71930" },
  { id: "bal", name: "Ravens", blurb: "Purple and gold", light: ["#241773", "#9E7C0C"], dark: ["#241773", "#9E7C0C"], tint: "#241773" },
  { id: "buf", name: "Bills", blurb: "Royal blue and red", light: ["#00338D", "#C60C30"], dark: ["#00338D", "#C60C30"], tint: "#00338D" },
  { id: "car", name: "Panthers", blurb: "Panther blue and black", light: ["#0085CA", "#101820"], dark: ["#0085CA", "#BFC0BF"], tint: "#0085CA" },
  { id: "chi", name: "Bears", blurb: "Navy and orange", light: ["#0B162A", "#C83803"], dark: ["#C83803", "#0B162A"], tint: "#0B162A" },
  { id: "cin", name: "Bengals", blurb: "Orange and black", light: ["#FB4F14", "#000000"], dark: ["#FB4F14", "#FFFFFF"], tint: "#FB4F14" },
  { id: "cle", name: "Browns", blurb: "Brown and orange", light: ["#311D00", "#FF3C00"], dark: ["#FF3C00", "#311D00"], tint: "#311D00" },
  { id: "dal", name: "Cowboys", blurb: "Blue and silver", light: ["#003594", "#869397"], dark: ["#003594", "#B0B7BC"], tint: "#041E42" },
  { id: "den", name: "Broncos", blurb: "Orange and navy", light: ["#FB4F14", "#002244"], dark: ["#FB4F14", "#002244"], tint: "#002244" },
  { id: "det", name: "Lions", blurb: "Honolulu blue and silver", light: ["#0076B6", "#B0B7BC"], dark: ["#0076B6", "#B0B7BC"], tint: "#0076B6" },
  { id: "gb", name: "Packers", blurb: "Green and gold", light: ["#203731", "#FFB612"], dark: ["#FFB612", "#203731"], tint: "#203731" },
  { id: "hou", name: "Texans", blurb: "Deep steel blue and red", light: ["#03202F", "#A71930"], dark: ["#A71930", "#03202F"], tint: "#03202F" },
  { id: "ind", name: "Colts", blurb: "Blue and white", light: ["#002C5F", "#A2AAAD"], dark: ["#002C5F", "#A2AAAD"], tint: "#002C5F" },
  { id: "jax", name: "Jaguars", blurb: "Teal and gold", light: ["#006778", "#D7A22A"], dark: ["#D7A22A", "#006778"], tint: "#006778" },
  { id: "kc", name: "Chiefs", blurb: "Red and gold", light: ["#E31837", "#FFB81C"], dark: ["#FFB81C", "#E31837"], tint: "#E31837" },
  { id: "lv", name: "Raiders", blurb: "Silver and black", light: ["#000000", "#A5ACAF"], dark: ["#A5ACAF", "#FFFFFF"], tint: "#000000" },
  { id: "lac", name: "Chargers", blurb: "Powder blue and gold", light: ["#0080C6", "#FFC20E"], dark: ["#0080C6", "#FFC20E"], tint: "#002A5E" },
  { id: "lar", name: "Rams", blurb: "Royal blue and gold", light: ["#003594", "#FFA300"], dark: ["#FFD100", "#003594"], tint: "#003594" },
  { id: "mia", name: "Dolphins", blurb: "Aqua and orange", light: ["#008E97", "#FC4C02"], dark: ["#008E97", "#FC4C02"], tint: "#005778" },
  { id: "min", name: "Vikings", blurb: "Purple and gold", light: ["#4F2683", "#FFC62F"], dark: ["#FFC62F", "#4F2683"], tint: "#4F2683" },
  { id: "ne", name: "Patriots", blurb: "Navy, red and silver", light: ["#002244", "#C60C30"], dark: ["#C60C30", "#B0B7BC"], tint: "#002244" },
  { id: "no", name: "Saints", blurb: "Old gold and black", light: ["#101820", "#D3BC8D"], dark: ["#D3BC8D", "#101820"], tint: "#101820" },
  { id: "nyg", name: "Giants", blurb: "Blue and red", light: ["#0B2265", "#A71930"], dark: ["#0B2265", "#A71930"], tint: "#0B2265" },
  { id: "nyj", name: "Jets", blurb: "Green and white", light: ["#125740", "#000000"], dark: ["#125740", "#FFFFFF"], tint: "#125740" },
  { id: "phi", name: "Eagles", blurb: "Midnight green and silver", light: ["#004C54", "#A5ACAF"], dark: ["#004C54", "#A5ACAF"], tint: "#004C54" },
  { id: "pit", name: "Steelers", blurb: "Black and gold", light: ["#101820", "#FFB612"], dark: ["#FFB612", "#A5ACAF"], tint: "#101820" },
  { id: "sf", name: "49ers", blurb: "Red and gold", light: ["#AA0000", "#B3995D"], dark: ["#B3995D", "#AA0000"], tint: "#AA0000" },
  { id: "sea", name: "Seahawks", blurb: "Navy and action green", light: ["#002244", "#69BE28"], dark: ["#69BE28", "#A5ACAF"], tint: "#002244" },
  { id: "tb", name: "Buccaneers", blurb: "Red and pewter", light: ["#D50A0A", "#34302B"], dark: ["#D50A0A", "#FF7900"], tint: "#34302B" },
  { id: "ten", name: "Titans", blurb: "Navy and titans blue", light: ["#0C2340", "#4B92DB"], dark: ["#4B92DB", "#C8102E"], tint: "#0C2340" },
  { id: "was", name: "Commanders", blurb: "Burgundy and gold", light: ["#5A1414", "#FFB612"], dark: ["#FFB612", "#5A1414"], tint: "#5A1414" },
];

// --- Colors ------------------------------------------------------------------------------------------

const rgb = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
const hex = (c: number[]) => `#${c.map((v) => Math.round(Math.min(255, Math.max(0, v))).toString(16).padStart(2, "0")).join("")}`;
/** `t` of `a` and the rest `b`. */
export const mix = (a: string, b: string, t: number) => {
  const [x, y] = [rgb(a), rgb(b)];
  return hex(x.map((v, i) => v * t + y[i] * (1 - t)));
};
const luminance = (c: string) => {
  const [r, g, b] = rgb(c).map((v) => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
/** The WCAG contrast between two colors: 4.5 is enough for small text, 3 for big text and shapes. */
export const contrast = (a: string, b: string) => {
  const [x, y] = [luminance(a), luminance(b)].sort((m, n) => n - m);
  return (x + 0.05) / (y + 0.05);
};
/** `c`, moved toward `to` (white or black) a little at a time until it has `min` contrast on `bg`. */
function readable(c: string, bg: string, min: number, to: string) {
  for (let t = 0; t <= 1; t += 0.02) {
    const out = mix(to, c, t);
    if (contrast(out, bg) >= min) return out;
  }
  return to;
}

const NIGHT = COLORWAYS.find((c) => c.id === "dark")!.palette;
const DAY = COLORWAYS.find((c) => c.id === "light")!.palette;

export interface TeamColorway {
  id: string;
  team: Team;
  mode: "light" | "dark";
  /** A whole palette, like the league's colorways (src/theme.ts). */
  palette: Colorway["palette"];
  bar: string;
}

export function teamColorway(team: Team, mode: "light" | "dark"): TeamColorway {
  const id = `${team.id}-${mode}`;
  if (mode === "light") {
    const page = mix(team.light[0], "#f4f6f8", 0.06);
    const primary = readable(team.light[0], page, 4.5, "#000000");
    return {
      id,
      team,
      mode,
      bar: primary,
      palette: {
        ...DAY,
        primary: { main: primary, contrastText: "#ffffff" },
        secondary: { main: readable(team.light[1], page, 3, "#000000") },
        background: { default: page, paper: "#ffffff" },
        divider: mix(team.light[0], "#e1e6ec", 0.08),
      },
    };
  }
  const page = mix(team.tint, "#0b0d10", 0.16);
  const paper = mix("#ffffff", page, 0.05);
  const primary = readable(team.dark[0], paper, 4.5, "#ffffff");
  const secondary = readable(team.dark[1], paper, 3, "#ffffff");
  const onColor = (c: string) => (contrast(c, "#0b0d10") >= contrast(c, "#ffffff") ? "#0b0d10" : "#ffffff");
  return {
    id,
    team,
    mode,
    bar: page,
    palette: {
      ...NIGHT,
      primary: { main: primary, contrastText: onColor(primary) },
      secondary: { main: secondary, contrastText: onColor(secondary) },
      background: { default: page, paper },
      divider: mix("#ffffff", paper, 0.1),
    },
  };
}

/**
 * The colorway as the page's colors: every one of MUI's color variables, for the html element while
 * it's picked. Made by MUI from the palette, the same way as the league's colorways.
 */
export function teamCss(c: TeamColorway): string {
  const theme = extendTheme({
    colorSchemeSelector: "data-mui-color-scheme",
    colorSchemes: { light: true, dark: true, team: createColorScheme({ palette: { mode: c.mode, ...c.palette } }) },
  } as unknown as Parameters<typeof extendTheme>[0]);
  const sheets = (theme as unknown as { generateStyleSheets: () => Record<string, Record<string, string>>[] })
    .generateStyleSheets();
  const vars = sheets.map((s) => s['[data-mui-color-scheme="team"]']).find(Boolean) ?? {};
  const body = Object.entries(vars)
    .map(([k, v]) => `${k === "colorScheme" ? "color-scheme" : k}:${v}`)
    .join(";");
  return `html[data-ff-team="${c.id}"]{${body}}`;
}

/** What the page keeps to put the colorway back on the next visit, without this file. */
export const teamPick = (c: TeamColorway): TeamPick => ({
  id: c.id,
  name: `${c.team.name} ${c.mode === "light" ? "light" : "dark"}`,
  mode: c.mode,
  bar: c.bar,
  css: teamCss(c),
});
