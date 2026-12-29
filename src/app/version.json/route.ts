// The live version, as a file the build writes. AppUpdate.tsx compares it with the open page's.
export const dynamic = "force-static";

export function GET() {
  return Response.json({ build: process.env.NEXT_PUBLIC_BUILD ?? "" });
}
