"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import ButtonBase from "@mui/material/ButtonBase";
import Chip from "@mui/material/Chip";
import DialogActions from "@mui/material/DialogActions";
import DialogContent from "@mui/material/DialogContent";
import DialogTitle from "@mui/material/DialogTitle";
import IconButton from "@mui/material/IconButton";
import Paper from "@mui/material/Paper";
import Portal from "@mui/material/Portal";
import Stack from "@mui/material/Stack";
import Typography from "@mui/material/Typography";
import Tooltip from "@mui/material/Tooltip";
import AddReactionOutlinedIcon from "@mui/icons-material/AddReactionOutlined";
import CloseIcon from "@mui/icons-material/Close";
import { leagueReleases, secondReleases, type Release, type ReleaseNote } from "@/content/releaseNotes";
import { unseenReleases, versionNumber } from "@/lib/releases";
import { noteKey, type ReleaseReactions } from "@/lib/releaseReactions";
import { loadReleaseReactions, reactToRelease } from "@/lib/beta/client";
import { reactionOf } from "@/lib/beta/chat";
import { parseHash } from "@/lib/permalink";
import { usePrefs } from "@/components/PrefsProvider";
import ResponsiveDialog from "@/components/ResponsiveDialog";
import { useRecap } from "@/components/WeeklyRecap";
import { useBeta } from "./BetaContext";
import { Reactions } from "./Reactions";
import { Section } from "./ui";

// What's new in the app (src/content/releaseNotes.ts): a page on the League tab, and a pop-up that greets a
// logged-in manager with every release since the last one he closed. Which one that was follows him between
// devices, and between the league site and the beta, which share a list. Second Season has its own.

const NONE: readonly Release[] = [];

interface ReleaseValue {
  /** Every release here, and the ones he hasn't read, whether or not they've been put away for now (the bell). */
  all: readonly Release[];
  missed: readonly Release[];
  prefix: string;
  /** What he missed, newest first. */
  unseen: readonly Release[];
  /** The pop-up is up or on its way: whatever else opens by itself waits. */
  waiting: boolean;
  /** He came for something else, so there's a small note to tap instead of the pop-up. */
  quiet: boolean;
  /** The app was opened from a notification or a link to one thing (a matchup, a trade, a recap). */
  came: boolean;
  /** The pop-up was opened from the note, over whatever he came for. */
  over: boolean;
  open: () => void;
  close: () => void;
  /** Puts the note away until his next visit. */
  later: () => void;
  /** Everyone's reactions to the notes (note → manager → reaction); empty until they're in, or logged out. */
  reactions: ReleaseReactions;
  /** Adds his reaction to a note, swaps it, or takes it back. */
  react: (note: string, reaction: string) => void;
}
const ReleaseContext = createContext<ReleaseValue>({
  all: NONE,
  missed: NONE,
  prefix: "",
  unseen: NONE,
  waiting: false,
  quiet: false,
  came: false,
  over: false,
  open: () => {},
  close: () => {},
  later: () => {},
  reactions: {},
  react: () => {},
});

/** For the bell: the releases, the ones he missed, and opening those. */
export const useReleases = () => useContext(ReleaseContext);

/** Whether something that opens by itself should wait: the pop-up is up or on its way. */
export const useReleaseWaiting = () => useContext(ReleaseContext).waiting;

const FROM = "from";
/** Here from a notification (public/sw.js marks its links), or a link to one thing: a matchup, a story, a recap. */
const cameForSomething = () => {
  if (typeof window === "undefined") return false;
  const search = new URLSearchParams(window.location.search);
  return search.get(FROM) === "notification" || search.has("recap") || !!parseHash(window.location.hash).anchor;
};

export default function ReleaseNotesProvider({ children }: { children: ReactNode }) {
  const { me, second } = useBeta();
  const { prefs, loaded, save } = usePrefs();
  const [came] = useState(cameForSomething);
  const [opened, setOpened] = useState(false);
  const quiet = came && !opened;
  const [closed, setClosed] = useState(false);
  const releases = second ? secondReleases : leagueReleases;
  const site = second ? "ss" : "league";
  const seen = prefs.releaseSeen?.[site];
  const greet = !!me && !closed;

  // The notification's mark has done its job: off the address, so a reload or a copied link doesn't carry it.
  useEffect(() => {
    const url = new URL(window.location.href);
    if (!url.searchParams.has(FROM)) return;
    url.searchParams.delete(FROM);
    window.history.replaceState(null, "", url.pathname + url.search + url.hash);
  }, []);

  // Everyone's reactions, once he's logged in.
  const api = second ? "ss" : "beta";
  const [reactions, setReactions] = useState<ReleaseReactions>({});
  useEffect(() => {
    if (!me) return;
    let live = true;
    loadReleaseReactions(api).then((r) => live && r && setReactions(r));
    return () => {
      live = false;
    };
  }, [me, api]);
  const react = useCallback(
    (note: string, reaction: string) => {
      const r = reactionOf(reaction);
      if (!me || !r) return;
      // Shown at once; the answer brings everyone else's too.
      setReactions((all) => {
        const by = { ...all[note] };
        if (by[me] === r.id) delete by[me];
        else by[me] = r.id;
        return { ...all, [note]: by };
      });
      reactToRelease(note, reaction, api).then((res) => {
        if (res.reactions) setReactions(res.reactions);
        else window.alert(res.error);
      });
    },
    [me, api],
  );

  const missed = useMemo(() => (me && loaded ? unseenReleases(releases, seen) : NONE), [me, loaded, releases, seen]);
  const unseen = greet ? missed : NONE;
  const later = useCallback(() => setClosed(true), []);
  const open = useCallback(() => {
    setClosed(false);
    setOpened(true);
  }, []);
  const close = useCallback(() => {
    setClosed(true);
    save({ releaseSeen: { [site]: versionNumber(releases[0].version) } });
  }, [save, site, releases]);
  const value = useMemo(
    () => ({
      all: releases,
      missed,
      prefix: second ? "SS " : "",
      unseen,
      quiet,
      came,
      over: opened,
      waiting: greet && !quiet && (!loaded || unseen.length > 0),
      open,
      close,
      later,
      reactions,
      react,
    }),
    [releases, missed, second, unseen, quiet, came, opened, greet, loaded, open, close, later, reactions, react],
  );
  return <ReleaseContext.Provider value={value}>{children}</ReleaseContext.Provider>;
}

/** The note in the corner for someone who came for something else: tap it for the pop-up. */
function QuietNote() {
  const { unseen, open, later } = useContext(ReleaseContext);
  const { second } = useBeta();
  const { isOpen: recapOpen } = useRecap();
  const [due, setDue] = useState(false);
  useEffect(() => {
    // Once what he came for is open: a window hides what was there before it from screen readers.
    const timer = setTimeout(() => setDue(true), 1500);
    return () => clearTimeout(timer);
  }, []);
  if (!due || recapOpen) return null;
  return (
    <Portal>
      <Paper
        elevation={6}
        role="region"
        aria-label="Release notes"
        sx={{
          position: "fixed",
          left: { xs: 12, sm: "auto" },
          right: 12,
          // Above the bottom tab bar on phones.
          bottom: {
            xs: "calc(72px + max(env(safe-area-inset-bottom), 10px))",
            sm: "calc(12px + env(safe-area-inset-bottom))",
          },
          zIndex: (theme) => theme.zIndex.snackbar,
          "[data-keyboard] &": { display: "none" },
          display: "flex",
          alignItems: "center",
          borderRadius: 3,
          borderLeft: 4,
          borderColor: "primary.main",
          overflow: "hidden",
        }}
      >
        <ButtonBase onClick={open} sx={{ flex: 1, justifyContent: "flex-start", textAlign: "left", px: 2, py: 1.25 }}>
          <span>
            <Typography component="span" sx={{ display: "block", fontWeight: 700, fontSize: "0.95rem" }}>
              See what&apos;s new
            </Typography>
            <Typography component="span" variant="body2" color="textSecondary">
              {unseen.length > 1 ? `${unseen.length} releases you missed` : versionName(unseen[0], second)}
            </Typography>
          </span>
        </ButtonBase>
        <IconButton aria-label="Dismiss" size="small" onClick={later} sx={{ mx: 1 }}>
          <CloseIcon fontSize="small" />
        </IconButton>
      </Paper>
    </Portal>
  );
}

/**
 * The pop-up: what he missed, a release at a time, newest first. Closing it on any of them closes them all; they're
 * still on the page. It waits for the weekly recap to be closed; `children` (the next thing that asks)
 * wait for it.
 */
export function ReleaseNotesPopUp({ children }: { children?: ReactNode }) {
  const { unseen, waiting, quiet, over, close } = useContext(ReleaseContext);
  const { second } = useBeta();
  const { isOpen: recapOpen } = useRecap();
  // Kept while it slides away, so it doesn't empty out on the way.
  const [last, setLast] = useState(unseen);
  const [at, setAt] = useState(0);
  if (unseen.length && unseen !== last) {
    setLast(unseen);
    setAt(0);
  }
  const top = useRef<HTMLHeadingElement>(null);
  const go = (to: number) => {
    setAt(to);
    // A long one may have been scrolled down.
    top.current?.scrollIntoView?.({ block: "end" });
  };
  const release = last[at];
  const more = at < last.length - 1;
  return (
    <>
      {/* Not there at all until the note is tapped, so it opens on top of a window that opened first. */}
      {!quiet && (
        <ResponsiveDialog
          open={unseen.length > 0 && !recapOpen}
          onClose={close}
          fullWidth
          maxWidth="sm"
          aria-labelledby="release-notes-title"
        >
          <DialogTitle ref={top} id="release-notes-title" sx={{ pr: 7, pb: 1 }}>
            {second ? "What's new in Second Season" : "What's new"}
          </DialogTitle>
          <IconButton aria-label="Close" onClick={close} sx={{ position: "absolute", top: 10, right: 10 }}>
            <CloseIcon />
          </IconButton>
          {/* Starts at its top for each release. */}
          <DialogContent key={release?.version}>
            {release && (
              <>
                <Stack direction="row" sx={{ justifyContent: "space-between", mb: 1 }}>
                  <Typography variant="body2" color="textSecondary">
                    <strong>{versionName(release, second)}</strong> · {day(release.date)}
                  </Typography>
                  {last.length > 1 && (
                    <Typography variant="body2" color="textSecondary" role="status">
                      {at + 1} of {last.length}
                    </Typography>
                  )}
                </Stack>
                <Notes release={release} />
              </>
            )}
          </DialogContent>
          <DialogActions sx={{ px: 3, pb: 2 }}>
            {/* Not over a matchup or a player: the page would open underneath. */}
            {!over && (
              <Button color="inherit" href="#releases" onClick={close} sx={{ mr: "auto", ml: -1 }}>
                See all
              </Button>
            )}
            {at > 0 && (
              <Button color="inherit" onClick={() => go(at - 1)}>
                Back
              </Button>
            )}
            <Button variant="contained" onClick={() => (more ? go(at + 1) : close())}>
              {more ? "Next" : "Got it"}
            </Button>
          </DialogActions>
        </ResponsiveDialog>
      )}
      {quiet && unseen.length > 0 ? <QuietNote /> : !waiting && children}
    </>
  );
}

/** The League tab's Release Notes page: every release, newest first. */
export function ReleaseNotesPage() {
  const { second } = useBeta();
  return (
    <Stack spacing={2}>
      {(second ? secondReleases : leagueReleases).map((r) => (
        // The bell links to one: "#releases/v1.1.0".
        <Box key={r.version} id={`v${r.version}`}>
          <Section title={versionName(r, second)} meta={day(r.date)}>
            <Box sx={{ px: { xs: 1.5, sm: 2 }, py: 1.5 }}>
              <Notes release={r} />
            </Box>
          </Section>
        </Box>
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
      <Group title="New features" edge="success.main" release={release} notes={release.features} />
      <Group title="Minor changes" edge="info.main" release={release} notes={release.changes} />
      <Group title="Bug fixes" edge="warning.main" release={release} notes={release.fixes} />
    </Stack>
  );
}

function Group({
  title,
  edge,
  release,
  notes,
}: {
  title: string;
  edge: string;
  release: Release;
  notes: readonly ReleaseNote[];
}) {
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
              {n.only && <Chip component="span" label={`${n.only} only`} size="small" sx={{ ml: 1, height: 20 }} />}
            </Typography>
            <Typography variant="body2" color="textSecondary">
              {n.text}
            </Typography>
            <NoteReactions note={noteKey(release, n)} title={n.title} />
          </Box>
        ))}
      </Stack>
    </Box>
  );
}

/** Under each note: everyone's reactions, and (logged in) a button to add yours. */
function NoteReactions({ note, title }: { note: string; title: string }) {
  const { me } = useBeta();
  const { reactions, react } = useContext(ReleaseContext);
  const [picker, setPicker] = useState<HTMLElement | null>(null);
  if (!me) return null;
  const these = reactions[note];
  return (
    <Stack direction="row" sx={{ alignItems: "flex-end", flexWrap: "wrap", gap: 0.5 }}>
      {/* Its chips sit in this row, beside the button. */}
      <Box sx={{ display: "contents" }}>
        <Reactions
          reactions={these}
          onToggle={(id) => react(note, id)}
          picker={picker}
          onClosePicker={() => setPicker(null)}
          what={title}
          opens="right"
        />
      </Box>
      <Tooltip title="React">
        <IconButton
          size="small"
          aria-label={`React to ${title}`}
          onClick={(e) => setPicker(e.currentTarget)}
          sx={{ mt: 0.5, ml: these && Object.keys(these).length ? 0 : -0.5, p: 0.5, color: "text.secondary" }}
        >
          <AddReactionOutlinedIcon sx={{ fontSize: 18 }} />
        </IconButton>
      </Tooltip>
    </Stack>
  );
}
