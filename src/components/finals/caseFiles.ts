// The pictures of Zachary and Noah's case, each with a clip of the same name that starts on it.

export const CASE = {
  open: "/finals/case-open.webp",
  noah: "/finals/case-noah.webp",
  zachary: "/finals/case-zachary.webp",
  evidence: "/finals/case-evidence.webp",
  tug: "/finals/case-tug.webp",
  getaway: "/finals/case-getaway.webp",
  arrest: "/finals/case-arrest.webp",
  court: "/finals/case-court.webp",
  dinner: "/finals/case-dinner.webp",
  faceOff: "/finals/case-face-off.webp",
} as const;

/** What the intro shows and plays, to fetch as it opens. */
export const CASE_PICTURES: string[] = Object.values(CASE);
export const CASE_CLIPS = CASE_PICTURES.map((p) => p.replace(".webp", ".mp4"));
