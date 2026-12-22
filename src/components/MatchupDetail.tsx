import Box from "@mui/material/Box";
import Typography from "@mui/material/Typography";
import type { RosterPlayer } from "@/lib/matchups/types";

// Small pieces shared by the matchup window (beta/Matchups.tsx) and other pages.

export function ordinal(n: number): string {
  const teen = n % 100 >= 11 && n % 100 <= 13;
  const suffix = teen ? "th" : (({ 1: "st", 2: "nd", 3: "rd" } as Record<number, string>)[n % 10] ?? "th");
  return `${n}${suffix}`;
}

/** "Amon-Ra St. Brown" -> "A. St. Brown", for narrow screens. Defenses keep their name. */
export function shortName(player: Pick<RosterPlayer, "name" | "position">): string {
  if (player.position === "DEF") return player.name;
  const [first, ...rest] = player.name.split(" ");
  return rest.length ? `${first.charAt(0)}. ${rest.join(" ")}` : player.name;
}

/** "You need 18.4 from Travis Kelce to pass Daniel." and the chance he gets there. */
export function NeedBox({ headline, detail }: { headline: string; detail: string }) {
  return (
    <Box data-testid="need" sx={{ textAlign: "center", px: 1.5, py: 1, borderRadius: 1, bgcolor: "action.hover" }}>
      <Typography variant="body2" sx={{ fontWeight: 700 }}>
        {headline}
      </Typography>
      <Typography variant="body2" color="text.secondary">
        {detail}
      </Typography>
    </Box>
  );
}
