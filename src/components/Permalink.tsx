"use client";

import { useState, type MouseEvent } from "react";
import IconButton from "@mui/material/IconButton";
import Tooltip from "@mui/material/Tooltip";
import LinkIcon from "@mui/icons-material/Link";
import CheckIcon from "@mui/icons-material/Check";
import { permalinkHash } from "@/lib/permalink";
import { sharePath } from "@/lib/share/paths";

/**
 * A small link button for a story, award, trade, or section. Clicking it points the address bar
 * at the item and copies a link to share. The link is the item's share page (src/app/s), so a
 * text or chat previews the item itself, then opens the site there. `share={false}` is for an
 * item without one (a bet, which lives on the server): its link is the site's own "#tab/item".
 */
export default function Permalink({
  tab,
  anchor,
  label,
  share = true,
}: {
  tab: string;
  anchor: string;
  label: string;
  share?: boolean;
}) {
  const [copied, setCopied] = useState(false);
  const hash = permalinkHash(tab, anchor);

  async function onClick(e: MouseEvent<HTMLAnchorElement>) {
    e.preventDefault();
    window.location.hash = hash.slice(1);
    const { origin, pathname, search } = window.location;
    const url = share ? `${origin}${sharePath(tab, anchor)}` : `${origin}${pathname}${search}${hash}`;
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard can be blocked; the link is still in the address bar.
    }
  }

  return (
    <Tooltip title={copied ? "Link copied" : "Copy link"}>
      <IconButton
        component="a"
        href={share ? sharePath(tab, anchor) : hash}
        onClick={onClick}
        size="small"
        aria-label={`Copy link to ${label}`}
        sx={{ color: copied ? "success.main" : "text.secondary", ml: "auto", flexShrink: 0 }}
      >
        {copied ? <CheckIcon fontSize="small" /> : <LinkIcon fontSize="small" />}
      </IconButton>
    </Tooltip>
  );
}
