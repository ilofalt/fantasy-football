import AuthProvider from "@/components/AuthProvider";
import PrefsProvider from "@/components/PrefsProvider";
import PasswordReset from "@/components/PasswordReset";
import InstallPrompt from "@/components/InstallPrompt";
import NotificationSound from "@/components/NotificationSound";
import ThemeRegistry from "@/components/ThemeRegistry";
import RecapProvider from "@/components/WeeklyRecap";

/** The theme, login and pop-ups around the league site and Second Season. The beta has its own (src/preview). */
export default function SiteShell({ children }: { children: React.ReactNode }) {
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
