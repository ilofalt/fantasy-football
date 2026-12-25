"use client";

import type { ReactNode } from "react";
import Box from "@mui/material/Box";

// A league site page (src/components) dressed in the beta's look, without changing the page itself:
// the beta's own title row stands in for the page's heading, the page's intro becomes the tab's blurb
// (behind the ⓘ button on phones, like every beta tab), and its cards become the beta's flat boxes
// with a shaded, small-caps title bar (see Section in ./ui). Text, numbers and links are untouched.

const pad = { xs: "12px", sm: "16px" };
const TITLE_ROW = ".MuiStack-root:first-child:has(> h3.MuiTypography-h6:first-child)";

export default function SitePage({ children, showAbout }: { children: ReactNode; showAbout: boolean }) {
  return (
    <Box
      sx={{
        // The page's own wrapper: the beta's container already sets the width and the bottom room.
        "& > section": { pb: 0 },
        "& > section > .MuiContainer-root": { px: 0, maxWidth: "none", position: "relative" },
        // Its heading, alone or in a row with a date or a link, gives way to the beta's title row.
        "& > section > .MuiContainer-root > h2:first-child, & > section > .MuiContainer-root > .MuiStack-root:first-child > h2":
          { display: "none" },
        "& > section > .MuiContainer-root > .MuiStack-root:first-child": { mb: { xs: 1, sm: 1.5 } },
        // A page's copy-link button on its own goes up beside the week in the title row, not on a line by itself.
        "& > section > .MuiContainer-root > .MuiStack-root:first-child:has(> h2:first-child + .MuiIconButton-root:last-child)":
          { position: "absolute", top: { xs: -33, sm: -43 }, right: 64, mb: 0 },
        "& > section > .MuiContainer-root > .MuiStack-root:first-child > *": { m: 0 },
        // Its intro reads like a beta tab's blurb.
        "& > section > .MuiContainer-root > :first-child + p.MuiTypography-root": {
          fontSize: { xs: "0.8rem", sm: "1rem" },
          mb: { xs: 1, sm: 3 },
          display: { xs: showAbout ? "block" : "none", sm: "block" },
        },
        // Cards become the beta's boxes: square-ish, flat, tight padding.
        "& .MuiCard-root": {
          borderRadius: 1,
          boxShadow: "none",
          p: `${pad.xs} !important`,
          "@media (min-width: 600px)": { p: `${pad.sm} !important` },
        },
        // A card that is one big button pads the button instead.
        "& .MuiCard-root:has(> .MuiCardActionArea-root)": { p: "0 !important" },
        "& .MuiCard-root > .MuiCardActionArea-root": { p: pad },
        // A card's title row (a heading first, maybe a link after it) becomes the shaded bar across its top.
        [`& .MuiCard-root > ${TITLE_ROW}, & .MuiCard-root > h3.MuiTypography-h6:first-child`]: {
          mx: { xs: "-12px", sm: "-16px" },
          mt: { xs: "-12px", sm: "-16px" },
          mb: { xs: "8px", sm: "12px" },
          px: pad,
          py: { xs: 0.5, sm: 0.75 },
          minHeight: { xs: 30, sm: 38 },
          display: "flex",
          alignItems: "center",
          bgcolor: "action.hover",
          borderBottom: 1,
          borderColor: "divider",
        },
        [`& .MuiCard-root > ${TITLE_ROW} > h3, & .MuiCard-root > h3.MuiTypography-h6:first-child`]: {
          fontWeight: 700,
          fontSize: { xs: "0.75rem", sm: "0.78rem" },
          textTransform: "uppercase",
          letterSpacing: "0.04em",
          lineHeight: 1.6,
        },
        [`& .MuiCard-root > ${TITLE_ROW} .MuiIconButton-root`]: { my: -0.5 },
        // Story and trade headlines sized for a phone.
        "& article h3.MuiTypography-h4, & article h3.MuiTypography-h5": { fontSize: { xs: "1.25rem", sm: "1.6rem" } },
        // Smaller body text on phones, as on the beta's own tabs.
        "& .MuiTypography-body1": { fontSize: { xs: "0.875rem", sm: "1rem" } },
      }}
    >
      {children}
    </Box>
  );
}
