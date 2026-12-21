import Box from "@mui/material/Box";

/** The league's name in a header: one line on a desktop, two short ones on a phone so none of it is cut off. */
export default function LeagueName() {
  return (
    <Box component="span" sx={{ whiteSpace: "nowrap", fontSize: { xs: "0.85rem", sm: "inherit" }, lineHeight: 1.15 }}>
      Live Defined{" "}
      <Box component="span" sx={{ display: { xs: "block", sm: "inline" } }}>
        = Live Racist
      </Box>
    </Box>
  );
}
