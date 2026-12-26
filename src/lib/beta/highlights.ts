/** One NFL clip on YouTube, for a player's Highlights tab. */
export interface Highlight {
  /** YouTube's video id. */
  id: string;
  title: string;
  /** When the NFL posted it, as an ISO timestamp. */
  at: string;
}

export const highlightUrl = (id: string) => `https://www.youtube.com/watch?v=${id}`;
export const highlightThumb = (id: string) => `https://i.ytimg.com/vi/${id}/mqdefault.jpg`;
