import Avatar from "@mui/material/Avatar";
import type { SxProps, Theme } from "@mui/material/styles";
import { teamImage } from "@/content/teamImages";

/** A manager's custom photo, else `logo` (their Yahoo team logo), else their initial. */
export default function ManagerAvatar({
  name,
  size = 40,
  logo,
  sx,
}: {
  name: string;
  size?: number;
  logo?: string;
  sx?: SxProps<Theme>;
}) {
  return (
    <Avatar
      src={teamImage(name, logo) ?? undefined}
      alt={name}
      sx={[
        { width: size, height: size, fontSize: size * 0.42, fontWeight: 700, bgcolor: "primary.main" },
        ...(Array.isArray(sx) ? sx : [sx]),
      ]}
    >
      {name.charAt(0).toUpperCase()}
    </Avatar>
  );
}
