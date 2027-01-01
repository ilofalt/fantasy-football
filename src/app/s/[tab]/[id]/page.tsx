import type { Metadata } from "next";
import { notFound } from "next/navigation";
import LeagueSite from "@/components/LeagueSite";
import ShareLanding from "@/components/ShareLanding";
import { permalinkHash } from "@/lib/permalink";
import { findShareItem, shareImagePath, sharePath, shareItems, SITE_URL } from "@/lib/share/items";

// A page for each copy-link button's item (src/lib/share/items.ts): the same site as the home
// page, with the item's own title, summary and picture for link previews, opened at the item.

type Params = { tab: string; id: string };

export const dynamicParams = false;

export function generateStaticParams(): Params[] {
  return shareItems().map((i) => ({ tab: i.tab, id: i.anchor }));
}

export async function generateMetadata({ params }: { params: Promise<Params> }): Promise<Metadata> {
  const { tab, id } = await params;
  const item = findShareItem(tab, id);
  if (!item) return {};
  const url = `${SITE_URL}${sharePath(tab, id)}`;
  const image = `${SITE_URL}${item.image ?? shareImagePath(tab, id)}`;
  const heading = item.emoji ? `${item.title} ${item.emoji}` : item.title;
  const title = `${heading} · Fantasy Football`;
  return {
    title,
    description: item.description,
    openGraph: {
      title: heading,
      description: item.description,
      url,
      siteName: "Fantasy Football",
      type: "article",
      images: [{ url: image, width: 1200, height: 630, alt: item.title }],
    },
    twitter: { card: "summary_large_image", title: heading, description: item.description, images: [image] },
  };
}

export default async function SharePage({ params }: { params: Promise<Params> }) {
  const { tab, id } = await params;
  if (!findShareItem(tab, id)) notFound();
  return (
    <>
      <ShareLanding hash={permalinkHash(tab, id)} />
      <LeagueSite />
    </>
  );
}
