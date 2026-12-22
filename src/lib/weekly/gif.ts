/** A recap GIF, ready to show. */
export interface RecapGif {
  /** The image itself. */
  src: string;
  /** Its GIPHY page, for the credit; null when it isn't from GIPHY. */
  page: string | null;
}

/**
 * Turns the link pasted in recaps.ts into an image. Takes any GIPHY link (the
 * page, "Copy link", or the embed) or a direct link to an image anywhere else.
 */
export function recapGif(link: string): RecapGif {
  const id =
    /giphy\.com\/(?:gifs|clips|stickers|embed)\/(?:[^/?#]*-)?([A-Za-z0-9]+)(?:[/?#]|$)/.exec(link)?.[1] ??
    /giphy\.com\/media\/(?:v1\.[^/]+\/)?([A-Za-z0-9]+)(?:[/?#]|$)/.exec(link)?.[1] ??
    /i\.giphy\.com\/([A-Za-z0-9]+)\.(?:gif|webp|mp4)/.exec(link)?.[1];
  // The WebP is the same animation in a much smaller file.
  return id
    ? { src: `https://i.giphy.com/${id}.webp`, page: `https://giphy.com/gifs/${id}` }
    : { src: link, page: null };
}
