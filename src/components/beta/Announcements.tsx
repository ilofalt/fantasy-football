"use client";

import { useCallback, useMemo } from "react";
import Alert from "@mui/material/Alert";
import AlertTitle from "@mui/material/AlertTitle";
import Button from "@mui/material/Button";
import Typography from "@mui/material/Typography";
import CampaignIcon from "@mui/icons-material/Campaign";
import { usePrefs } from "@/components/PrefsProvider";
import { announcementText, isAnnouncement } from "@/lib/beta/chat";
import { INBOX_DAYS } from "@/lib/inbox";
import { useBeta, useNow } from "./BetaContext";
import { when } from "./TradeSummary";

/**
 * The commissioner's announcements he's read: closed here, or opened from here or the bell. Saved with his
 * settings, so on every device; the league site and the beta share a chat, so they share this too.
 */
export function useAnnouncementsRead() {
  const { second } = useBeta();
  const { prefs, loaded, save } = usePrefs();
  const league = second ? "ss" : "beta";
  const closed = prefs.notices?.[league];
  const read = useMemo(() => closed ?? [], [closed]);
  const markRead = useCallback(
    (id: string) => {
      if (!read.includes(id)) save({ notices: { [league]: [...read, id].slice(-30) } });
    },
    [read, save, league],
  );
  return { read, loaded, markRead };
}

/** Announcements he hasn't read, on top of every page until he closes them. */
export default function Announcements() {
  const { me, chat } = useBeta();
  const { read, loaded, markRead } = useAnnouncementsRead();
  const now = useNow();
  if (!me || !loaded || !now) return null;
  const open = chat.filter(
    (m) => isAnnouncement(m) && m.manager !== me && !read.includes(m.id) && now - m.at < INBOX_DAYS * 86_400_000,
  );
  return open.map((m) => (
    <Alert
      key={m.id}
      severity="info"
      variant="filled"
      icon={<CampaignIcon />}
      onClose={() => markRead(m.id)}
      closeText="Close announcement"
      sx={{ mb: { xs: 1, sm: 2 } }}
      data-testid="announcement"
    >
      <AlertTitle sx={{ fontWeight: 700, mb: 0.25 }}>{m.manager} to the whole league</AlertTitle>
      <Typography variant="body2" sx={{ whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}>
        {announcementText(m)}
      </Typography>
      <Typography variant="caption">{when(m.at)}</Typography>
      <Button color="inherit" size="small" href={`#chat/msg-${m.id}`} onClick={() => markRead(m.id)} sx={{ ml: 1 }}>
        Open in chat
      </Button>
    </Alert>
  ));
}
