import { createColorScheme, extendTheme } from "@mui/material/styles";
import { COLORWAYS, type Colorway } from "@/theme";
import type { TeamPick } from "./teamStore";

// A light and a dark colorway for every NFL team. Only downloaded when a manager opens "NFL teams" in
// Edit profile's Colors, so it adds nothing to a page's download (src/components/TeamColorways.tsx).
// Each team fills the header with its main color, with a thick stripe of its second color under it, and
// tints the page and cards with its color. What you press is made dark enough to read on a light page and
// light enough on a dark one by changing only how light it is, so a red stays red instead of turning pink.
// The page keeps the picked one's colors in the browser (teamStore.ts).

export interface Team {
  /** "kc": with "-light" or "-dark", its colorways' ids. */
  id: string;
  name: string;
  blurb: string;
  /** The header. */
  main: string;
  /** The stripe under the header, and the brand color. */
  accent: string;
  /** What you press, on a light page and on a dark one. The bright color for navy and black teams. */
  press: [string, string];
  /** What the page and cards are tinted with, when it isn't the main color. */
  tint?: string;
}

export const TEAMS: Team[] = [
  { id: "ari", name: "Cardinals", blurb: "Cardinal red and gold", main: "#97233F", accent: "#FFB612", press: ["#97233F", "#97233F"] },
  { id: "atl", name: "Falcons", blurb: "Red and black", main: "#A71930", accent: "#000000", press: ["#A71930", "#A71930"] },
  { id: "bal", name: "Ravens", blurb: "Purple and gold", main: "#241773", accent: "#9E7C0C", press: ["#241773", "#241773"] },
  { id: "buf", name: "Bills", blurb: "Royal blue and red", main: "#00338D", accent: "#C60C30", press: ["#00338D", "#C60C30"] },
  { id: "car", name: "Panthers", blurb: "Black and Panther blue", main: "#101820", accent: "#0085CA", press: ["#0085CA", "#0085CA"], tint: "#0085CA" },
  { id: "chi", name: "Bears", blurb: "Navy and orange", main: "#0B162A", accent: "#C83803", press: ["#C83803", "#C83803"] },
  { id: "cin", name: "Bengals", blurb: "Orange and black", main: "#FB4F14", accent: "#000000", press: ["#FB4F14", "#FB4F14"] },
  { id: "cle", name: "Browns", blurb: "Brown and orange", main: "#311D00", accent: "#FF3C00", press: ["#FF3C00", "#FF3C00"] },
  { id: "dal", name: "Cowboys", blurb: "Silver and blue", main: "#869397", accent: "#003594", press: ["#003594", "#003594"], tint: "#041E42" },
  { id: "den", name: "Broncos", blurb: "Orange and navy", main: "#FB4F14", accent: "#002244", press: ["#002244", "#FB4F14"] },
  { id: "det", name: "Lions", blurb: "Honolulu blue and silver", main: "#0076B6", accent: "#B0B7BC", press: ["#0076B6", "#0076B6"] },
  { id: "gb", name: "Packers", blurb: "Green and gold", main: "#203731", accent: "#FFB612", press: ["#203731", "#FFB612"] },
  { id: "hou", name: "Texans", blurb: "Battle red and deep steel blue", main: "#A71930", accent: "#03202F", press: ["#03202F", "#A71930"] },
  { id: "ind", name: "Colts", blurb: "Blue and white", main: "#002C5F", accent: "#FFFFFF", press: ["#002C5F", "#002C5F"] },
  { id: "jax", name: "Jaguars", blurb: "Teal and gold", main: "#006778", accent: "#D7A22A", press: ["#006778", "#D7A22A"] },
  { id: "kc", name: "Chiefs", blurb: "Red and gold", main: "#E31837", accent: "#FFB81C", press: ["#E31837", "#FFB81C"] },
  { id: "lv", name: "Raiders", blurb: "Silver and black", main: "#000000", accent: "#A5ACAF", press: ["#000000", "#A5ACAF"] },
  { id: "lac", name: "Chargers", blurb: "Powder blue and gold", main: "#0080C6", accent: "#FFC20E", press: ["#0080C6", "#FFC20E"] },
  { id: "lar", name: "Rams", blurb: "Royal blue and gold", main: "#003594", accent: "#FFA300", press: ["#003594", "#FFD100"] },
  { id: "mia", name: "Dolphins", blurb: "Aqua and orange", main: "#008E97", accent: "#FC4C02", press: ["#008E97", "#008E97"] },
  { id: "min", name: "Vikings", blurb: "Purple and gold", main: "#4F2683", accent: "#FFC62F", press: ["#4F2683", "#FFC62F"] },
  { id: "ne", name: "Patriots", blurb: "Navy, red and silver", main: "#002244", accent: "#C60C30", press: ["#C60C30", "#C60C30"] },
  { id: "no", name: "Saints", blurb: "Black and old gold", main: "#101820", accent: "#D3BC8D", press: ["#D3BC8D", "#D3BC8D"] },
  { id: "nyg", name: "Giants", blurb: "Blue and red", main: "#0B2265", accent: "#A71930", press: ["#0B2265", "#0B2265"] },
  { id: "nyj", name: "Jets", blurb: "Green and white", main: "#125740", accent: "#FFFFFF", press: ["#125740", "#125740"] },
  { id: "phi", name: "Eagles", blurb: "Midnight green and silver", main: "#004C54", accent: "#A5ACAF", press: ["#004C54", "#004C54"] },
  { id: "pit", name: "Steelers", blurb: "Black and gold", main: "#101820", accent: "#FFB612", press: ["#101820", "#FFB612"] },
  { id: "sf", name: "49ers", blurb: "Red and gold", main: "#AA0000", accent: "#B3995D", press: ["#AA0000", "#B3995D"] },
  { id: "sea", name: "Seahawks", blurb: "Navy and action green", main: "#002244", accent: "#69BE28", press: ["#69BE28", "#69BE28"] },
  { id: "tb", name: "Buccaneers", blurb: "Pewter and red", main: "#34302B", accent: "#D50A0A", press: ["#D50A0A", "#D50A0A"], tint: "#D50A0A" },
  { id: "ten", name: "Titans", blurb: "Navy and Titans blue", main: "#0C2340", accent: "#4B92DB", press: ["#4B92DB", "#4B92DB"] },
  { id: "was", name: "Commanders", blurb: "Burgundy and gold", main: "#5A1414", accent: "#FFB612", press: ["#5A1414", "#FFB612"] },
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
// OKLCH: lightness, how colorful, and hue, so a color can get lighter or darker and keep its shade.
const lin = (v: number) => {
  const s = v / 255;
  return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
};
const unlin = (v: number) => 255 * (v <= 0.0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - 0.055);
function toOklch(c: string): [number, number, number] {
  const [r, g, b] = rgb(c).map(lin);
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  const L = 0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s;
  const A = 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s;
  const B = 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s;
  return [L, Math.hypot(A, B), Math.atan2(B, A)];
}
function oklchRgb(L: number, C: number, H: number) {
  const [A, B] = [C * Math.cos(H), C * Math.sin(H)];
  const l = (L + 0.3963377774 * A + 0.2158037573 * B) ** 3;
  const m = (L - 0.1055613458 * A - 0.0638541728 * B) ** 3;
  const s = (L - 0.0894841775 * A - 1.291485548 * B) ** 3;
  return [
    4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
  ];
}
/** The color, made less colorful only as far as a screen needs to show it. */
function fromOklch(L: number, C: number, H: number) {
  const fits = (c: number) => oklchRgb(L, c, H).every((v) => v >= -1e-4 && v <= 1 + 1e-4);
  let [lo, hi] = [0, C];
  if (fits(C)) lo = C;
  else for (let i = 0; i < 20; i++) [lo, hi] = fits((lo + hi) / 2) ? [(lo + hi) / 2, hi] : [lo, (lo + hi) / 2];
  return hex(oklchRgb(L, lo, H).map(unlin));
}
/**
 * `c`, made lighter (`dir` 1) or darker (-1) a little at a time until it has `min` contrast on `bg`,
 * keeping its shade. Made lighter, it also gets more colorful, so it doesn't fade.
 */
function tone(c: string, bg: string, min: number, dir: 1 | -1) {
  const [L0, C0, H] = toOklch(c);
  for (let L = L0; L >= 0 && L <= 1; L += dir * 0.01) {
    const out = fromOklch(L, dir > 0 && C0 > 0.03 ? C0 * (1 + 1.2 * (L - L0)) : C0, H);
    if (contrast(out, bg) >= min) return out;
  }
  return dir > 0 ? "#ffffff" : "#000000";
}
/** Dark or white text on a color, whichever reads better. */
const onColor = (c: string) => (contrast(c, "#0b0d10") >= contrast(c, "#ffffff") ? "#0b0d10" : "#ffffff");
/** White text on a team's header unless it's too light for it, like the Bengals' orange. */
const onHeader = (c: string) => (contrast(c, "#ffffff") >= 4 ? "#ffffff" : "#0b0d10");
const channel = (c: string) => rgb(c).join(" ");
/** The open tab: the stripe's color if it can be made to read on the header, or else the header's text. */
function tabColor(accent: string, bg: string, text: string) {
  const tab = tone(accent, bg, 4.5, text === "#ffffff" ? 1 : -1);
  return contrast(tab, bg) >= 4.5 ? tab : text;
}

const NIGHT = COLORWAYS.find((c) => c.id === "dark")!.palette;
const DAY = COLORWAYS.find((c) => c.id === "light")!.palette;

export interface TeamColorway {
  id: string;
  team: Team;
  mode: "light" | "dark";
  /** A whole palette, like the league's colorways (src/theme.ts). */
  palette: Colorway["palette"];
  /** The header: its color, the text on it, the open tab's color, and the stripe under it. */
  header: { bg: string; text: string; tab: string; stripe: string };
  bar: string;
}

export function teamColorway(team: Team, mode: "light" | "dark"): TeamColorway {
  const id = `${team.id}-${mode}`;
  const tint = team.tint ?? team.main;
  if (mode === "light") {
    const page = mix(tint, "#f4f6f8", 0.13);
    const paper = mix(tint, "#ffffff", 0.03);
    // Against the page, the darker of the two, so it reads on the cards too.
    const primary = tone(team.press[0], page, 4.5, -1);
    const text = onHeader(team.main);
    return {
      id,
      team,
      mode,
      header: { bg: team.main, text, tab: tabColor(team.accent, team.main, text), stripe: team.accent },
      bar: team.main,
      palette: {
        ...DAY,
        primary: { main: primary, contrastText: onColor(primary) },
        secondary: { main: tone(team.accent, page, 3, -1) },
        background: { default: page, paper },
        text: { primary: "#111a22", secondary: "#4f5a66" },
        divider: mix(tint, "#e1e6ec", 0.18),
      },
    };
  }
  const page = mix(tint, "#0b0d10", 0.3);
  const paper = mix(tint, "#16191d", 0.34);
  // Against the card, the lighter of the two, so it reads on the page too.
  const primary = tone(team.press[1], paper, 4.5, 1);
  const secondary = tone(team.accent, paper, 3, 1);
  const head = mix(team.main, "#000000", 0.85);
  const text = onHeader(head);
  return {
    id,
    team,
    mode,
    header: { bg: head, text, tab: tabColor(team.accent, head, text), stripe: team.accent },
    bar: head,
    palette: {
      ...NIGHT,
      primary: { main: primary, contrastText: onColor(primary) },
      secondary: { main: secondary, contrastText: onColor(secondary) },
      background: { default: page, paper },
      text: { primary: "#eef2f6", secondary: tone("#93a1b0", paper, 4.5, 1) },
      divider: mix("#ffffff", paper, 0.12),
    },
  };
}

/**
 * The header in the team's colors. Its parts take their colors from MUI's variables, so the header
 * gets its own: the team color as its background, text that reads on it, and the stripe under it.
 */
function headerCss(c: TeamColorway): string {
  const { bg, text, tab, stripe } = c.header;
  const vars: Record<string, string> = {
    "--mui-palette-background-paper": bg,
    "--mui-palette-background-paperChannel": channel(bg),
    "--mui-palette-AppBar-defaultBg": bg,
    "--mui-palette-text-primary": text,
    "--mui-palette-text-primaryChannel": channel(text),
    "--mui-palette-text-secondary": `rgb(${channel(text)} / 0.78)`,
    "--mui-palette-text-secondaryChannel": channel(text),
    "--mui-palette-action-active": text,
    "--mui-palette-action-activeChannel": channel(text),
    "--mui-palette-primary-main": tab,
    "--mui-palette-primary-mainChannel": channel(tab),
    "--mui-palette-divider": `rgb(${channel(text)} / 0.2)`,
    color: text,
    "border-bottom-color": stripe,
    "border-bottom-width": "5px",
  };
  const body = Object.entries(vars)
    .map(([k, v]) => `${k}:${v}`)
    .join(";");
  return `html[data-ff-team="${c.id}"] [data-sticky-header]{${body}}`;
}

/**
 * The colorway as the page's colors: every one of MUI's color variables, for the html element while
 * it's picked. Made by MUI from the palette, the same way as the league's colorways. Then the header's.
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
  return `html[data-ff-team="${c.id}"]{${body}}${headerCss(c)}`;
}

/** What the page keeps to put the colorway back on the next visit, without this file. */
export const teamPick = (c: TeamColorway): TeamPick => ({
  id: c.id,
  name: `${c.team.name} ${c.mode === "light" ? "light" : "dark"}`,
  mode: c.mode,
  bar: c.bar,
  css: teamCss(c),
});
