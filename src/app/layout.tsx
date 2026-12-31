import type { Metadata, Viewport } from "next";
import { Oswald, Roboto } from "next/font/google";
import InitColorSchemeScript from "@mui/material/InitColorSchemeScript";
import AppUpdate from "@/components/AppUpdate";
import AuthProvider from "@/components/AuthProvider";
import PrefsProvider from "@/components/PrefsProvider";
import PasswordReset from "@/components/PasswordReset";
import InstallPrompt from "@/components/InstallPrompt";
import MomentFx from "@/components/MomentFx";
import NotificationSound from "@/components/NotificationSound";
import ThemeRegistry from "@/components/ThemeRegistry";
import RecapProvider from "@/components/WeeklyRecap";
import "./globals.css";

const roboto = Roboto({
  subsets: ["latin"],
  weight: ["300", "400", "500", "700"],
  variable: "--font-roboto",
});

// Condensed athletic face for headings, tabs, and the scoreboard-style hero.
const oswald = Oswald({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-display",
});

const title = "Fantasy Football — Isaiah Ofalt";
const description = "Fantasy football league hub by Isaiah Ofalt.";

export const metadata: Metadata = {
  metadataBase: new URL("https://ff.isaiahofalt.com"),
  title,
  description,
  applicationName: "Live Defined = Live Racist",
  // Lets iPhones add the site to the Home Screen as a full-screen app. The title is the name under its icon:
  // short, like the manifest's short_name, so the phone doesn't cut it off.
  appleWebApp: {
    capable: true,
    title: "Live Racist",
    // "default" keeps the page below the status bar. ("black-translucent" draws
    // under it, which hid the sticky tabs and popup close buttons behind the clock.)
    statusBarStyle: "default",
  },
  openGraph: {
    title,
    description,
    url: "https://ff.isaiahofalt.com",
    siteName: "Fantasy Football",
    type: "website",
    // Explicit preview image so link unfurlers don't pick a photo off the page.
    images: [{ url: "/og-image.png", width: 1200, height: 630, alt: "Fantasy Football" }],
  },
  twitter: {
    card: "summary_large_image",
    title,
    description,
    images: ["/og-image.png"],
  },
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#1b6e3a" },
    { media: "(prefers-color-scheme: dark)", color: "#07100b" },
  ],
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={`${roboto.variable} ${oswald.variable}`} suppressHydrationWarning>
      <body>
        <InitColorSchemeScript />
        <ThemeRegistry>
          <AuthProvider>
            <PrefsProvider>
              <RecapProvider>{children}</RecapProvider>
            </PrefsProvider>
            <InstallPrompt />
            <PasswordReset />
            <NotificationSound />
            <MomentFx />
            <AppUpdate />
          </AuthProvider>
        </ThemeRegistry>
      </body>
    </html>
  );
}
