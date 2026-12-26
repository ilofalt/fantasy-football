"use client";

import { createContext, useContext } from "react";
import Box from "@mui/material/Box";
import Dialog, { type DialogProps } from "@mui/material/Dialog";
import SwipeableDrawer from "@mui/material/SwipeableDrawer";
import type { SxProps, Theme } from "@mui/material/styles";
import { useTheme } from "@mui/material/styles";
import useMediaQuery from "@mui/material/useMediaQuery";

type Props = Pick<DialogProps, "open" | "maxWidth" | "fullWidth" | "children"> & {
  onClose: () => void;
  "aria-labelledby"?: string;
  /** Its name for a screen reader, when no heading in it says so. */
  "aria-label"?: string;
  /** Extra styles for the dialog's paper on desktop and the sheet's paper on phones. */
  paperSx?: SxProps<Theme>;
};

const noop = () => {};

/**
 * Room a panel takes on the right of the screen (the player card on desktop), in px. A window open
 * under it moves left to make room, and lets the panel take focus.
 */
export const SideRoom = createContext(0);

/**
 * A popup that's a normal centered dialog on a computer and a bottom sheet on
 * a phone: it slides up from the bottom, has a grab handle, and closes with a
 * swipe down (or a tap outside), like a native iPhone sheet.
 */
export default function ResponsiveDialog({ open, onClose, maxWidth, fullWidth, children, paperSx, ...rest }: Props) {
  const theme = useTheme();
  const phone = useMediaQuery(theme.breakpoints.down("sm"), { noSsr: true });
  const room = useContext(SideRoom);

  if (!phone) {
    return (
      <Dialog
        open={open}
        onClose={onClose}
        maxWidth={maxWidth}
        fullWidth={fullWidth}
        aria-labelledby={rest["aria-labelledby"]}
        aria-label={rest["aria-label"]}
        slotProps={paperSx ? { paper: { sx: paperSx } } : undefined}
        disableEnforceFocus={room > 0}
        sx={{
          "& .MuiDialog-container": { pr: `${room}px`, transition: theme.transitions.create("padding-right") },
        }}
      >
        {children}
      </Dialog>
    );
  }

  return (
    <SwipeableDrawer
      anchor="bottom"
      open={open}
      onClose={onClose}
      onOpen={noop}
      disableSwipeToOpen
      disableDiscovery
      slotProps={{
        paper: {
          role: "dialog",
          "aria-modal": true,
          "aria-labelledby": rest["aria-labelledby"],
          "aria-label": rest["aria-label"],
          sx: [
            {
              borderTopLeftRadius: 16,
              borderTopRightRadius: 16,
              maxHeight: "calc(100dvh - 32px)",
              display: "flex",
              flexDirection: "column",
              overflow: "hidden",
              pb: "env(safe-area-inset-bottom)",
              backgroundImage: "none",
            },
            ...(Array.isArray(paperSx) ? paperSx : paperSx ? [paperSx] : []),
            // On top of the phone's keyboard, not behind it, and no taller than what's left (useKeyboard).
            {
              "[data-keyboard] &": {
                bottom: "var(--keyboard)",
                maxHeight: "calc(var(--visible) - 8px)",
                pb: 0,
              },
            },
          ],
        },
      }}
    >
      {/* Grab handle: drag the sheet down to close it. */}
      <Box aria-hidden sx={{ flexShrink: 0, display: "flex", justifyContent: "center", pt: 1, pb: 0.5 }}>
        <Box sx={{ width: 36, height: 5, borderRadius: 3, bgcolor: "text.disabled", opacity: 0.6 }} />
      </Box>
      <Box
        sx={{
          position: "relative",
          flex: 1,
          minHeight: 0,
          display: "flex",
          flexDirection: "column",
          overflowY: "auto",
          WebkitOverflowScrolling: "touch",
        }}
      >
        {children}
      </Box>
    </SwipeableDrawer>
  );
}
