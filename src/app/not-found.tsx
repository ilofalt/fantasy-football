import type { Metadata } from "next";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Typography from "@mui/material/Typography";
import FootballIcon from "@/components/FootballIcon";

export const metadata: Metadata = { title: "Page not found — Live Defined = Live Racist" };

/** A bad link (404.html). */
export default function NotFound() {
  return (
    <Box
      component="main"
      sx={{
        minHeight: "100dvh",
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        gap: 2,
        px: 3,
        textAlign: "center",
      }}
    >
      <FootballIcon size={72} />
      <Typography variant="h3" component="h1">
        Incomplete pass
      </Typography>
      <Typography color="textSecondary" sx={{ maxWidth: 360 }}>
        There&apos;s no page at this link. It may be old, or missing a letter.
      </Typography>
      <Button href="/" variant="contained" size="large">
        Go to the league site
      </Button>
    </Box>
  );
}
