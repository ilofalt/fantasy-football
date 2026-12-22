"use client";

import { useCallback, useEffect, useState } from "react";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Stack from "@mui/material/Stack";
import Table from "@mui/material/Table";
import TableBody from "@mui/material/TableBody";
import TableCell from "@mui/material/TableCell";
import TableHead from "@mui/material/TableHead";
import TableRow from "@mui/material/TableRow";
import Typography from "@mui/material/Typography";
import { fetchUsage } from "@/lib/usage/client";
import type { UsageReport as Report, UsageRow } from "@/lib/usage/types";

// Who has access to the league site and the beta, and how much each manager uses them, all time and
// today. Shown on the Commissioner tab of both sites.

/** "45 min", "2 h 5 min". */
function duration(min: number) {
  if (min < 60) return `${min} min`;
  const h = Math.floor(min / 60);
  return `${h} h${min % 60 ? ` ${min % 60} min` : ""}`;
}

function ago(ms: number | null, now: number, timeZone: string) {
  if (!ms) return "–";
  const min = Math.round((now - ms) / 60_000);
  if (min < 2) return "just now";
  if (min < 60) return `${min} min ago`;
  if (min < 24 * 60) return `${Math.round(min / 60)} h ago`;
  return new Date(ms).toLocaleDateString([], { month: "short", day: "numeric", timeZone });
}

const dayLabel = (day: string) =>
  new Date(`${day}T12:00:00Z`).toLocaleDateString([], {
    month: "short",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  });

const cell = { px: { xs: 0.75, sm: 1.5 }, py: 0.75, fontSize: { xs: "0.8rem", sm: "0.875rem" } } as const;

function Two({ top, bottom }: { top: string; bottom: string }) {
  return (
    <>
      <Box component="span" sx={{ display: "block", fontVariantNumeric: "tabular-nums" }}>
        {top}
      </Box>
      <Box component="span" sx={{ display: "block", color: "text.secondary", fontVariantNumeric: "tabular-nums" }}>
        {bottom}
      </Box>
    </>
  );
}

function SiteTable({ rows, now, timeZone, label }: { rows: UsageRow[]; now: number; timeZone: string; label: string }) {
  if (!rows.length) return <Typography color="text.secondary">Nobody yet.</Typography>;
  return (
    <Box sx={{ overflowX: "auto" }}>
      <Table size="small" aria-label={label}>
        <TableHead>
          <TableRow>
            <TableCell sx={cell}>Manager</TableCell>
            <TableCell sx={cell} align="right">
              Today
            </TableCell>
            <TableCell sx={cell} align="right">
              All time
            </TableCell>
            <TableCell sx={cell} align="right">
              Last seen
            </TableCell>
          </TableRow>
        </TableHead>
        <TableBody>
          {rows.map((r) => (
            <TableRow key={r.manager || "guest"}>
              <TableCell sx={{ ...cell, fontWeight: 600 }}>
                {r.manager || (
                  <Box component="span" sx={{ fontStyle: "italic", fontWeight: 400 }}>
                    Not logged in
                  </Box>
                )}
              </TableCell>
              <TableCell sx={cell} align="right">
                {r.todayVisits || r.todayMinutes ? (
                  <Two
                    top={`${r.todayVisits} ${r.todayVisits === 1 ? "visit" : "visits"}`}
                    bottom={duration(r.todayMinutes)}
                  />
                ) : (
                  "–"
                )}
              </TableCell>
              <TableCell sx={cell} align="right">
                <Two
                  top={`${r.visits} ${r.visits === 1 ? "visit" : "visits"} · ${r.days} ${r.days === 1 ? "day" : "days"}`}
                  bottom={duration(r.minutes)}
                />
              </TableCell>
              <TableCell sx={cell} align="right">
                {ago(r.lastSeen, now, timeZone)}
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </Box>
  );
}

function Heading({ children }: { children: React.ReactNode }) {
  return (
    <Typography variant="subtitle1" component="h3" sx={{ fontWeight: 700, mt: 2.5, mb: 0.5 }}>
      {children}
    </Typography>
  );
}

/** `second`: also Second Season's use (on its own Commissioner page). */
export default function UsageReport({ second = false }: { second?: boolean }) {
  const [report, setReport] = useState<Report | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [now, setNow] = useState(() => Date.now());

  const load = useCallback(() => {
    fetchUsage().then((res) => {
      setNow(Date.now());
      if (res.error !== undefined) setError(res.error);
      else {
        setError(null);
        setReport(res.report);
      }
    });
  }, []);
  useEffect(load, [load]);

  if (error) return <Typography color="error">{error}</Typography>;
  if (!report) return <Typography color="text.secondary">Loading…</Typography>;

  const { accounts, timeZone } = report;
  const withAccount = accounts.filter((a) => a.hasAccount);
  const noAccount = accounts.filter((a) => !a.hasAccount).map((a) => a.manager);
  const usedBeta = new Set(report.beta.map((r) => r.manager));
  const neverBeta = withAccount.filter((a) => !usedBeta.has(a.manager)).map((a) => a.manager);
  const usedMain = new Set(report.main.map((r) => r.manager));
  const neverMain = withAccount.filter((a) => !usedMain.has(a.manager)).map((a) => a.manager);

  return (
    <Box sx={{ width: "100%" }}>
      <Stack direction="row" spacing={1} sx={{ alignItems: "baseline", justifyContent: "space-between" }}>
        <Typography variant="body2" color="text.secondary">
          {report.since ? `Counting since ${dayLabel(report.since)}.` : "Nothing counted yet."} Today is{" "}
          {dayLabel(report.today)} (Mountain time). A visit is a page load; time is minutes with a page open and on
          screen.
        </Typography>
        <Button size="small" onClick={load} sx={{ flexShrink: 0 }}>
          Refresh
        </Button>
      </Stack>

      <Heading>Accounts</Heading>
      <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>
        {withAccount.length} of {accounts.length} managers have an account.
        {noAccount.length ? ` No account: ${noAccount.join(", ")}.` : ""}
      </Typography>
      <Box sx={{ overflowX: "auto" }}>
        <Table size="small" aria-label="Accounts">
          <TableHead>
            <TableRow>
              <TableCell sx={cell}>Manager</TableCell>
              <TableCell sx={cell} align="right">
                Last login
              </TableCell>
              <TableCell sx={cell} align="right">
                Logged in on
              </TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {withAccount.map((a) => (
              <TableRow key={a.manager}>
                <TableCell sx={{ ...cell, fontWeight: 600 }}>{a.manager}</TableCell>
                <TableCell sx={cell} align="right">
                  {ago(a.lastLogin, now, timeZone)}
                </TableCell>
                <TableCell sx={cell} align="right">
                  {a.loggedIn ? `${a.loggedIn} ${a.loggedIn === 1 ? "device" : "devices"}` : "logged out"}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </Box>

      <Heading>League site</Heading>
      <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>
        Open to anyone with the link; an account adds the SportsBook, Suggestion Box and votes. Visits without logging
        in can&apos;t be told apart, so they&apos;re one row.
        {neverMain.length ? ` Has an account but hasn't visited logged in: ${neverMain.join(", ")}.` : ""}
      </Typography>
      <SiteTable rows={report.main} now={now} timeZone={timeZone} label="League site usage" />

      <Heading>Beta</Heading>
      <Typography variant="body2" color="text.secondary" sx={{ mb: 1 }}>
        Any manager with an account can open it ({withAccount.length}).
        {neverBeta.length ? ` Hasn't opened it: ${neverBeta.join(", ")}.` : ""}
      </Typography>
      <SiteTable rows={report.beta} now={now} timeZone={timeZone} label="Beta usage" />

      {second && (
        <>
          <Heading>Second Season</Heading>
          <SiteTable rows={report.ss ?? []} now={now} timeZone={timeZone} label="Second Season usage" />
        </>
      )}
    </Box>
  );
}
