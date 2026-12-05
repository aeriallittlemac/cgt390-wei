import Link from "next/link";
import type { CatalogThread } from "@/lib/board/queries";
import { RelativeTime } from "./RelativeTime";

export function CatalogCard({ board, thread: t }: { board: string; thread: CatalogThread }) {
  return (
    <Link
      href={`/board/${board}/thread/${t.opNo}`}
      className="tbox expr-trigger group flex h-full flex-col overflow-hidden transition-transform hover:-translate-y-1 focus-visible:-translate-y-1 focus-visible:outline-none"
    >
      <div className="relative flex aspect-square items-center justify-center border-b-2 border-white/40 bg-surface-2">
        {t.thumbUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={t.thumbUrl}
            alt={t.imageMeta?.name ?? ""}
            loading="lazy"
            className="h-full w-full object-cover"
          />
        ) : t.imageHeld ? (
          <p className="p-3 text-center text-xs text-faint">Image held for review</p>
        ) : (
          // Text-only thread: the OP text fills the tile instead of an image.
          <p className="line-clamp-[9] h-full w-full whitespace-pre-line break-words p-3 text-sm leading-snug text-text">
            <span aria-hidden className="mr-1 font-mono text-accent">&gt;</span>
            {t.opBody || t.subject}
          </p>
        )}
        <div className="absolute left-2 top-2 flex gap-1">
          {t.isPinned && <Flag className="bg-accent text-bg">Pinned</Flag>}
          {t.isLocked && <Flag className="bg-danger text-bg">Locked</Flag>}
          {t.tags.map((tag) => (
            <Flag key={tag} className="bg-bg/80 text-text">{tag}</Flag>
          ))}
        </div>
      </div>

      <div className="flex flex-1 flex-col gap-1.5 p-3">
        <div className="flex items-center justify-between font-mono text-xs text-muted">
          <span title="replies / images">
            R:<b className="text-text">{t.replyCount}</b> / I:<b className="text-text">{t.imageCount}</b>
          </span>
          <RelativeTime iso={t.lastBumpedAt} className="text-faint" />
        </div>
        {t.subject && <h2 className="line-clamp-2 text-xs uppercase">{t.subject}</h2>}
        {t.thumbUrl && (
          <p className="line-clamp-4 whitespace-pre-line break-words text-xs text-muted">{t.opBody}</p>
        )}
        {t.opIsDev && (
          <span className="font-pixel mt-auto self-start rounded bg-dev/20 px-1.5 py-0.5 text-[0.6rem] text-dev">
            DEV
          </span>
        )}
      </div>
    </Link>
  );
}

function Flag({ children, className }: { children: React.ReactNode; className: string }) {
  return (
    <span className={`font-pixel rounded border border-black px-1.5 py-0.5 text-[0.55rem] uppercase ${className}`}>
      {children}
    </span>
  );
}
