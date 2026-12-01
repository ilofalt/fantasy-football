// Remaining regular-season schedule, by manager. Week 13 counts as unplayed
// until every game is final, so the playoff odds never use a partial week.
export const REMAINING_SCHEDULE: { week: number; games: [string, string][] }[] = [
  { week: 13, games: [["Isaiah", "Raymond"], ["Nicholas", "Noah"], ["Andrew", "Zachary"], ["lanny", "Matthew"], ["Daniel", "Jonathan"], ["Ethan", "Chris"]] },
  { week: 14, games: [["Isaiah", "Matthew"], ["Nicholas", "Jonathan"], ["Andrew", "Chris"], ["Noah", "Zachary"], ["lanny", "Daniel"], ["Ethan", "Raymond"]] },
];
