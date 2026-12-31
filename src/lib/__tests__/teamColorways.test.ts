import { TEAMS, contrast, teamColorway, teamCss, teamPick } from "@/lib/colorways/teams";
import { teamLogo } from "@/lib/colorways/teamStore";

describe("NFL team colorways", () => {
  it("has all 32 teams, each with a light and a dark one", () => {
    expect(TEAMS).toHaveLength(32);
    expect(new Set(TEAMS.map((t) => t.id)).size).toBe(32);
  });

  it.each(TEAMS.flatMap((t) => (["light", "dark"] as const).map((m) => [`${t.name} ${m}`, t, m] as const)))(
    "%s: what you press reads on the page and the card, and the text on it reads",
    (_, team, mode) => {
      const { palette } = teamColorway(team, mode);
      const { primary, secondary, background } = palette;
      for (const bg of [background.default, background.paper]) {
        expect(contrast(primary.main, bg)).toBeGreaterThanOrEqual(4.5);
        expect(contrast(secondary.main, bg)).toBeGreaterThanOrEqual(3);
      }
      expect(contrast(primary.main, (primary as { contrastText: string }).contrastText)).toBeGreaterThanOrEqual(4.5);
      expect(contrast(palette.text!.primary!, background.paper)).toBeGreaterThanOrEqual(7);
      for (const bg of [background.default, background.paper]) {
        expect(contrast(palette.text!.secondary!, bg)).toBeGreaterThanOrEqual(4.5);
      }
    },
  );

  it.each(TEAMS.flatMap((t) => (["light", "dark"] as const).map((m) => [`${t.name} ${m}`, t, m] as const)))(
    "%s: the header's text and open tab read on the team color",
    (_, team, mode) => {
      const { header } = teamColorway(team, mode);
      // White on the Chargers' powder blue is 4.3: the header's name is big and bold.
      expect(contrast(header.text, header.bg)).toBeGreaterThanOrEqual(4);
      // Or the header's own text, where the stripe's color can't be made to read on it.
      if (header.tab !== header.text) expect(contrast(header.tab, header.bg)).toBeGreaterThanOrEqual(4.5);
    },
  );

  it.each(["light", "dark"] as const)("no two teams look the same in %s", (mode) => {
    const looks = TEAMS.map((t) => {
      const c = teamColorway(t, mode);
      return [c.header.bg, c.header.stripe, c.palette.primary.main].join();
    });
    expect(new Set(looks).size).toBe(TEAMS.length);
  });

  it("makes the page's color variables for the picked one", () => {
    const c = teamColorway(TEAMS.find((t) => t.id === "kc")!, "dark");
    const css = teamCss(c);
    expect(css.startsWith('html[data-ff-team="kc-dark"]{')).toBe(true);
    expect(css).toContain(`--mui-palette-primary-main:${c.palette.primary.main}`);
    expect(css).toContain(`--mui-palette-background-default:${c.palette.background.default}`);
    expect(css).toContain("color-scheme:dark");
    expect(css).toContain(`html[data-ff-team="kc-dark"] [data-sticky-header]{--mui-palette-background-paper:${c.header.bg}`);
    expect(teamPick(c)).toMatchObject({ id: "kc-dark", name: "Chiefs dark", mode: "dark", bar: c.bar });
  });

  it("has each team's logo, small, in ESPN's version for dark backgrounds", () => {
    expect(teamLogo("kc-dark")).toBe("https://a.espncdn.com/combiner/i?img=/i/teamlogos/nfl/500-dark/kc.png&w=80&h=80");
    // ESPN calls the Commanders wsh.
    expect(teamLogo("was")).toContain("/500-dark/wsh.png");
  });
});
