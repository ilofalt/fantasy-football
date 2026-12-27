"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Badge from "@mui/material/Badge";
import Box from "@mui/material/Box";
import ButtonBase from "@mui/material/ButtonBase";
import IconButton from "@mui/material/IconButton";
import Popover from "@mui/material/Popover";
import Stack from "@mui/material/Stack";
import Tooltip from "@mui/material/Tooltip";
import Typography from "@mui/material/Typography";
import NotificationsNoneIcon from "@mui/icons-material/NotificationsNone";
import SwapHorizIcon from "@mui/icons-material/SwapHoriz";
import PersonAddAltIcon from "@mui/icons-material/PersonAddAlt";
import CasinoOutlinedIcon from "@mui/icons-material/CasinoOutlined";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import CancelOutlinedIcon from "@mui/icons-material/CancelOutlined";
import ErrorOutlineIcon from "@mui/icons-material/ErrorOutlineOutlined";
import { usePrefs } from "@/components/PrefsProvider";
import { useBets } from "@/lib/bets/store";
import { inboxFor, INBOX_DAYS, unreadOf } from "@/lib/inbox";
import { useBeta } from "./BetaContext";
import { when } from "./TradeSummary";

// The bell in the header: trades (offers waiting on you, answers, messages in a trade's thread), waiver
// results, and on the league site your SportsBook bets, in one list. Its count is what's waiting on you
// plus anything new since you last opened it (saved with your settings, so it's the same on every device).

const ICONS = { trade: SwapHorizIcon, waiver: PersonAddAltIcon, bet: CasinoOutlinedIcon };
/** A waiver run's claims: won, lost to a better bid, or failed (and why). */
const OUTCOME = {
  won: { Icon: CheckCircleIcon, color: "success.main", label: "Won" },
  lost: { Icon: CancelOutlinedIcon, color: "text.secondary", label: "Lost" },
  failed: { Icon: ErrorOutlineIcon, color: "warning.main", label: "Failed" },
} as const;

export function useInbox() {
  const { me, state, league, second } = useBeta();
  // On the league site: the bets, kept up to date as they change (src/lib/bets/store.ts).
  const { bets } = useBets(!!league && !!me);
  const { prefs, save } = usePrefs();
  const site = league ? "league" : second ? "ss" : "beta";
  const seenAt = prefs.inboxSeen?.[site] ?? 0;
  // A minute is close enough for "the last two weeks"; it only moves when something else re-renders.
  const [now, setNow] = useState(() => Date.now());
  const items = useMemo(
    () => (me ? inboxFor(me, { state: league ? null : state, bets, now }) : []),
    [me, state, league, bets, now],
  );
  const markSeen = useCallback(() => {
    const t = Date.now();
    setNow(t);
    save({ inboxSeen: { [site]: t } });
  }, [save, site]);
  return { items, unread: unreadOf(items, seenAt), seenAt, markSeen };
}

/** "#inbox" opens the bell; "#inbox/<item>" (a waiver note's link) opens it at that item. */
const inboxHash = (hash: string) => {
  const m = /^#inbox(?:\/(.+))?$/.exec(hash);
  return m ? { item: m[1] ? decodeURIComponent(m[1]) : null } : null;
};

export default function Inbox() {
  const { me } = useBeta();
  const { items, unread, seenAt, markSeen } = useInbox();
  const [anchor, setAnchor] = useState<HTMLElement | null>(null);
  // What was new when you opened it stays marked while it's open.
  const [newSince, setNewSince] = useState(0);
  // The item a link opened the bell at, shown highlighted.
  const [linked, setLinked] = useState<string | null>(null);
  const bell = useRef<HTMLButtonElement>(null);
  const open = useCallback(
    (el: HTMLElement) => {
      setNewSince(seenAt);
      setAnchor(el);
      markSeen();
    },
    [seenAt, markSeen],
  );
  const shown = !!me;
  useEffect(() => {
    if (!shown) return;
    const sync = () => {
      const found = inboxHash(window.location.hash);
      if (!found || !bell.current) return;
      setLinked(found.item);
      open(bell.current);
      // The page underneath stays where it is; a reload doesn't open the bell again.
      window.history.replaceState(null, "", `${window.location.pathname}${window.location.search}`);
    };
    sync();
    window.addEventListener("hashchange", sync);
    return () => window.removeEventListener("hashchange", sync);
    // Opening marks the bell seen, which changes `open`: only the first look and later links should open it.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [shown]);
  // Scroll the linked item into view once the list is there.
  useEffect(() => {
    if (!anchor || !linked) return;
    const t = setTimeout(() => document.getElementById(`inbox-${linked}`)?.scrollIntoView({ block: "nearest" }), 150);
    return () => clearTimeout(t);
  }, [anchor, linked, items]);
  if (!me) return null;
  return (
    <>
      <Tooltip title="Inbox">
        <IconButton
          ref={bell}
          size="small"
          aria-label={unread ? `Inbox, ${unread} new` : "Inbox"}
          aria-haspopup="dialog"
          onClick={(e) => {
            setLinked(null);
            open(e.currentTarget);
          }}
        >
          <Badge badgeContent={unread} color="error" max={99}>
            <NotificationsNoneIcon />
          </Badge>
        </IconButton>
      </Tooltip>
      <Popover
        open={!!anchor}
        anchorEl={anchor}
        onClose={() => {
          setAnchor(null);
          setLinked(null);
        }}
        anchorOrigin={{ vertical: "bottom", horizontal: "right" }}
        transformOrigin={{ vertical: "top", horizontal: "right" }}
        slotProps={{
          paper: {
            role: "dialog",
            "aria-label": "Inbox",
            sx: { width: { xs: "calc(100vw - 24px)", sm: 380 }, maxHeight: "70vh", borderRadius: 2 },
          },
        }}
      >
        <Typography sx={{ px: 2, pt: 1.5, pb: 1, fontWeight: 700 }}>Inbox</Typography>
        {items.length === 0 ? (
          <Typography variant="body2" color="textSecondary" sx={{ px: 2, pb: 2 }}>
            Nothing in the last {INBOX_DAYS} days. Trade offers, answers to yours, and waiver results show up here.
          </Typography>
        ) : (
          <Stack component="ul" sx={{ listStyle: "none", p: 0, m: 0, pb: 0.5 }}>
            {items.map((i) => {
              const Icon = ICONS[i.kind];
              const fresh = i.action || i.at > newSince;
              const here = linked === i.key;
              return (
                <Box component="li" key={i.key} id={`inbox-${i.key}`}>
                  <ButtonBase
                    onClick={() => {
                      setAnchor(null);
                      window.location.hash = i.tab;
                    }}
                    sx={{
                      width: "100%",
                      textAlign: "left",
                      justifyContent: "flex-start",
                      alignItems: "flex-start",
                      gap: 1.25,
                      px: 2,
                      py: 1,
                      borderTop: 1,
                      borderColor: "divider",
                      bgcolor: here || i.action ? "action.selected" : undefined,
                      boxShadow: here ? (t) => `inset 3px 0 0 ${t.palette.primary.main}` : undefined,
                      "&:hover": { bgcolor: "action.hover" },
                    }}
                  >
                    <Icon fontSize="small" sx={{ mt: 0.25, color: fresh ? "primary.main" : "text.secondary" }} />
                    <Box sx={{ minWidth: 0, flex: 1 }}>
                      <Typography variant="body2" sx={{ fontWeight: fresh ? 600 : 400, overflowWrap: "anywhere" }}>
                        {i.text}
                      </Typography>
                      {i.lines && i.lines.length > 0 && (
                        <Stack component="ul" spacing={0.25} sx={{ listStyle: "none", p: 0, m: 0, my: 0.5 }}>
                          {i.lines.map((l, n) => {
                            const { Icon: Mark, color, label } = OUTCOME[l.outcome];
                            return (
                              <Stack
                                component="li"
                                key={n}
                                direction="row"
                                spacing={0.75}
                                sx={{ alignItems: "flex-start" }}
                              >
                                <Mark aria-label={label} sx={{ fontSize: 16, mt: "2px", color, flexShrink: 0 }} />
                                <Typography variant="caption" sx={{ lineHeight: 1.4, overflowWrap: "anywhere" }}>
                                  {l.text}
                                </Typography>
                              </Stack>
                            );
                          })}
                        </Stack>
                      )}
                      <Typography
                        variant="caption"
                        color={i.action ? "error" : "textSecondary"}
                        sx={{ fontWeight: i.action ? 700 : 400 }}
                      >
                        {i.action ? "Waiting on you · " : ""}
                        {when(i.at)}
                      </Typography>
                    </Box>
                  </ButtonBase>
                </Box>
              );
            })}
          </Stack>
        )}
      </Popover>
    </>
  );
}
