import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";
import { clip, findShareItem, shareItems, type ShareItem } from "@/lib/share/items";

// The preview picture for each share page (src/app/s): /og/<tab>/<item>.png, 1200x630, in the
// site's dark colors and fonts. Made once at build time; the fonts are in assets/fonts.

type Params = { tab: string; file: string };

export const dynamic = "force-static";
export const dynamicParams = false;

export function generateStaticParams(): Params[] {
  return shareItems().map((i) => ({ tab: i.tab, file: `${i.anchor}.png` }));
}

const NAVY = "#0e141b";
const TEXT = "#eef2f6";
const MUTED = "#93a1b0";
const BLUE = "#6aa2ff";
const GREEN = "#3ddc97";

const font = (name: string) => readFile(join(process.cwd(), "assets", "fonts", name));
let fonts: Promise<{ name: string; data: Buffer; weight: 400 | 500 | 700; style: "normal" }[]> | null = null;
const loadFonts = () =>
  (fonts ??= Promise.all([
    font("oswald-latin-700-normal.woff").then((data) => ({ name: "Oswald", data, weight: 700 as const })),
    font("oswald-latin-500-normal.woff").then((data) => ({ name: "Oswald", data, weight: 500 as const })),
    font("roboto-latin-400-normal.woff").then((data) => ({ name: "Roboto", data, weight: 400 as const })),
    font("roboto-latin-500-normal.woff").then((data) => ({ name: "Roboto", data, weight: 500 as const })),
  ]).then((list) => list.map((f) => ({ ...f, style: "normal" as const }))));

/** Only characters the fonts have (Latin, dashes, quotes): an emoji would draw as a box. */
const plain = (s: string) =>
  s
    .replace(/[^\u0020-\u00ff\u2010-\u2027\u2030-\u205e\u2122\u2212]/g, "")
    .replace(/\s+/g, " ")
    .trim();

/** Bigger type for a short title, so one word doesn't sit alone in a big empty picture. */
function titleSize(title: string): number {
  if (title.length <= 16) return 104;
  if (title.length <= 36) return 84;
  if (title.length <= 70) return 68;
  return 56;
}

function Football() {
  return (
    <div style={{ display: "flex", width: 110, height: 84, alignItems: "center", justifyContent: "center" }}>
      <div
        style={{
          display: "flex",
          width: 104,
          height: 64,
          borderRadius: "50%",
          background: "#8b5a2b",
          transform: "rotate(-30deg)",
          alignItems: "center",
          justifyContent: "center",
          position: "relative",
        }}
      >
        <div style={{ display: "flex", width: 46, height: 5, background: "#ffffff", borderRadius: 3 }} />
        {[-15, -5, 5, 15].map((x) => (
          <div
            key={x}
            style={{
              position: "absolute",
              left: 50 + x,
              top: 23,
              width: 4,
              height: 18,
              background: "#ffffff",
              borderRadius: 2,
            }}
          />
        ))}
      </div>
    </div>
  );
}

function Picture({ item }: { item: ShareItem }) {
  const title = clip(plain(item.title), 110);
  const description = clip(plain(item.description), 240);
  return (
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        flexDirection: "column",
        background: NAVY,
        borderTop: `14px solid ${GREEN}`,
        padding: "40px 72px 36px",
        fontFamily: "Roboto",
      }}
    >
      {/* Centered above the footer, so a short summary doesn't leave a gap under it. */}
      <div style={{ display: "flex", flexDirection: "column", flex: 1, justifyContent: "center" }}>
        <div
          style={{
            display: "flex",
            color: BLUE,
            fontSize: 28,
            fontWeight: 500,
            letterSpacing: 3,
            textTransform: "uppercase",
          }}
        >
          {clip(plain(item.kicker), 60)}
        </div>
        <div
          style={{
            display: "flex",
            marginTop: 18,
            color: TEXT,
            fontFamily: "Oswald",
            fontWeight: 700,
            fontSize: titleSize(title),
            lineHeight: 1.08,
            textTransform: "uppercase",
          }}
        >
          {title}
        </div>
        <div
          style={{
            display: "flex",
            marginTop: 24,
            color: MUTED,
            fontSize: description.length > 170 ? 27 : 30,
            lineHeight: 1.38,
          }}
        >
          {description}
        </div>
      </div>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
        <div
          style={{
            display: "flex",
            color: GREEN,
            fontFamily: "Oswald",
            fontWeight: 500,
            fontSize: 30,
            letterSpacing: 2,
          }}
        >
          FF.ISAIAHOFALT.COM
        </div>
        <Football />
      </div>
    </div>
  );
}

export async function GET(_req: Request, { params }: { params: Promise<Params> }) {
  const { tab, file } = await params;
  const item = findShareItem(tab, file.replace(/\.png$/, ""));
  if (!item) return new Response("Not found", { status: 404 });
  return new ImageResponse(<Picture item={item} />, { width: 1200, height: 630, fonts: await loadFonts() });
}
