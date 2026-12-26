"use client";

import { useEffect, useState } from "react";
import Box from "@mui/material/Box";
import CircularProgress from "@mui/material/CircularProgress";
import Link from "@mui/material/Link";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import PlayCircleIcon from "@mui/icons-material/PlayCircle";
import { loadHighlights } from "@/lib/beta/client";
import { type Highlight, highlightThumb, highlightUrl } from "@/lib/beta/highlights";
import type { BetaPlayer } from "@/lib/beta/types";

/** A new clip can come in while the tab is open. */
const RELOAD_MS = 60_000;

const when = (at: string) =>
  new Date(at).toLocaleString([], {
    weekday: "short",
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });

/**
 * The NFL's clips of a player, newest first. The NFL doesn't let its videos play on other sites, so each
 * one is a picture that opens it on YouTube.
 */
export default function PlayerHighlights({ p }: { p: BetaPlayer }) {
  // undefined while loading, null if they couldn't be loaded.
  const [clips, setClips] = useState<Highlight[] | null | undefined>(undefined);

  useEffect(() => {
    let gone = false;
    const load = () =>
      loadHighlights(p.id).then((next) => {
        // A failed reload leaves the clips already there.
        if (!gone) setClips((was) => next ?? was ?? null);
      });
    load();
    const timer = setInterval(load, RELOAD_MS);
    return () => {
      gone = true;
      clearInterval(timer);
    };
  }, [p.id]);

  if (clips === undefined) return <CircularProgress size={24} />;
  if (clips === null) return <Typography color="textSecondary">Highlights aren&apos;t available right now.</Typography>;
  if (!clips.length)
    return (
      <Typography color="textSecondary">
        No highlights yet. When the NFL posts a clip of {p.pos === "DEF" ? `the ${p.name}` : "him"}, it shows up here.
      </Typography>
    );
  return (
    <Stack spacing={1.5}>
      {clips.map((c) => (
        <Link
          key={c.id}
          href={highlightUrl(c.id)}
          target="_blank"
          rel="noopener noreferrer"
          underline="none"
          color="inherit"
          sx={{
            display: "flex",
            gap: 1.5,
            alignItems: "center",
            borderRadius: 1,
            "&:hover": { bgcolor: "action.hover" },
          }}
        >
          <Box sx={{ position: "relative", width: 144, flexShrink: 0, aspectRatio: "16 / 9" }}>
            <Box
              component="img"
              src={highlightThumb(c.id)}
              alt=""
              loading="lazy"
              sx={{ width: "100%", height: "100%", objectFit: "cover", borderRadius: 1, bgcolor: "action.hover" }}
            />
            <PlayCircleIcon
              sx={{
                position: "absolute",
                inset: 0,
                m: "auto",
                fontSize: 36,
                color: "common.white",
                filter: "drop-shadow(0 1px 3px rgba(0, 0, 0, 0.7))",
              }}
            />
          </Box>
          <Box sx={{ minWidth: 0 }}>
            <Typography variant="body2" sx={{ fontWeight: 700 }}>
              {c.title}
            </Typography>
            <Typography variant="caption" color="textSecondary">
              {when(c.at)}
            </Typography>
          </Box>
        </Link>
      ))}
      <Typography variant="caption" color="textSecondary">
        Clips from the NFL. They open on YouTube.
      </Typography>
    </Stack>
  );
}
