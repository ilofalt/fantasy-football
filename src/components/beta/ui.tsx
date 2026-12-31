"use client";

import { useEffect, type ReactNode } from "react";
import Alert from "@mui/material/Alert";
import Box from "@mui/material/Box";
import Stack from "@mui/material/Stack";
import Table from "@mui/material/Table";
import Typography from "@mui/material/Typography";
import CheckCircleIcon from "@mui/icons-material/CheckCircle";
import CancelOutlinedIcon from "@mui/icons-material/CancelOutlined";
import ErrorOutlineIcon from "@mui/icons-material/ErrorOutlineOutlined";
import type { SxProps, Theme } from "@mui/material/styles";
import { darkStyles } from "@/theme";
import { useBeta } from "./BetaContext";

// The beta's shared look, taken from My Team: bordered boxes with a shaded, small-caps title bar.
// Phones get tight rows and smaller text (so more fits); desktops keep roomier rows and normal text.
// Every tab builds from these so they read the same.

const titleText = {
  fontWeight: 700,
  fontSize: { xs: "0.75rem", sm: "0.78rem" },
  textTransform: "uppercase",
  letterSpacing: "0.04em",
  lineHeight: 1.6,
} as const;
/** Body text size: small on phones, normal on desktops. */
export const bodyText = { xs: "0.8rem", sm: "0.875rem" } as const;

/** The shaded title bar on its own, for content that isn't in a box (like the brackets). */
export function SectionTitle({ title, meta, action }: { title: string; meta?: ReactNode; action?: ReactNode }) {
  return (
    <Stack
      direction="row"
      spacing={1}
      sx={{
        justifyContent: "space-between",
        alignItems: "center",
        px: { xs: 1.5, sm: 2 },
        py: { xs: 0.5, sm: 0.75 },
        bgcolor: "action.hover",
        borderRadius: 1,
        mb: 1,
      }}
    >
      <Typography component="h3" sx={titleText}>
        {title}
      </Typography>
      {meta && (
        <Typography sx={{ fontSize: { xs: "0.75rem", sm: "0.8rem" }, color: "text.secondary" }}>{meta}</Typography>
      )}
      {action}
    </Stack>
  );
}

/**
 * A bordered box with a shaded title bar. `meta` sits at the right of the bar (a total, a hint);
 * `action` is a button there. Put a DenseTable, a list of rows, or a SectionBody inside.
 */
export function Section({
  id,
  title,
  meta,
  action,
  children,
  sx,
}: {
  /** What a "#tab/item" link scrolls to. */
  id?: string;
  title: string;
  meta?: ReactNode;
  action?: ReactNode;
  children: ReactNode;
  sx?: SxProps<Theme>;
}) {
  return (
    <Box
      component="section"
      id={id}
      sx={[
        {
          border: 1,
          borderColor: "divider",
          borderRadius: 1,
          overflow: "hidden",
          "& ul > li:last-of-type": { borderBottom: 0 },
        },
        ...(Array.isArray(sx) ? sx : [sx]),
      ]}
    >
      <Stack
        direction="row"
        spacing={1}
        sx={{
          justifyContent: "space-between",
          alignItems: "center",
          minHeight: { xs: 30, sm: 38 },
          px: { xs: 1.5, sm: 2 },
          py: 0.25,
          bgcolor: "action.hover",
          borderBottom: 1,
          borderColor: "divider",
        }}
      >
        <Typography component="h3" sx={titleText}>
          {title}
        </Typography>
        <Stack direction="row" spacing={1} sx={{ alignItems: "center" }}>
          {meta && (
            <Typography sx={{ fontSize: { xs: "0.75rem", sm: "0.8rem" }, color: "text.secondary" }}>{meta}</Typography>
          )}
          {action}
        </Stack>
      </Stack>
      {children}
    </Box>
  );
}

/** Padded content inside a Section: text, a form, buttons. */
export function SectionBody({ children, sx }: { children: ReactNode; sx?: SxProps<Theme> }) {
  return (
    <Stack
      spacing={1.25}
      sx={[
        { px: { xs: 1.5, sm: 2 }, py: { xs: 1.25, sm: 1.5 }, alignItems: "flex-start" },
        ...(Array.isArray(sx) ? sx : [sx]),
      ]}
    >
      {children}
    </Stack>
  );
}

/** The roster table's look: bold small headings, tight rows, numbers that line up, no border under the last row. */
export function DenseTable({ children, sx }: { children: ReactNode; sx?: SxProps<Theme> }) {
  return (
    <Box sx={{ overflowX: "auto" }}>
      <Table
        size="small"
        sx={[
          {
            "& td, & th": {
              px: 1,
              py: { xs: 0.5, sm: 1 },
              fontSize: bodyText,
              fontVariantNumeric: "tabular-nums",
              whiteSpace: "nowrap",
            },
            "& th": {
              fontWeight: 700,
              fontSize: { xs: "0.75rem", sm: "0.875rem" },
              color: { xs: "text.secondary", sm: "text.primary" },
            },
            "& tbody tr:last-child td": { borderBottom: 0 },
            "& td:first-of-type, & th:first-of-type": { pl: { xs: 1.5, sm: 2 } },
            "& td:last-of-type, & th:last-of-type": { pr: { xs: 1.5, sm: 2 } },
          },
          ...(Array.isArray(sx) ? sx : [sx]),
        ]}
      >
        {children}
      </Table>
    </Box>
  );
}

/** A Section's "nothing here" line. */
export const Empty = ({ children }: { children: ReactNode }) => (
  <Typography color="textSecondary" sx={{ px: { xs: 1.5, sm: 2 }, py: { xs: 1.5, sm: 2 }, fontSize: bodyText }}>
    {children}
  </Typography>
);

/** Small print along the bottom of a Section. */
export const Note = ({ children }: { children: ReactNode }) => (
  <Typography
    color="textSecondary"
    sx={{
      px: { xs: 1.5, sm: 2 },
      py: { xs: 0.75, sm: 1 },
      fontSize: { xs: "0.75rem", sm: "0.8rem" },
      borderTop: 1,
      borderColor: "divider",
    }}
  >
    {children}
  </Typography>
);

/** A one-line explanation above a tab's sections. */
export const Lead = ({ children }: { children: ReactNode }) => (
  <Typography color="textSecondary" sx={{ fontSize: { xs: "0.78rem", sm: "0.875rem" } }}>
    {children}
  </Typography>
);

/** Each position's color: solid in light mode, a tint of itself in dark mode (from the beta color options). */
export const POS_COLORS: Record<string, { light: string; dark: string }> = {
  QB: { light: "#c72c52", dark: "#ff6b8b" },
  RB: { light: "#0b7d69", dark: "#2fd4b0" },
  WR: { light: "#2a6fd6", dark: "#5aa9ff" },
  TE: { light: "#b5530f", dark: "#ffa24c" },
  K: { light: "#7b4fd0", dark: "#c08cff" },
  DEF: { light: "#5f6b78", dark: "#a0aec0" },
};

/**
 * A lineup slot badge colored by the player's position (FLEX takes the color of whoever plays it).
 * Bench and IR, or no player, stay plain.
 */
export function posBadgeSx(pos: string | null | undefined, slot: string): SxProps<Theme> {
  const c = pos && slot !== "BN" && slot !== "IR" ? POS_COLORS[pos] : undefined;
  if (!c)
    return {
      color: "text.secondary",
      borderColor: "divider",
      "&.Mui-disabled": { color: "text.secondary", borderColor: "divider" },
    };
  const light = { backgroundColor: c.light, color: "#fff", borderColor: c.light };
  const dark = { backgroundColor: `${c.dark}24`, color: c.dark, borderColor: `${c.dark}55` };
  return (t: Theme) => ({
    ...light,
    "&:hover": { backgroundColor: c.light, filter: "brightness(1.1)" },
    // A locked player's badge isn't a button any more, but still reads by position: the lock by his name says why.
    "&.Mui-disabled": light,
    ...darkStyles(t, {
      ...dark,
      "&:hover": { backgroundColor: `${c.dark}38` },
      "&.Mui-disabled": dark,
    }),
  });
}

/**
 * The last server error, shown inside a dialog. The page's own error line sits behind an open
 * dialog, so without this a refused action (a trade, a claim, a swap) looked like a dead button.
 * Clears any older error when the dialog opens.
 */
export function DialogError({ sx }: { sx?: SxProps<Theme> }) {
  const { error, clearError } = useBeta();
  useEffect(() => clearError(), [clearError]);
  if (!error) return null;
  return (
    <Alert
      severity="error"
      onClose={clearError}
      sx={[{ width: "100%", py: 0 }, ...(Array.isArray(sx) ? sx : sx ? [sx] : [])]}
    >
      {error}
    </Alert>
  );
}

/** A waiver run's claims: won, lost to a better bid, or failed (and why). */
export const OUTCOME = {
  won: { Icon: CheckCircleIcon, color: "success.main", label: "Won" },
  lost: { Icon: CancelOutlinedIcon, color: "text.secondary", label: "Lost" },
  failed: { Icon: ErrorOutlineIcon, color: "warning.main", label: "Failed" },
} as const;
