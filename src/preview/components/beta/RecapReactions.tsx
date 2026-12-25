"use client";

import { createPortal } from "react-dom";
import { useRecap } from "@/preview/components/WeeklyRecap";
import { useBeta } from "./BetaContext";
import { ReactButton } from "./Chat";

/**
 * The React button inside the weekly recap. The recap sits outside the league's pages, so this puts the
 * button in the spot the recap leaves for it. Not in Second Season, which has a chat of its own.
 */
export default function RecapReactions() {
  const { week, showing, slot } = useRecap();
  const { second } = useBeta();
  if (second || !showing || !slot) return null;
  return createPortal(<ReactButton key={showing} outlined target={{ kind: "recap", week, manager: showing }} />, slot);
}
