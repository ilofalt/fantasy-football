export const MAX_SUGGESTION_LENGTH = 2000;

export interface Suggestion {
  id: string;
  text: string;
  /** The manager who sent it. */
  from: string;
  /** Epoch milliseconds. */
  createdAt: number;
}
