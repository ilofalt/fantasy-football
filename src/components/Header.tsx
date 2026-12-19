"use client";

import AppBar from "@mui/material/AppBar";
import Toolbar from "@mui/material/Toolbar";
import Container from "@mui/material/Container";
import Stack from "@mui/material/Stack";
import Link from "@mui/material/Link";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import AccountMenu from "./AccountMenu";
import { useAuth } from "./AuthProvider";
import ColorModeToggle from "./ColorModeToggle";
import FootballIcon from "./FootballIcon";

export default function Header() {
  // The beta is for logged-in managers only, so the switch only shows once you are.
  const { user } = useAuth();
  return (
    <AppBar
      position="static"
      color="inherit"
      elevation={0}
    >
      <Container maxWidth="md">
        {/* One line on phones too, like the beta: once you're logged in, the account links fold into one menu button. */}
        <Toolbar disableGutters sx={{ justifyContent: "space-between", gap: { xs: 1, sm: 1.5 }, flexWrap: user ? "nowrap" : "wrap", rowGap: 0, py: { xs: 0.5, sm: 0 } }}>
          <Link
            href="/"
            underline="none"
            color="text.primary"
            variant="subtitle1"
            sx={{
              fontWeight: 700,
              fontFamily: "var(--font-display), 'Oswald', 'Arial Narrow', Impact, sans-serif",
              fontSize: { xs: "0.95rem", sm: "1.2rem" },
              lineHeight: 1.15,
              letterSpacing: "0.04em",
              textTransform: "uppercase",
              whiteSpace: "nowrap",
              minWidth: 0,
              // Takes the room that's left; below ~11rem the buttons wrap to their own row instead.
              flex: "1 1 11rem",
              display: "inline-flex",
              alignItems: "center",
              gap: 1,
            }}
          >
            <FootballIcon size={26} sx={{ flexShrink: 0 }} />
            {/* Cut short with "…" on narrow phones rather than wrapping to a second line. */}
            <Box component="span" sx={{ overflow: "hidden", textOverflow: "ellipsis", minWidth: 0 }}>
              Live Defined = Live Racist
            </Box>
          </Link>
          <Stack direction="row" spacing={{ xs: 0.75, sm: 3 }} sx={{ alignItems: "center", flexShrink: 0, ml: "auto" }}>
            <Link
              href="https://isaiahofalt.com"
              underline="hover"
              color="text.secondary"
              variant="body2"
              sx={{ display: { xs: "none", sm: "inline" }, "&:hover": { color: "text.primary" } }}
            >
              isaiahofalt.com
            </Link>
            {/* Switch to the Yahoo-replacement beta: its own page, separate from everything on this one. */}
            {user && (
            <Button
              href="/beta.html"
              size="small"
              variant="outlined"
              color="inherit"
              aria-label="Try the Yahoo replacement beta"
              sx={{
                whiteSpace: "nowrap",
                minWidth: 0,
                // Tight on phones, where the title, greeting and buttons share one row.
                px: { xs: 0.75, sm: 1.25 },
                py: { xs: 0, sm: 0.25 },
                fontSize: { xs: "0.7rem", sm: "0.8125rem" },
                lineHeight: { xs: 1.6, sm: 1.75 },
              }}
            >
              Beta
            </Button>
            )}
            <AccountMenu compact links={[{ label: "isaiahofalt.com", href: "https://isaiahofalt.com" }]} />
            <ColorModeToggle />
          </Stack>
        </Toolbar>
      </Container>
    </AppBar>
  );
}
