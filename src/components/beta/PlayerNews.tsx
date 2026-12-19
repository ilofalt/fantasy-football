"use client";

import { useState } from "react";
import Button from "@mui/material/Button";
import Chip from "@mui/material/Chip";
import CircularProgress from "@mui/material/CircularProgress";
import DialogActions from "@mui/material/DialogActions";
import DialogContent from "@mui/material/DialogContent";
import DialogTitle from "@mui/material/DialogTitle";
import Link from "@mui/material/Link";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import ResponsiveDialog from "@/components/ResponsiveDialog";
import { loadNews, type NewsItem } from "@/lib/beta/client";
import type { BetaPlayer } from "@/lib/beta/types";
import { useBeta } from "./BetaContext";
import { PlayerName } from "./PlayerCard";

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

function NewsDialog({ p, onClose }: { p: BetaPlayer; onClose: () => void }) {
  const { injuryOf, espnIdOf } = useBeta();
  const [items, setItems] = useState<NewsItem[] | null>(null);
  const [unavailable, setUnavailable] = useState(false);
  const [started, setStarted] = useState(false);
  const injury = injuryOf(p);
  const id = espnIdOf(p);

  if (!started) {
    setStarted(true);
    if (id) loadNews(id).then((r) => (setItems(r.news), setUnavailable(r.unavailable)));
    else setItems([]);
  }

  return (
    <ResponsiveDialog open onClose={onClose} fullWidth maxWidth="sm">
      <DialogTitle>
        <PlayerName p={p} />
        <Typography variant="body2" color="text.secondary">
          {p.pos} · {p.team}
        </Typography>
      </DialogTitle>
      <DialogContent>
        <Stack spacing={2}>
          {injury && (
            <Typography>
              <strong>{injury.status}</strong>
              {injury.detail ? ` (${injury.detail})` : ""}
              {injury.comment ? `. ${injury.comment}` : ""}
            </Typography>
          )}
          {items === null ? (
            <CircularProgress size={24} />
          ) : items.length === 0 ? (
            <Typography color="text.secondary">
              {unavailable ? "News isn't available right now." : "No recent news."}
            </Typography>
          ) : (
            items.map((n, i) => (
              <div key={`${n.published}-${i}`}>
                <Typography sx={{ fontWeight: 700 }}>{n.headline}</Typography>
                <Typography variant="caption" color="text.secondary">
                  {when(n.published)}
                </Typography>
                {n.body && (
                  <Typography variant="body2" sx={{ mt: 0.5, lineHeight: 1.6 }}>
                    {n.body}
                  </Typography>
                )}
                {n.link && (
                  <Link href={n.link} target="_blank" rel="noopener noreferrer" variant="body2">
                    Read more
                  </Link>
                )}
              </div>
            ))
          )}
        </Stack>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>Close</Button>
      </DialogActions>
    </ResponsiveDialog>
  );
}

export function NewsButton({ p }: { p: BetaPlayer }) {
  const { espnIdOf } = useBeta();
  const [open, setOpen] = useState(false);
  // News is looked up by ESPN's id, which comes from the player list (npm run beta:players).
  if (!espnIdOf(p)) return null;
  return (
    <>
      <Button size="small" onClick={() => setOpen(true)} aria-label={`News for ${p.name}`}>
        News
      </Button>
      {open && <NewsDialog p={p} onClose={() => setOpen(false)} />}
    </>
  );
}
