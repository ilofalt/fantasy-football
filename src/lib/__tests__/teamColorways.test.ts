import { TEAMS, contrast, teamColorway, teamCss, teamPick } from "@/lib/colorways/teams";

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
    },
  );

  it("makes the page's color variables for the picked one", () => {
    const c = teamColorway(TEAMS.find((t) => t.id === "kc")!, "dark");
    const css = teamCss(c);
    expect(css.startsWith('html[data-ff-team="kc-dark"]{')).toBe(true);
    expect(css).toContain(`--mui-palette-primary-main:${c.palette.primary.main}`);
    expect(css).toContain(`--mui-palette-background-default:${c.palette.background.default}`);
    expect(css).toContain("color-scheme:dark");
    expect(teamPick(c)).toMatchObject({ id: "kc-dark", name: "Chiefs dark", mode: "dark", bar: c.bar });
  });
});
