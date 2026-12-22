import BetaApp from "@/components/beta/BetaApp";
import Footer from "@/components/Footer";

// The league site: the beta's look and pages, showing the real Yahoo league (read-only).
// The home page, and every share page (src/app/s), which opens it at one item.
export default function LeagueSite() {
  return (
    <>
      <main>
        <BetaApp league />
      </main>
      <Footer />
    </>
  );
}
