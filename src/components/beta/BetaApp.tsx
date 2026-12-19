"use client";

import { useEffect, useState } from "react";
import Alert from "@mui/material/Alert";
import AppBar from "@mui/material/AppBar";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Chip from "@mui/material/Chip";
import Container from "@mui/material/Container";
import LinearProgress from "@mui/material/LinearProgress";
import Link from "@mui/material/Link";
import Stack from "@mui/material/Stack";
import Tab from "@mui/material/Tab";
import Tabs from "@mui/material/Tabs";
import Toolbar from "@mui/material/Toolbar";
import Typography from "@mui/material/Typography";
import AccountMenu from "@/components/AccountMenu";
import { useAuth } from "@/components/AuthProvider";
import ColorModeToggle from "@/components/ColorModeToggle";
import FootballIcon from "@/components/FootballIcon";
import BetaProvider, { useBeta } from "./BetaContext";
import CommissionerPanel from "./CommissionerPanel";
import LeaguePanel from "./LeaguePanel";
import MarketPanels from "./MarketPanels";
import TeamPanel from "./TeamPanel";
import TradesPanel from "./TradesPanel";

const TABS = [
  { id: "team", label: "My Team" },
  { id: "players", label: "Players" },
  { id: "waivers", label: "Waivers" },
  { id: "trades", label: "Trades" },
  { id: "league", label: "League" },
  { id: "commissioner", label: "Commissioner" },
] as const;
type TabId = (typeof TABS)[number]["id"];

function Body() {
  const { me, commissioner, state, loaded, error, clearError, busy } = useBeta();
  const { ready, openLogin } = useAuth();
  const [tab, setTab] = useState<TabId>("team");

  useEffect(() => {
    const sync = () => {
      const id = window.location.hash.slice(1) as TabId;
      if (TABS.some((t) => t.id === id)) setTab(id);
    };
    sync();
    window.addEventListener("hashchange", sync);
    return () => window.removeEventListener("hashchange", sync);
  }, []);

  const tabs = TABS.filter((t) => t.id !== "commissioner" || commissioner);

  return (
    <Container maxWidth="md" sx={{ py: 2 }}>
      <Alert severity="info" icon={false} sx={{ mb: 2 }}>
        <strong>Beta test.</strong> This is a separate trial of a Yahoo replacement. Nothing you do here changes the
        lineups, waivers or trades on Yahoo or on the league site&apos;s other pages.
      </Alert>

      {!ready || !loaded ? (
        <LinearProgress />
      ) : !me ? (
        <Stack spacing={2} sx={{ alignItems: "flex-start", py: 4 }}>
          <Typography variant="h5" component="h1">
            Log in to try the beta
          </Typography>
          <Typography color="text.secondary">Use the same account as the rest of the league site.</Typography>
          <Button variant="contained" onClick={openLogin}>
            Log in
          </Button>
        </Stack>
      ) : (
        <>
          {busy && <LinearProgress sx={{ mb: 1 }} />}
          {error && (
            <Alert severity="error" onClose={clearError} sx={{ mb: 2 }}>
              {error}
            </Alert>
          )}
          {!state && !commissioner ? (
            <Alert severity="warning">The beta hasn&apos;t been started yet. The commissioner has to start it first.</Alert>
          ) : (
            <>
              <Tabs
                value={state ? tab : "commissioner"}
                onChange={(_, v: TabId) => {
                  setTab(v);
                  window.history.replaceState(null, "", `#${v}`);
                }}
                variant="scrollable"
                scrollButtons="auto"
                sx={{ mb: 2, borderBottom: 1, borderColor: "divider" }}
              >
                {(state ? tabs : tabs.filter((t) => t.id === "commissioner")).map((t) => (
                  <Tab key={t.id} value={t.id} label={t.label} />
                ))}
              </Tabs>
              {state && tab === "team" && <TeamPanel />}
              {state && (tab === "players" || tab === "waivers") && <MarketPanels mode={tab} />}
              {state && tab === "trades" && <TradesPanel />}
              {state && tab === "league" && <LeaguePanel />}
              {(tab === "commissioner" || !state) && commissioner && <CommissionerPanel />}
            </>
          )}
        </>
      )}
    </Container>
  );
}

export default function BetaApp() {
  return (
    <BetaProvider>
      <AppBar position="static" color="inherit" elevation={0}>
        <Container maxWidth="md">
          <Toolbar disableGutters sx={{ justifyContent: "space-between", gap: 1.5 }}>
            <Stack direction="row" spacing={1} sx={{ alignItems: "center", minWidth: 0 }}>
              <FootballIcon size={26} sx={{ flexShrink: 0 }} />
              <Typography
                component="h1"
                sx={{
                  fontWeight: 700,
                  fontFamily: "var(--font-display), 'Oswald', 'Arial Narrow', Impact, sans-serif",
                  fontSize: { xs: "0.95rem", sm: "1.2rem" },
                  letterSpacing: "0.04em",
                  textTransform: "uppercase",
                  lineHeight: 1.15,
                }}
              >
                League Platform
              </Typography>
              <Chip label="Beta" size="small" color="warning" />
            </Stack>
            <Stack direction="row" spacing={{ xs: 1, sm: 2 }} sx={{ alignItems: "center", flexShrink: 0 }}>
              <Link href="/" underline="hover" color="text.secondary" variant="body2">
                ← League site
              </Link>
              <AccountMenu />
              <ColorModeToggle />
            </Stack>
          </Toolbar>
        </Container>
      </AppBar>
      <Box component="main">
        <Body />
      </Box>
    </BetaProvider>
  );
}
