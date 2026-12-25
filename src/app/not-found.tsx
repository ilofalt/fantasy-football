import NotFound from "next/dist/client/components/builtin/not-found";
import SiteShell from "@/components/SiteShell";

// Next's own 404 page, in the site's colors: the root layout has no theme of its own.
export default function NotFoundPage() {
  return (
    <SiteShell>
      <NotFound />
    </SiteShell>
  );
}
