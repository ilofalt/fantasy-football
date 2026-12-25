"use client";

import Box from "@mui/material/Box";
import Card from "@mui/material/Card";
import Container from "@mui/material/Container";
import Typography from "@mui/material/Typography";
import { COMMISSIONER } from "@/content/managers";
import { useAuth } from "@/components/AuthProvider";
import ResetLinks from "./ResetLinks";
import UsageReport from "./UsageReport";

/** The league site's Commissioner tab (in the League menu for the commissioner only): who uses the sites, and password reset links. */
export default function Commissioner() {
  const { user, ready } = useAuth();
  return (
    <Box component="section" id="commissioner" sx={{ pb: { xs: 8, md: 12 } }}>
      <Container maxWidth="md">
        <Typography variant="h5" component="h2" sx={{ fontWeight: 700, mb: 1 }}>
          Commissioner
        </Typography>
        {!ready ? null : user?.manager !== COMMISSIONER ? (
          <Typography color="textSecondary">Only the commissioner can see this page.</Typography>
        ) : (
          <>
            <Typography color="textSecondary" sx={{ mb: 3 }}>
              Who uses the league site and the beta, and how much.
            </Typography>
            <Card variant="outlined" sx={{ p: { xs: 1.5, md: 3 } }}>
              <UsageReport />
            </Card>
            <Typography variant="h6" component="h3" sx={{ fontWeight: 700, mt: 4, mb: 1 }}>
              Password reset links
            </Typography>
            <Card variant="outlined" sx={{ p: { xs: 1.5, md: 3 } }}>
              <ResetLinks />
            </Card>
          </>
        )}
      </Container>
    </Box>
  );
}
