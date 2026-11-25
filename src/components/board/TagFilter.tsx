import Link from "next/link";

/**
 * Catalog tag filter. Plain links (?tag=x), so a filtered view is shareable
 * and works without JS. Counts are live (non-archived) threads per tag.
 */
export function TagFilter({
  board,
  tags,
  counts,
  total,
  active,
}: {
  board: string;
  tags: string[];
  counts: Map<string, number>;
  total: number;
  active: string | null;
}) {
  if (tags.length === 0) return null;
  const items: { tag: string | null; label: string; n: number }[] = [
    { tag: null, label: "All", n: total },
    ...tags.map((t) => ({ tag: t, label: t, n: counts.get(t) ?? 0 })),
  ];

  return (
    <nav aria-label="Filter threads by tag" className="flex flex-wrap gap-2">
      {items.map(({ tag, label, n }) => {
        const isActive = tag === active;
        return (
          <Link
            key={label}
            href={tag ? `/board/${board}?tag=${encodeURIComponent(tag)}` : `/board/${board}`}
            scroll={false}
            aria-current={isActive ? "page" : undefined}
            className={[
              "rounded-full border px-3 py-1 text-xs font-medium transition-colors",
              isActive
                ? "border-accent bg-accent text-bg"
                : "border-line text-muted hover:border-accent hover:text-text",
              n === 0 && !isActive ? "opacity-50" : "",
            ].join(" ")}
          >
            {label}
            <span className={`ml-1.5 font-mono ${isActive ? "" : "text-faint"}`}>{n}</span>
          </Link>
        );
      })}
    </nav>
  );
}
