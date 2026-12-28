<!-- BEGIN:nextjs-agent-rules -->

# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

# Versions and release notes

These rules are for every session, on any computer. The notes are in `src/content/releaseNotes.ts`; the app shows them under League → League office → Release Notes and in a pop-up when a manager opens it.

**When:** every push to `main` that changes how the app looks or works gets a release, in the same push. Weekly updates (scores, recaps, news, trading cards) and changes nobody using the app would notice (tests, refactors, docs) don't.

**Which list:** `leagueReleases` is the league site and the beta (shown as "v1.4.0"); `secondReleases` is Second Season (shown as "SS v1.4.0"). Each counts on its own. A change to both gets a release in both. On the shared list, mark a note `only: "Beta"` or `only: "League site"` if it's on just one of them.

**Number:** major.minor.fix, always all three. Fetch `origin/main` first, since another session may have released since, then go up from the newest release on that list:

- **Anything under New features or Minor changes:** add 1 to the minor and set the third number to 0 (1.0.4 is followed by 1.1.0, and 1.9.0 by 1.10.0, not 2.0.0).
- **Only bug fixes:** add 1 to the third number (1.0.0 is followed by 1.0.1). Bug fixes never raise the minor, however many there are.
- **Major:** only when Isaiah says so.

**Entry:** a new release at the TOP of its list, with today's date (Mountain time). Never add to or renumber one that's already on `main`: whoever closed it wouldn't see the change. Fix a mistake in the wording freely.

**One push, one release:** everything that goes to `main` in the same push shares one release per list. If the newest release on a list is committed but not on `origin/main` yet, add your notes to it instead of starting another.

**Sections**, always in this order; leave one empty (`[]`) if there's nothing for it:

1. `features` (New features): something the app couldn't do before. A major feature goes here once, in the release that introduces it.
2. `changes` (Minor changes): something it already did works or looks different.
3. `fixes` (Bug fixes): something was wrong and now isn't, including filling in what a feature should have had when it came out.

**One note per change:** everything done to one feature in a release is a single note under a single heading, however many parts it has. Don't split it up or spread it across sections. If a feature is new, polishing it in the same release is part of that note.

**Wording:** each note is a short title and a sentence or two saying what a manager will see and where to find it. No file names, code words or commit talk, and only what's really in the push.

# Action log

Anything new that saves the beta's or Second Season's league, or a side bet, has to pass its entries to the store with `actionsBetween` or `betActions` (`src/lib/beta/actions.ts`), so the log stays complete. A new commissioner tool also needs a name in `COMMISH` there, and a place in `LEAGUE_WIDE` if it affects everyone. Never write in the app that nobody but the manager can see his log.
