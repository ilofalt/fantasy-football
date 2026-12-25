import AuthProvider from "@/components/AuthProvider";
import PrefsProvider from "@/components/PrefsProvider";
import PasswordReset from "@/preview/components/PasswordReset";
import InstallPrompt from "@/preview/components/InstallPrompt";
import NotificationSound from "@/components/NotificationSound";
import ThemeRegistry from "@/preview/components/ThemeRegistry";
import RecapProvider from "@/preview/components/WeeklyRecap";

/** SiteShell for the beta, with the new look being tried out there. */
export default function BetaShell({ children }: { children: React.ReactNode }) {
  return (
    <ThemeRegistry>
      <AuthProvider>
        <PrefsProvider>
          <RecapProvider>{children}</RecapProvider>
        </PrefsProvider>
        <InstallPrompt />
        <NotificationSound />
        <PasswordReset />
      </AuthProvider>
    </ThemeRegistry>
  );
}
