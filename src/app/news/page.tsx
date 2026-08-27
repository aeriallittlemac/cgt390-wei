export const metadata = { title: "News" };

export default function NewsPage() {
  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold">News</h1>
      <p className="max-w-prose text-neutral-400">
        Placeholder. Phase 1 renders MDX articles from <code>content/news/</code> with
        custom presentation blocks (banners, video, galleries, before/after sliders),
        a paginated feed, tag filtering, RSS, and per-article Open Graph images.
      </p>
    </div>
  );
}
