import type { Metadata } from "next";
import BetaApp from "@/preview/components/beta/BetaApp";

export const metadata: Metadata = {
  title: "Yahoo replacement beta — Live Defined = Live Racist",
  description: "A test version of the league's own fantasy platform. Separate from Yahoo.",
  robots: { index: false },
};

export default function BetaPage() {
  return <BetaApp />;
}
