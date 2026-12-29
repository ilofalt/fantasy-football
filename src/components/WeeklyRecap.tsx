"use client";

import { createContext, useCallback, useContext, useMemo, useState } from "react";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import ButtonBase from "@mui/material/ButtonBase";
import Chip from "@mui/material/Chip";
import ResponsiveDialog from "./ResponsiveDialog";
import DialogContent from "@mui/material/DialogContent";
import IconButton from "@mui/material/IconButton";
import Link from "@mui/material/Link";
import Stack from "@mui/material/Stack";
import Tooltip from "@mui/material/Tooltip";
import Typography from "@mui/material/Typography";
import CheckIcon from "@mui/icons-material/Check";
import CloseIcon from "@mui/icons-material/Close";
import LinkIcon from "@mui/icons-material/Link";
import { RECAP_WEEK, recapStories, type MistakeKind } from "@/content/recaps";
import { standings } from "@/content/standings";
import { currentMatchups } from "@/content/matchups";
import { weeklyData } from "@/content/weekly";
import { managerRecap, ordinal, type ManagerRecap } from "@/lib/weekly/recap";
import { recapClip, recapGif } from "@/lib/weekly/gif";
import { slug } from "@/lib/history/stats";
import { recapPopUpEnds } from "@/lib/weekly/recapWindow";
import nflSchedule from "../../public/beta/nfl-schedule.json";
import { darkStyles, FIRST_DOWN_YELLOW } from "@/theme";
import { useAuth } from "./AuthProvider";
import { usePrefs } from "./PrefsProvider";
import ManagerAvatar from "./ManagerAvatar";

// Personalized recap of the week's games. It pops up once per week for the
// logged-in manager, and stays closed after they X it out until the next week
// is published (RECAP_WEEK in src/content/recaps.ts). It stops popping up on its
// own at the end of the Wednesday after the week (or the next week's first
// kickoff, if sooner; src/lib/weekly/recapWindow.ts). Anyone can reopen it from
// the header or from the week's news recap, and pick any manager's recap.

const MISTAKE_COLORS: Record<MistakeKind, "warning" | "error" | "secondary" | "info" | "default"> = {
  Bench: "warning",
  Lineup: "error",
  Trade: "secondary",
  Waiver: "info",
  Drop: "default",
};
const recapWeek = weeklyData.find((w) => w.week === RECAP_WEEK) ?? null;
const POP_UP_ENDS = recapPopUpEnds(nflSchedule, RECAP_WEEK);
/** Whether the recap still pops up by itself (read only after the login check, on the client). */
const stillPopsUp = () => POP_UP_ENDS === null || Date.now() < POP_UP_ENDS;

/** Whose recap a shared link is for ("/?recap=15&for=isaiah"). Null for a link to your own. */
const linkedManager = () => {
  const who = new URLSearchParams(window.location.search).get("for");
  return Object.keys(recapStories).find((m) => slug(m) === who) ?? null;
};

/** Always the league site, which anyone can open without logging in. */
const recapLink = (manager: string) => `${window.location.origin}/?recap=${RECAP_WEEK}&for=${slug(manager)}`;

interface RecapContextValue {
  /** Whether there's a recap to show at all. */
  available: boolean;
  week: number;
  /** Opens the recap: the logged-in manager's, or a manager picker. */
  openRecap: () => void;
  /** Opens one manager's recap. */
  openRecapOf: (manager: string) => void;
  /** Whether the recap dialog is showing right now. */
  isOpen: boolean;
  /** Whose recap is showing, and the spot in it where the league's reactions go (beta/RecapReactions fills it). */
  showing: string | null;
  slot: HTMLElement | null;
}

const RecapContext = createContext<RecapContextValue>({
  available: false,
  week: RECAP_WEEK,
  openRecap: () => {},
  openRecapOf: () => {},
  isOpen: false,
  showing: null,
  slot: null,
});

export const useRecap = () => useContext(RecapContext);

export default function RecapProvider({ children }: { children: React.ReactNode }) {
  const { user, ready } = useAuth();
  // Opened by hand (header button, news link, picker); `viewing` null shows the manager picker.
  const [manual, setManual] = useState<{ viewing: string | null } | null>(null);
  // Manager who closed it during this visit, so it doesn't pop back up before storage is re-read.
  const [closedBy, setClosedBy] = useState<string | null>(null);

  const me = user?.manager ?? null;
  // Which recap you last closed follows you between devices (saved with your settings).
  const { prefs, loaded: prefsLoaded, save } = usePrefs();

  // Pop up for the logged-in manager, once per week. `ready` only turns true
  // after the client-side login check, so this never runs during the static render.
  const autoOpen = !!(
    ready &&
    prefsLoaded &&
    me &&
    recapWeek &&
    recapStories[me] &&
    closedBy !== me &&
    prefs.recapSeen !== RECAP_WEEK &&
    stillPopsUp()
  );
  // A notification's link ("/?recap=15") opens it too, even if it was closed before. Read once logged in or not is known.
  const [linkDone, setLinkDone] = useState(false);
  const linked = ready && !linkDone && new URLSearchParams(window.location.search).has("recap");
  const open = manual !== null || autoOpen || linked;
  const sharedFor = linked ? linkedManager() : null;
  const viewing = manual ? manual.viewing : (sharedFor ?? (me && recapStories[me] ? me : null));
  const setViewing = useCallback((v: string | null) => setManual({ viewing: v }), []);

  const close = useCallback(() => {
    setManual(null);
    setLinkDone(true);
    if (new URLSearchParams(window.location.search).has("recap"))
      window.history.replaceState(null, "", `${window.location.pathname}${window.location.hash}`);
    if (me) {
      setClosedBy(me);
      // Someone else's, from a link they shared: yours still pops up next time.
      if (!sharedFor || sharedFor === me) save({ recapSeen: RECAP_WEEK });
    }
  }, [me, sharedFor, save]);

  const openRecap = useCallback(() => {
    setManual({ viewing: me && recapStories[me] ? me : null });
  }, [me]);

  const isOpen = !!recapWeek && open;
  const [slot, setSlot] = useState<HTMLElement | null>(null);
  const recap = viewing && recapWeek ? managerRecap(recapWeek, viewing) : null;
  const showing = isOpen ? (recap?.manager ?? null) : null;
  const value = useMemo(
    () => ({ available: !!recapWeek, week: RECAP_WEEK, openRecap, openRecapOf: setViewing, isOpen, showing, slot }),
    [openRecap, setViewing, isOpen, showing, slot],
  );

  return (
    <RecapContext.Provider value={value}>
      {children}
      {recapWeek && (
        <ResponsiveDialog
          open={open}
          onClose={close}
          fullWidth
          maxWidth="sm"
          aria-labelledby="weekly-recap-title"
          paperSx={{ overflow: "hidden" }}
        >
          <IconButton
            aria-label="Close recap"
            onClick={close}
            sx={{
              position: "absolute",
              top: 8,
              right: 8,
              zIndex: 1,
              color: "#fff",
              bgcolor: "rgba(0,0,0,0.25)",
              "&:hover": { bgcolor: "rgba(0,0,0,0.4)" },
            }}
          >
            <CloseIcon />
          </IconButton>
          {recap && <CopyRecapLink key={recap.manager} manager={recap.manager} />}
          {recap ? (
            <RecapBody
              recap={recap}
              isMe={viewing === me}
              slotRef={setSlot}
              onPickAnother={() => setViewing(null)}
              onDone={close}
            />
          ) : (
            <ManagerPicker onPick={setViewing} />
          )}
        </ResponsiveDialog>
      )}
    </RecapContext.Provider>
  );
}

/** Copies a link to this manager's recap, like the link buttons on news and trades. */
function CopyRecapLink({ manager }: { manager: string }) {
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(recapLink(manager));
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard can be blocked: put the link in the address bar instead.
      window.history.replaceState(null, "", recapLink(manager));
    }
  };
  return (
    <Tooltip title={copied ? "Link copied" : "Copy link"}>
      <IconButton
        aria-label={`Copy link to ${manager}'s recap`}
        onClick={copy}
        sx={{
          position: "absolute",
          top: 8,
          right: 56,
          zIndex: 1,
          color: copied ? FIRST_DOWN_YELLOW : "#fff",
          bgcolor: "rgba(0,0,0,0.25)",
          "&:hover": { bgcolor: "rgba(0,0,0,0.4)" },
        }}
      >
        {copied ? <CheckIcon /> : <LinkIcon />}
      </IconButton>
    </Tooltip>
  );
}

/** Turf-striped banner across the top of the dialog, like the hero. */
function Banner({ children }: { children: React.ReactNode }) {
  return (
    <Box
      sx={(theme) => ({
        color: "#fff",
        px: { xs: 2.5, sm: 3.5 },
        pt: 3,
        pb: 2.5,
        backgroundColor: "#2b7a3d",
        backgroundImage: "repeating-linear-gradient(90deg, #2e8040 0 10%, #286f37 10% 20%)",
        borderBottom: `4px solid ${FIRST_DOWN_YELLOW}`,
        ...darkStyles(theme, {
          backgroundColor: "#173f22",
          backgroundImage: "repeating-linear-gradient(90deg, #1b4a28 0 10%, #173f22 10% 20%)",
        }),
      })}
    >
      {children}
    </Box>
  );
}

function ScoreSide({ manager, points, winner }: { manager: string; points: number; winner: boolean }) {
  return (
    <Stack spacing={0.75} sx={{ alignItems: "center", flex: 1, minWidth: 0, opacity: winner ? 1 : 0.75 }}>
      <ManagerAvatar
        name={manager}
        size={52}
        sx={{ border: 2, borderColor: winner ? FIRST_DOWN_YELLOW : "rgba(255,255,255,0.6)" }}
      />
      <Typography sx={{ fontWeight: 600, fontSize: "0.95rem" }} noWrap>
        {manager}
      </Typography>
      <Typography
        sx={{
          fontFamily: "var(--font-display)",
          fontSize: "1.9rem",
          fontWeight: 700,
          lineHeight: 1,
          fontVariantNumeric: "tabular-nums",
        }}
      >
        {points.toFixed(2)}
      </Typography>
    </Stack>
  );
}

/**
 * A reaction GIF, or a clip with sound, from GIPHY. If it's been taken down, it just
 * doesn't show. A clip waits for a tap to play: phones won't start sound by themselves.
 */
export function ReactionMedia({ link, clip = false, alt }: { link: string; clip?: boolean; alt: string }) {
  const [failed, setFailed] = useState(false);
  if (failed) return null;
  const { src, page } = clip ? recapClip(link) : recapGif(link);
  const sx = { display: "block", mx: "auto", maxWidth: "100%", maxHeight: { xs: 240, sm: 300 }, borderRadius: 2 };
  return (
    <Box sx={{ textAlign: "center" }}>
      {clip ? (
        <Box
          component="video"
          // #t=0.1 makes phones show the first frame instead of a blank box.
          src={`${src}#t=0.1`}
          controls
          playsInline
          preload="metadata"
          aria-label={alt}
          onError={() => setFailed(true)}
          sx={{ ...sx, bgcolor: "common.black" }}
        />
      ) : (
        <Box component="img" src={src} alt={alt} onError={() => setFailed(true)} sx={sx} />
      )}
      {page && (
        <Link
          href={page}
          target="_blank"
          rel="noopener noreferrer"
          variant="caption"
          color="textSecondary"
          underline="hover"
        >
          via GIPHY
        </Link>
      )}
    </Box>
  );
}

function RecapBody({
  recap,
  isMe,
  slotRef,
  onPickAnother,
  onDone,
}: {
  recap: ManagerRecap;
  isMe: boolean;
  slotRef: (el: HTMLElement | null) => void;
  onPickAnother: () => void;
  onDone: () => void;
}) {
  const story = recapStories[recap.manager];
  const row = standings.find((s) => s.manager === recap.manager);
  const next = currentMatchups.matchups
    .map((m) => m.teams.map((t) => t.manager))
    .find((names) => names.includes(recap.manager))
    ?.find((n) => n !== recap.manager);
  const result = recap.tied ? "T" : recap.won ? "W" : "L";
  const margin = Math.abs(recap.points - (recap.opponentPoints ?? 0)).toFixed(2);

  const stats: string[] = [
    `${ordinal(recap.scoreRank)}-highest score of ${recap.teamCount}`,
    `${recap.points >= recap.projected ? "Beat" : "Missed"} projection by ${Math.abs(recap.points - recap.projected).toFixed(2)}`,
  ];
  if (recap.topPlayer) stats.push(`MVP: ${recap.topPlayer.name} ${recap.topPlayer.points.toFixed(2)}`);
  stats.push(recap.leftOnBench > 0 ? `Left ${recap.leftOnBench.toFixed(2)} on the bench` : "Perfect lineup");

  return (
    <>
      <Banner>
        <Typography variant="overline" sx={{ display: "block", opacity: 0.9, lineHeight: 1.5 }} id="weekly-recap-title">
          Week {recap.week} recap{isMe ? ` · for ${recap.manager}` : ` · ${recap.manager}`}
        </Typography>
        <Stack direction="row" spacing={1} sx={{ alignItems: "center", mt: 1.5 }}>
          <ScoreSide manager={recap.manager} points={recap.points} winner={recap.won || !recap.opponent} />
          {recap.opponent && (
            <Stack sx={{ alignItems: "center" }}>
              <Box
                sx={{
                  fontFamily: "var(--font-display)",
                  fontWeight: 700,
                  fontSize: "1.1rem",
                  px: 1.25,
                  py: 0.25,
                  borderRadius: 1,
                  color: recap.won ? "#14211a" : "#fff",
                  bgcolor: recap.won ? FIRST_DOWN_YELLOW : "rgba(0,0,0,0.35)",
                }}
              >
                {result}
              </Box>
              <Typography variant="caption" sx={{ mt: 0.5, opacity: 0.85, whiteSpace: "nowrap" }}>
                by {margin}
              </Typography>
            </Stack>
          )}
          {recap.opponent && (
            <ScoreSide manager={recap.opponent} points={recap.opponentPoints ?? 0} winner={!recap.won && !recap.tied} />
          )}
        </Stack>
        {!recap.opponent && (
          <Typography variant="body2" sx={{ textAlign: "center", mt: 1, opacity: 0.9 }}>
            On a bye. These points still count toward the Most Points prize.
          </Typography>
        )}
      </Banner>
      <DialogContent sx={{ px: { xs: 2.5, sm: 3.5 }, py: 3 }}>
        <Stack spacing={2}>
          {story && (
            <>
              <Typography variant="h5" component="p" sx={{ fontWeight: 700, lineHeight: 1.25 }}>
                {story.headline}
              </Typography>
              {story.clip ? (
                <ReactionMedia key={story.clip} link={story.clip} clip alt="Reaction clip" />
              ) : (
                story.gif && <ReactionMedia key={story.gif} link={story.gif} alt="Reaction GIF" />
              )}
              <Typography sx={{ lineHeight: 1.7 }}>{story.story}</Typography>
            </>
          )}
          <Box ref={slotRef} sx={{ "&:empty": { display: "none" } }} />
          <Stack direction="row" sx={{ flexWrap: "wrap", gap: 1 }}>
            {stats.map((s) => (
              <Chip key={s} label={s} size="small" variant="outlined" />
            ))}
          </Stack>
          {story && story.mistakes.length > 0 && (
            <Box>
              <Typography variant="overline" color="textSecondary" component="h3">
                {story.filmRoomTitle ?? "Film room: what went wrong"}
              </Typography>
              <Stack component="ul" spacing={1.25} sx={{ listStyle: "none", p: 0, m: 0, mt: 0.5 }}>
                {story.mistakes.map((m) => (
                  <Stack component="li" key={m.text} direction="row" spacing={1.25} sx={{ alignItems: "flex-start" }}>
                    <Chip
                      label={m.kind}
                      size="small"
                      color={MISTAKE_COLORS[m.kind]}
                      sx={{ minWidth: 64, fontWeight: 600, flexShrink: 0, mt: 0.125 }}
                    />
                    <Typography variant="body2" sx={{ lineHeight: 1.6 }}>
                      {m.text}
                    </Typography>
                  </Stack>
                ))}
              </Stack>
            </Box>
          )}
          <Stack
            direction={{ xs: "column", sm: "row" }}
            spacing={1}
            sx={{
              justifyContent: "space-between",
              alignItems: { xs: "stretch", sm: "center" },
              pt: 1,
              borderTop: 1,
              borderColor: "divider",
            }}
          >
            <Typography variant="body2" color="textSecondary" sx={{ pt: 1 }}>
              {row && `Now ${row.wins}-${row.losses}${row.ties ? `-${row.ties}` : ""} (${row.streak})`}
              {row && next && " · "}
              {next && `Week ${currentMatchups.week}: vs ${next}`}
            </Typography>
            <Stack direction="row" spacing={1} sx={{ pt: 1, justifyContent: "flex-end" }}>
              <Button size="small" onClick={onPickAnother}>
                Other recaps
              </Button>
              <Button size="small" variant="contained" onClick={onDone}>
                Got it
              </Button>
            </Stack>
          </Stack>
        </Stack>
      </DialogContent>
    </>
  );
}

function ManagerPicker({ onPick }: { onPick: (manager: string) => void }) {
  const managers = Object.keys(recapStories).sort((a, b) => a.localeCompare(b, undefined, { sensitivity: "base" }));
  return (
    <>
      <Banner>
        <Typography variant="overline" sx={{ display: "block", opacity: 0.9, lineHeight: 1.5 }} id="weekly-recap-title">
          Week {RECAP_WEEK} recaps
        </Typography>
        <Typography variant="h5" component="p" sx={{ fontWeight: 700, mt: 0.5 }}>
          Whose week do you want to relive?
        </Typography>
      </Banner>
      <DialogContent sx={{ px: { xs: 2, sm: 3 }, py: 3 }}>
        <Box sx={{ display: "grid", gridTemplateColumns: { xs: "repeat(3, 1fr)", sm: "repeat(4, 1fr)" }, gap: 1 }}>
          {managers.map((m) => (
            <ButtonBase
              key={m}
              onClick={() => onPick(m)}
              sx={{
                flexDirection: "column",
                gap: 0.75,
                py: 1.5,
                borderRadius: 2,
                "&:hover": { bgcolor: "action.hover" },
              }}
            >
              <ManagerAvatar name={m} size={48} />
              <Typography variant="body2" sx={{ fontWeight: 600 }}>
                {m}
              </Typography>
            </ButtonBase>
          ))}
        </Box>
      </DialogContent>
    </>
  );
}

/** Small link that opens the recap; used in the week's news recap. */
export function RecapLink({ week }: { week: number }) {
  const { available, week: current, openRecap } = useRecap();
  const { user } = useAuth();
  if (!available || week !== current) return null;
  return (
    <Button size="small" onClick={openRecap} sx={{ mt: 1, px: 1, ml: -1, textTransform: "none", fontWeight: 600 }}>
      {user ? `Your personalized Week ${week} recap →` : `Personalized Week ${week} recaps for every manager →`}
    </Button>
  );
}
