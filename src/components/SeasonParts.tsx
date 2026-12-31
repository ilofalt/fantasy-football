"use client";

import { useState, type ReactNode } from "react";
import Avatar from "@mui/material/Avatar";
import Box from "@mui/material/Box";
import ButtonBase from "@mui/material/ButtonBase";
import Card from "@mui/material/Card";
import Typography from "@mui/material/Typography";
import ExpandMoreIcon from "@mui/icons-material/ExpandMore";
import type { SeasonData } from "@/lib/seasons/types";

// Pieces the Previous Seasons sections share.

export function SeasonCard({ title, blurb, children }: { title: string; blurb?: string; children: ReactNode }) {
  return (
    <Card variant="outlined" sx={{ p: { xs: 2.5, md: 3 } }}>
      <Typography variant="h6" component="h3" sx={{ fontWeight: 700 }}>
        {title}
      </Typography>
      {blurb && (
        <Typography variant="body2" color="textSecondary" sx={{ mb: 1.5 }}>
          {blurb}
        </Typography>
      )}
      {children}
    </Card>
  );
}

export function Headshot({ data, id, size = 32 }: { data: SeasonData; id: string; size?: number }) {
  const [name, position, image] = data.players[id];
  return (
    <Avatar
      src={image || undefined}
      alt=""
      slotProps={{
        img: { loading: "lazy", style: { objectFit: position === "DEF" ? "contain" : "cover", objectPosition: "top" } },
      }}
      sx={{ width: size, height: size, fontSize: size * 0.42, bgcolor: "action.hover", color: "text.secondary" }}
    >
      {name.charAt(0)}
    </Avatar>
  );
}

export function OpenRow({ label, header, children }: { label: string; header: ReactNode; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  return (
    <Box sx={{ borderBottom: 1, borderColor: "divider", "&:last-of-type": { borderBottom: 0 } }}>
      <ButtonBase
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        aria-label={label}
        sx={{ width: "100%", py: 1, gap: 1, justifyContent: "flex-start", textAlign: "left" }}
      >
        <Box sx={{ flex: 1, minWidth: 0 }}>{header}</Box>
        <ExpandMoreIcon
          fontSize="small"
          sx={{ color: "text.secondary", transform: open ? "rotate(180deg)" : undefined, transition: "transform 0.2s" }}
        />
      </ButtonBase>
      {open && <Box sx={{ pb: 2 }}>{children}</Box>}
    </Box>
  );
}
