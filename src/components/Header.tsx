"use client";

import AppBar from "@mui/material/AppBar";
import Toolbar from "@mui/material/Toolbar";
import Container from "@mui/material/Container";
import Stack from "@mui/material/Stack";
import Link from "@mui/material/Link";
import Button from "@mui/material/Button";
import AccountMenu from "./AccountMenu";
import ColorModeToggle from "./ColorModeToggle";
import FootballIcon from "./FootballIcon";

export default function Header() {
  return (
    <AppBar
      position="static"
      color="inherit"
      elevation={0}
    >
      <Container maxWidth="md">
        <Toolbar disableGutters sx={{ justifyContent: "space-between", gap: 1.5 }}>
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
              // On a phone the league name can take two lines so the greeting and buttons fit.
              whiteSpace: { xs: "normal", sm: "nowrap" },
              minWidth: 0,
              display: "inline-flex",
              alignItems: "center",
              gap: 1,
            }}
          >
            <FootballIcon size={26} sx={{ flexShrink: 0 }} />
            Live Defined = Live Racist
          </Link>
          <Stack direction="row" spacing={{ xs: 1, sm: 3 }} sx={{ alignItems: "center", flexShrink: 0 }}>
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
            <Button
              href="/beta.html"
              size="small"
              variant="outlined"
              color="inherit"
              aria-label="Try the Yahoo replacement beta"
              sx={{ whiteSpace: "nowrap", minWidth: 0 }}
            >
              Beta
            </Button>
            <AccountMenu />
            <ColorModeToggle />
          </Stack>
        </Toolbar>
      </Container>
    </AppBar>
  );
}
