"use client";

import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from "react";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Chip from "@mui/material/Chip";
import DialogActions from "@mui/material/DialogActions";
import DialogContent from "@mui/material/DialogContent";
import DialogTitle from "@mui/material/DialogTitle";
import IconButton from "@mui/material/IconButton";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import CloseIcon from "@mui/icons-material/Close";
import { leagueReleases, secondReleases, type Release, type ReleaseNote } from "@/content/releaseNotes";
import { unseenReleases, versionNumber } from "@/lib/releases";
import { parseHash } from "@/lib/permalink";
import { usePrefs } from "@/components/PrefsProvider";
import ResponsiveDialog from "@/components/ResponsiveDialog";
import { useRecap } from "@/components/WeeklyRecap";
import { useBeta } from "./BetaContext";
import { Section } from "./ui";

// What's new in the app (src/content/releaseNotes.ts): a page on the League tab, and a pop-up that greets a
// logged-in manager with every release since the last one he closed. Which one that was follows him between
// devices, and between the league site and the beta, which share a list. Second Season has its own.

const NONE: readonly Release[] = [];

const ReleaseContext = createContext<{ unseen: readonly Release[]; waiting: boolean; close: () => void }>({
  unseen: NONE,
  waiting: false,
  close: () => {},
});

/** Whether something that opens by itself should wait: the pop-up is up or on its way. */
export const useReleaseWaiting = () => useContext(ReleaseContext).waiting;

/** Here from a link to one thing (a touchdown alert, a matchup, a recap): that comes first, the notes next visit. */
const cameForSomething = () =>
  typeof window !== "undefined" &&
  (!!parseHash(window.location.hash).anchor || new URLSearchParams(window.location.search).has("recap"));

export default function ReleaseNotesProvider({ children }: { children: ReactNode }) {
  const { me, second } = useBeta();
  const { prefs, loaded, save } = usePrefs();
  const [skip] = useState(cameForSomething);
  const [closed, setClosed] = useState(false);
  const releases = second ? secondReleases : leagueReleases;
  const site = second ? "ss" : "league";
  const seen = prefs.releaseSeen?.[site];
  const greet = !!me && !skip && !closed;
  const unseen = useMemo(
    () => (greet && loaded ? unseenReleases(releases, seen) : NONE),
    [greet, loaded, releases, seen],
  );
  const close = useCallback(() => {
    setClosed(true);
    save({ releaseSeen: { [site]: versionNumber(releases[0].version) } });
  }, [save, site, releases]);
  const value = useMemo(
    () => ({ unseen, waiting: greet && (!loaded || unseen.length > 0), close }),
    [unseen, greet, loaded, close],
  );
  return <ReleaseContext.Provider value={value}>{children}</ReleaseContext.Provider>;
}

/** The pop-up. It waits for the weekly recap to be closed; `children` (the next thing that asks) wait for it. */
export function ReleaseNotesPopUp({ children }: { children?: ReactNode }) {
  const { unseen, waiting, close } = useContext(ReleaseContext);
  const { second } = useBeta();
  const { isOpen: recapOpen } = useRecap();
  // Kept while it slides away, so it doesn't empty out on the way.
  const [last, setLast] = useState(unseen);
  if (unseen.length && unseen !== last) setLast(unseen);
  return (
    <>
      <ResponsiveDialog
        open={unseen.length > 0 && !recapOpen}
        onClose={close}
        fullWidth
        maxWidth="sm"
        aria-labelledby="release-notes-title"
      >
        <DialogTitle id="release-notes-title" sx={{ pr: 7, pb: 1 }}>
          {second ? "What's new in Second Season" : "What's new"}
        </DialogTitle>
        <IconButton aria-label="Close" onClick={close} sx={{ position: "absolute", top: 10, right: 10 }}>
          <CloseIcon />
        </IconButton>
        <DialogContent>
          <Stack spacing={2.5}>
            {last.map((r) => (
              <Box key={r.version}>
                <Typography variant="body2" color="textSecondary" sx={{ mb: 1 }}>
                  <strong>{versionName(r, second)}</strong> · {day(r.date)}
                </Typography>
                <Notes release={r} />
              </Box>
            ))}
          </Stack>
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2 }}>
          <Button color="inherit" href="#releases" onClick={close}>
            All release notes
          </Button>
          <Button variant="contained" onClick={close}>
            Got it
          </Button>
        </DialogActions>
      </ResponsiveDialog>
      {!waiting && children}
    </>
  );
}

/** The League tab's Release Notes page: every release, newest first. */
export function ReleaseNotesPage() {
  const { second } = useBeta();
  return (
    <Stack spacing={2}>
      {(second ? secondReleases : leagueReleases).map((r) => (
        <Section key={r.version} title={versionName(r, second)} meta={day(r.date)}>
          <Box sx={{ px: { xs: 1.5, sm: 2 }, py: 1.5 }}>
            <Notes release={r} />
          </Box>
        </Section>
      ))}
    </Stack>
  );
}

const versionName = (r: Release, second?: boolean) => `${second ? "SS " : ""}v${r.version}`;

/** "December 28, 2026". The date is a calendar day, the same wherever it's read. */
const day = (date: string) =>
  new Date(`${date}T00:00:00Z`).toLocaleDateString("en-US", {
    timeZone: "UTC",
    month: "long",
    day: "numeric",
    year: "numeric",
  });

/** A release's new features, then its minor changes, then its bug fixes. */
function Notes({ release }: { release: Release }) {
  return (
    <Stack spacing={2}>
      <Group title="New features" edge="success.main" notes={release.features} />
      <Group title="Minor changes" edge="info.main" notes={release.changes} />
      <Group title="Bug fixes" edge="warning.main" notes={release.fixes} />
    </Stack>
  );
}

function Group({ title, edge, notes }: { title: string; edge: string; notes: readonly ReleaseNote[] }) {
  if (!notes.length) return null;
  return (
    <Box sx={{ borderLeft: 3, borderColor: edge, pl: 1.5 }}>
      <Typography component="h4" sx={{ fontWeight: 700, fontSize: "0.8rem", color: "text.secondary", mb: 0.75 }}>
        {title}
      </Typography>
      <Stack component="ul" spacing={1.25} sx={{ listStyle: "none", p: 0, m: 0 }}>
        {notes.map((n) => (
          <Box component="li" key={n.title}>
            <Typography sx={{ fontWeight: 700, fontSize: "0.95rem" }}>
              {n.title}
              {n.only && <Chip label={`${n.only} only`} size="small" sx={{ ml: 1, height: 20 }} />}
            </Typography>
            <Typography variant="body2" color="textSecondary">
              {n.text}
            </Typography>
          </Box>
        ))}
      </Stack>
    </Box>
  );
}
