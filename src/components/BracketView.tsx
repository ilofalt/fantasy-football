import Box from "@mui/material/Box";
import Chip from "@mui/material/Chip";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import type { BracketGame, PostseasonBracket, Slot } from "@/content/postseason";
import type { SeededTeam } from "@/lib/playoffs/seed";

function record(t: SeededTeam): string {
  return t.ties ? `${t.wins}-${t.losses}-${t.ties}` : `${t.wins}-${t.losses}`;
}

function SlotLine({
  slot,
  seeded,
  score,
  tag,
}: {
  slot: Slot;
  seeded: SeededTeam[];
  score?: number;
  tag?: { label: string; color: "success" | "error" | "default" };
}) {
  const team = "seed" in slot ? seeded.find((t) => t.seed === slot.seed) : undefined;
  return (
    <Stack direction="row" spacing={1.5} sx={{ alignItems: "center", minHeight: 28 }}>
      <Typography
        component="span"
        color="text.secondary"
        sx={{ width: "1.5rem", fontWeight: 700, fontVariantNumeric: "tabular-nums", flexShrink: 0 }}
      >
        {team?.seed ?? ""}
      </Typography>
      {team ? (
        <Typography component="span" sx={{ fontWeight: 600, flex: 1, minWidth: 0 }}>
          {team.manager}
          <Typography component="span" variant="body2" color="text.secondary" sx={{ ml: 1, fontVariantNumeric: "tabular-nums" }}>
            {record(team)}
          </Typography>
        </Typography>
      ) : (
        <Typography component="span" variant="body2" color="text.secondary" sx={{ flex: 1, fontStyle: "italic" }}>
          {"label" in slot ? slot.label : "TBD"}
        </Typography>
      )}
      {tag && <Chip size="small" variant="outlined" color={tag.color} label={tag.label} />}
      {score !== undefined && (
        <Typography component="span" sx={{ fontWeight: 700, fontVariantNumeric: "tabular-nums" }}>
          {score.toFixed(2)}
        </Typography>
      )}
    </Stack>
  );
}

function slotSeed(slot: Slot): number {
  return "seed" in slot ? slot.seed : Infinity;
}

/** Index of the slot that wins: higher score, or the higher seed on a tie. */
function winnerIndex(game: BracketGame): 0 | 1 | null {
  if (!game.scores) return null;
  const [a, b] = game.scores;
  if (a !== b) return a > b ? 0 : 1;
  return slotSeed(game.slots[0]) <= slotSeed(game.slots[1]) ? 0 : 1;
}

function GameBox({
  game,
  seeded,
  advances,
  final,
}: {
  game: BracketGame;
  seeded: SeededTeam[];
  advances: PostseasonBracket["advances"];
  final: boolean;
}) {
  const w = winnerIndex(game);
  const tagFor = (i: 0 | 1) => {
    if (w === null) return undefined;
    const won = i === w;
    if (advances === "winner") {
      if (!won) return undefined;
      return { label: final ? "Champion" : "Advances", color: "success" as const };
    }
    if (won) return { label: final ? "Survived" : "Safe", color: "success" as const };
    return { label: final ? "Lost the Toilet Bowl" : "Moves on", color: "error" as const };
  };
  return (
    <Box data-testid="bracket-game" sx={{ border: 1, borderColor: "divider", borderRadius: 2, p: 1.5 }}>
      <SlotLine slot={game.slots[0]} seeded={seeded} score={game.scores?.[0]} tag={tagFor(0)} />
      <Typography variant="caption" color="text.secondary" sx={{ display: "block", pl: "2.25rem" }}>
        vs.
      </Typography>
      <SlotLine slot={game.slots[1]} seeded={seeded} score={game.scores?.[1]} tag={tagFor(1)} />
    </Box>
  );
}

/** A postseason bracket, one column per week (stacked on phones). */
export default function BracketView({
  bracket,
  seeded,
  label,
}: {
  bracket: PostseasonBracket;
  seeded: SeededTeam[];
  label: string;
}) {
  const last = bracket.rounds.length - 1;
  return (
    <Box
      component="section"
      aria-label={label}
      sx={{
        display: "grid",
        gap: { xs: 2.5, md: 2 },
        gridTemplateColumns: { xs: "1fr", md: `repeat(${bracket.rounds.length}, 1fr)` },
        alignItems: "start",
      }}
    >
      {bracket.rounds.map((round, r) => (
        <Box key={round.week} data-testid="bracket-round">
          <Typography variant="overline" color="text.secondary" sx={{ fontWeight: 700, display: "block" }}>
            Week {round.week} · {round.name}
          </Typography>
          <Stack spacing={1.5} sx={{ mt: 0.5 }}>
            {round.games.map((g, i) => (
              <GameBox key={i} game={g} seeded={seeded} advances={bracket.advances} final={r === last} />
            ))}
            {round.byes?.map((seed) => (
              <Box
                key={seed}
                data-testid="bye-team"
                sx={{ border: 1, borderColor: "divider", borderStyle: "dashed", borderRadius: 2, p: 1.5 }}
              >
                <SlotLine slot={{ seed }} seeded={seeded} tag={{ label: "Bye", color: "default" }} />
              </Box>
            ))}
          </Stack>
        </Box>
      ))}
    </Box>
  );
}
