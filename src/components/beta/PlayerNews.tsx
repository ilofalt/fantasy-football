"use client";

import Box from "@mui/material/Box";
import Chip from "@mui/material/Chip";
import Link from "@mui/material/Link";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import type { NewsItem } from "@/lib/beta/client";
import type { BetaPlayer } from "@/lib/beta/types";
import { useBeta } from "./BetaContext";
import { ReactButton } from "./Chat";

const SERIOUS = /out|injured reserve|ir\b|suspend|pup|physically/i;
/** Active, healthy and probable players get no tag at all. */
const HEALTHY = /^(active|healthy|probable)$/i;

/** Short label: "Questionable · Hamstring". Null if he's healthy. */
export function injuryLabel(p: BetaPlayer, injuryOf: ReturnType<typeof useBeta>["injuryOf"]): string | null {
  const i = injuryOf(p);
  return i && !HEALTHY.test(i.status.trim()) ? `${i.status}${i.detail ? ` · ${i.detail}` : ""}` : null;
}

export function InjuryTag({ p }: { p: BetaPlayer }) {
  const { injuryOf } = useBeta();
  const i = injuryOf(p);
  if (!i || HEALTHY.test(i.status.trim())) return null;
  return (
    <Chip
      size="small"
      color={SERIOUS.test(i.status) ? "error" : "warning"}
      variant="outlined"
      label={i.status}
      title={[i.detail, i.comment].filter(Boolean).join(" · ") || undefined}
      sx={{ height: 20, fontSize: "0.7rem" }}
    />
  );
}

const when = (s: string) => {
  const t = Date.parse(s);
  return Number.isNaN(t) ? "" : new Date(t).toLocaleDateString([], { month: "short", day: "numeric" });
};

/**
 * A player's stories, each in its own box so it's clear where one ends and the next begins, with a button that
 * shares the story to the league chat with a reaction.
 */
export function NewsList({ p, items }: { p: BetaPlayer; items: NewsItem[] }) {
  const { espnIdOf } = useBeta();
  const espn = espnIdOf(p);
  return (
    <Stack spacing={1.25}>
      {items.map((n, i) => (
        <Box
          component="article"
          key={`${n.published}-${i}`}
          sx={{
            px: 1.5,
            pt: 1.25,
            pb: 0.75,
            border: 1,
            borderColor: "divider",
            borderLeft: 3,
            borderLeftColor: "primary.main",
            borderRadius: 1,
            bgcolor: "action.hover",
          }}
        >
          <Typography variant="caption" color="text.secondary" sx={{ display: "block", fontWeight: 700 }}>
            {when(n.published)}
          </Typography>
          <Typography variant="body2" sx={{ fontWeight: 700 }}>
            {n.headline}
          </Typography>
          {n.body && (
            <Typography variant="body2" sx={{ mt: 0.5, lineHeight: 1.6 }}>
              {n.body}
            </Typography>
          )}
          <Stack direction="row" spacing={1} sx={{ mt: 0.5, alignItems: "center", justifyContent: "space-between" }}>
            {espn ? (
              <Box sx={{ ml: -1 }}>
                <ReactButton label="React in chat" target={{ kind: "news", espn, name: p.name, story: n }} />
              </Box>
            ) : (
              <span />
            )}
            {n.link && (
              <Link href={n.link} target="_blank" rel="noopener noreferrer" variant="body2">
                Read more
              </Link>
            )}
          </Stack>
        </Box>
      ))}
    </Stack>
  );
}
