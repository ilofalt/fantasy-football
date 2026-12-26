"use client";

import Box from "@mui/material/Box";
import Table from "@mui/material/Table";
import TableBody from "@mui/material/TableBody";
import TableCell from "@mui/material/TableCell";
import TableHead from "@mui/material/TableHead";
import TableRow from "@mui/material/TableRow";
import Typography from "@mui/material/Typography";
import StatsPoints from "@/components/beta/StatsPopover";
import type { ProfileTable } from "@/lib/beta/client";

/**
 * One of a player's tables from ESPN (game log, a season's stats), shared by the beta's player card and the
 * league site's. With `who`, a game log week's points open his stat line that week, the same popup as on
 * his points in My Team and the matchups.
 */
export default function PlayerStatTable({
  t,
  who,
}: {
  t: ProfileTable;
  who?: { name: string; pos: string; team: string };
}) {
  return (
    <Box sx={{ overflowX: "auto", mb: 2 }}>
      <Typography variant="subtitle2" sx={{ mb: 0.5 }}>
        {t.title}
      </Typography>
      <Table size="small" sx={{ "& td, & th": { whiteSpace: "nowrap", px: 1, fontVariantNumeric: "tabular-nums" } }}>
        <TableHead>
          <TableRow>
            {t.labels.map((l, i) => (
              <TableCell key={`${l}-${i}`} align={i === 0 ? "left" : "right"} sx={{ fontWeight: 700 }}>
                {l}
              </TableCell>
            ))}
          </TableRow>
        </TableHead>
        <TableBody>
          {t.rows.map((r) => (
            <TableRow key={r.key}>
              {r.cells.map((c, i) => (
                <TableCell
                  key={i}
                  align={i === 0 ? "left" : "right"}
                  sx={t.labels[i] === "FPTS" ? { fontWeight: 700, color: "primary.main" } : undefined}
                >
                  {t.labels[i] === "FPTS" && who && r.stats && Number.isFinite(Number(c)) ? (
                    <StatsPoints points={Number(c)} stats={{ ...who, ...r.stats }}>
                      {c}
                    </StatsPoints>
                  ) : (
                    c
                  )}
                </TableCell>
              ))}
            </TableRow>
          ))}
        </TableBody>
      </Table>
      {t.note && (
        <Typography variant="caption" color="textSecondary" sx={{ display: "block", mt: 0.5 }}>
          {t.note}
        </Typography>
      )}
    </Box>
  );
}
