import Link from "next/link";
import type { SearchHit } from "@/lib/board/queries";
import { HIT_END, HIT_START } from "@/lib/board/format";
import { RelativeTime } from "@/components/board/RelativeTime";

/** An excerpt with ts_headline's match markers turned into <mark>. */
function Excerpt({ text }: { text: string }) {
  const parts = text.split(HIT_START);
  return (
    <>
      {parts.map((part, i) => {
        if (i === 0) return <span key={i}>{part}</span>;
        const end = part.indexOf(HIT_END);
        if (end < 0) return <span key={i}>{part}</span>;
        return (
          <span key={i}>
            <mark className="rounded-sm bg-accent/30 px-0.5 text-white">{part.slice(0, end)}</mark>
            {part.slice(end + 1)}
          </span>
        );
      })}
    </>
  );
}

export function SearchResults({ hits, empty }: { hits: SearchHit[]; empty: string }) {
  if (hits.length === 0) return <p className="tbox p-6 text-center text-sm text-muted">{empty}</p>;
  return (
    <ol className="space-y-3">
      {hits.map((h) => {
        const href = `/board/${h.boardSlug}/thread/${h.opNo}${h.isOp ? "" : `#p${h.no}`}`;
        return (
          <li key={h.no}>
            <Link href={href} className="tbox-thin flex gap-3 p-3 transition-colors hover:border-accent">
              {h.thumbUrl && (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={h.thumbUrl} alt="" className="h-16 w-16 shrink-0 rounded border border-white/40 object-cover" />
              )}
              <div className="min-w-0 flex-1 space-y-1">
                <p className="flex flex-wrap items-baseline gap-x-2 font-mono text-[0.68rem] text-faint">
                  <span className="text-accent">/{h.boardSlug}/</span>
                  <span>No.{h.no}</span>
                  <span>{h.isOp ? "thread" : "reply"}</span>
                  {h.archived && <span className="text-accent-alt">archived</span>}
                  {h.tags.map((t) => (
                    <span key={t} className="text-muted">#{t}</span>
                  ))}
                  <RelativeTime iso={h.createdAt} />
                </p>
                <p className="truncate font-pixel text-sm uppercase">{h.subject || `Thread No.${h.opNo}`}</p>
                {h.excerpt && (
                  <p className="line-clamp-3 whitespace-pre-line break-words text-sm text-muted">
                    <Excerpt text={h.excerpt} />
                  </p>
                )}
              </div>
            </Link>
          </li>
        );
      })}
    </ol>
  );
}
