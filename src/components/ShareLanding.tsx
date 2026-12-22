"use client";

import { useLayoutEffect } from "react";

/**
 * On a share page (/s/<tab>/<item>.html), turns the address into the site's own link to the
 * item ("/#news/week-15-recap") before the site reads it, so it opens there and its links,
 * tabs and refresh work as on the home page. No new page loads.
 */
export default function ShareLanding({ hash }: { hash: string }) {
  useLayoutEffect(() => {
    window.history.replaceState(window.history.state, "", `/${window.location.search}${hash}`);
  }, [hash]);
  return null;
}
