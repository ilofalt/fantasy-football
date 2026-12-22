"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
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
import { usePrefs } from "@/components/PrefsProvider";
import { fetchBets } from "@/lib/bets/client";
import type { Bet } from "@/lib/bets/types";
import { inboxFor, INBOX_DAYS, unreadOf } from "@/lib/inbox";
import { useBeta } from "./BetaContext";
import { when } from "./TradeSummary";

// The bell in the header: trades (offers waiting on you, answers, messages in a trade's thread), waiver
// results, and on the league site your SportsBook bets, in one list. Its count is what's waiting on you
// plus anything new since you last opened it (saved with your settings, so it's the same on every device).

const ICONS = { trade: SwapHorizIcon, waiver: PersonAddAltIcon, bet: CasinoOutlinedIcon };

/** Your bets, loaded on the league site when the page opens and whenever it comes back into view. */
function useBets(on: boolean): Bet[] | null {
  const [bets, setBets] = useState<Bet[] | null>(null);
  useEffect(() => {
    if (!on) return;
    const load = () => fetchBets().then((r) => r.bets && setBets(r.bets));
    load();
    const onVis = () => document.visibilityState === "visible" && load();
    document.addEventListener("visibilitychange", onVis);
    return () => document.removeEventListener("visibilitychange", onVis);
  }, [on]);
  return bets;
}

export function useInbox() {
  const { me, state, league, second } = useBeta();
  const bets = useBets(!!league && !!me);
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

export default function Inbox() {
  const { me } = useBeta();
  const { items, unread, seenAt, markSeen } = useInbox();
  const [anchor, setAnchor] = useState<HTMLElement | null>(null);
  // What was new when you opened it stays marked while it's open.
  const [newSince, setNewSince] = useState(0);
  if (!me) return null;
  return (
    <>
      <Tooltip title="Inbox">
        <IconButton
          size="small"
          aria-label={unread ? `Inbox, ${unread} new` : "Inbox"}
          aria-haspopup="dialog"
          onClick={(e) => {
            setNewSince(seenAt);
            setAnchor(e.currentTarget);
            markSeen();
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
        onClose={() => setAnchor(null)}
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
          <Typography variant="body2" color="text.secondary" sx={{ px: 2, pb: 2 }}>
            Nothing in the last {INBOX_DAYS} days. Trade offers, answers to yours, and waiver results show up here.
          </Typography>
        ) : (
          <Stack component="ul" sx={{ listStyle: "none", p: 0, m: 0, pb: 0.5 }}>
            {items.map((i) => {
              const Icon = ICONS[i.kind];
              const fresh = i.action || i.at > newSince;
              return (
                <Box component="li" key={i.key}>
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
                      bgcolor: i.action ? "action.selected" : undefined,
                      "&:hover": { bgcolor: "action.hover" },
                    }}
                  >
                    <Icon fontSize="small" sx={{ mt: 0.25, color: fresh ? "primary.main" : "text.secondary" }} />
                    <Box sx={{ minWidth: 0, flex: 1 }}>
                      <Typography variant="body2" sx={{ fontWeight: fresh ? 600 : 400, overflowWrap: "anywhere" }}>
                        {i.text}
                      </Typography>
                      <Typography
                        variant="caption"
                        color={i.action ? "error.main" : "text.secondary"}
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
