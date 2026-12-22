"use client";

import { cloneElement, type ReactElement } from "react";
import Box from "@mui/material/Box";
import Tooltip from "@mui/material/Tooltip";
import type { SxProps, Theme } from "@mui/material/styles";
import { useBeta } from "./BetaContext";

export const YAHOO_TIP = "Make your changes for the league on Yahoo. Test out the beta to see how it works.";

/**
 * A control that changes the league (a lineup, an add, a trade). In the beta it's left exactly as it is.
 * On the league site it's greyed out, and hovering or tapping it says to use Yahoo. `plain` is for something
 * that also has to be read there (a lineup slot): it keeps its color and only gets the message.
 */
export default function YahooLock({
  children,
  plain = false,
  sx,
}: {
  children: ReactElement<{ disabled?: boolean }>;
  plain?: boolean;
  sx?: SxProps<Theme>;
}) {
  const { league } = useBeta();
  if (!league) return children;
  return (
    <Tooltip title={YAHOO_TIP} enterTouchDelay={0} leaveTouchDelay={5000}>
      {/* A disabled button gets no hover or taps of its own, so the wrapper takes them. */}
      <Box
        component="span"
        tabIndex={0}
        role="note"
        aria-label={YAHOO_TIP}
        onClick={(e) => e.stopPropagation()}
        sx={[
          {
            display: "inline-flex",
            cursor: "not-allowed",
            flexShrink: 0,
            borderRadius: 1,
            "& > *": { pointerEvents: "none" },
          },
          ...(Array.isArray(sx) ? sx : [sx]),
        ]}
      >
        {plain ? children : cloneElement(children, { disabled: true })}
      </Box>
    </Tooltip>
  );
}
