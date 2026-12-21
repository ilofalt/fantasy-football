import BetaApp from "@/components/beta/BetaApp";
import Footer from "@/components/Footer";

// The league site: the beta's look and pages, showing the real Yahoo league (read-only).
export default function Home() {
  return (
    <>
      <main>
        <BetaApp league />
      </main>
      <Footer />
    </>
  );
}
