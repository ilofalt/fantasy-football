/** A recap GIF, ready to show. */
export interface RecapGif {
  /** The image itself. */
  src: string;
  /** Its GIPHY page, for the credit; null when it isn't from GIPHY. */
  page: string | null;
}

/** The GIPHY id in any GIPHY link (the page, "Copy link", the embed, or the media file), or null. */
function giphyId(link: string): string | null {
  return (
    /giphy\.com\/(?:gifs|clips|stickers|embed)\/(?:[^/?#]*-)?([A-Za-z0-9]+)(?:[/?#]|$)/.exec(link)?.[1] ??
    /giphy\.com\/media\/(?:v1\.[^/]+\/)?([A-Za-z0-9]+)(?:[/?#]|$)/.exec(link)?.[1] ??
    /i\.giphy\.com\/([A-Za-z0-9]+)(?:\.(?:gif|webp|mp4)|\/)/.exec(link)?.[1] ??
    null
  );
}

/**
 * Turns the link pasted in recaps.ts into an image. Takes any GIPHY link (the
 * page, "Copy link", or the embed) or a direct link to an image anywhere else.
 */
export function recapGif(link: string): RecapGif {
  const id = giphyId(link);
  // The WebP is the same animation in a much smaller file.
  return id
    ? { src: `https://i.giphy.com/${id}.webp`, page: `https://giphy.com/gifs/${id}` }
    : { src: link, page: null };
}

/**
 * Turns a GIPHY clip link (a short video with sound) into its video file: the
 * 360p one, which keeps the sound and is small enough for a phone. Also takes a
 * direct link to an .mp4 anywhere else.
 */
export function recapClip(link: string): RecapGif {
  const id = giphyId(link);
  return id
    ? { src: `https://media.giphy.com/media/${id}/giphy360p.mp4`, page: `https://giphy.com/clips/${id}` }
    : { src: link, page: null };
}
