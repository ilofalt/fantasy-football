# The beta's new look

A trial copy of the screens changed by the readability check, used only by `/beta.html` (`src/app/beta`).
The league site and Second Season use `src/components` and `src/theme.ts`. Files that didn't change aren't
copied: they're imported from there.

- **Until it's decided:** a fix to a screen that's in both places has to be made in both.
- **To take it live everywhere:** move each file here over its namesake in `src/`, change `@/preview/` to `@/`,
  and delete this folder.
- **To drop it:** point `src/app/beta` back at `@/components` and delete this folder.
