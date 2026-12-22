// Photos for each manager, shown wherever their team appears (Matchups,
// Weekly Report). Files live in public/teams/ as 256x256 squares. Managers
// without a photo here fall back to their Yahoo team logo.
export const teamImages: Record<string, string> = {
  Andrew: "/teams/andrew.jpg",
  Chris: "/teams/chris.jpg",
  Daniel: "/teams/daniel.jpg",
  Ethan: "/teams/ethan.jpg",
  Isaiah: "/teams/isaiah.jpg",
  Jonathan: "/teams/jonathan.jpg",
  Matthew: "/teams/matthew.jpg",
  Raymond: "/teams/raymond.jpg",
  Zachary: "/teams/zachary.jpg",
};

/**
 * Yahoo team logos of the managers without a photo above, for the beta, which has no Yahoo data to
 * read them from. Add a photo above and the logo here is no longer used.
 */
export const yahooLogos: Record<string, string> = {
  Nicholas:
    "https://yahoofantasysports-res.cloudinary.com/image/upload/t_s192sq/fantasy-logos/31dde0cc550a581b65897270db107b4d812f5002ca3964ec895ddc3ed7a8af6d.png",
  Noah: "https://yahoofantasysports-res.cloudinary.com/image/upload/t_s192sq/fantasy-logos/a10ad5ba8256675acd2b6907590e73a2f1f91128b0bc61fe6abbfeb7ca2be7be.jpg",
  lanny:
    "https://yahoofantasysports-res.cloudinary.com/image/upload/t_s192sq/fantasy-logos/eac37b75f6b133b0b51749f0afa071c350003497e0a6c6a84bfd12ccdedca067.jpg",
};

export function teamImage(manager: string | null | undefined, yahooLogo?: string | null): string | null {
  return (manager && teamImages[manager]) || yahooLogo || null;
}
