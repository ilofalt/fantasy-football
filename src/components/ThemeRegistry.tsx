"use client";

import { AppRouterCacheProvider } from "@mui/material-nextjs/v14-appRouter";
import { ThemeProvider } from "@mui/material/styles";
import CssBaseline from "@mui/material/CssBaseline";
import { usePathname } from "next/navigation";
import theme, { betaTheme } from "@/theme";

export default function ThemeRegistry({
  children,
}: {
  children: React.ReactNode;
}) {
  // The beta has its own colors; the rest of the site keeps the game-day palette.
  const beta = /^\/beta(\.html)?\/?$/.test(usePathname() ?? "");
  return (
    <AppRouterCacheProvider options={{ key: "mui" }}>
      <ThemeProvider theme={beta ? betaTheme : theme} defaultMode="system">
        <CssBaseline />
        {children}
      </ThemeProvider>
    </AppRouterCacheProvider>
  );
}
