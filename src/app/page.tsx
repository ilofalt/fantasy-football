import Header from "@/components/Header";
import LeagueTabs from "@/components/LeagueTabs";
import Footer from "@/components/Footer";

export default function Home() {
  return (
    <>
      <main>
        <LeagueTabs header={<Header />} />
      </main>
      <Footer />
    </>
  );
}
