<!-- BEGIN:nextjs-agent-rules -->

# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

# Release notes

Every push that changes how the app looks or works gets a release in `src/content/releaseNotes.ts`, in the same commit: features first, bug fixes last, each explained in a sentence or two. The league site and the beta share one list (mark a note `only` if it's on just one of them); Second Season has its own. Add 1 to the minor version each time (1.9 is followed by 1.10); the major only changes when Isaiah says so. Weekly updates (scores, recaps, news) don't get one.
