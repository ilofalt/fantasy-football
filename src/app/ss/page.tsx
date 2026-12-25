import type { Metadata } from "next";
import BetaApp from "@/components/beta/BetaApp";

export const metadata: Metadata = {
  title: "Second Season — Live Defined = Live Racist",
  description: "The league's game over the NFL playoffs. Separate from Yahoo.",
  robots: { index: false },
};

// Second Season (src/lib/beta/second.ts): the beta's app over its own league, so changes to the look carry over.
export default function SecondSeasonPage() {
  return <BetaApp second />;
}
