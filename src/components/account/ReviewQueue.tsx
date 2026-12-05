"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { approvePost, deletePost } from "@/app/board/mod-actions";
import type { QueueItem } from "@/lib/board/queries";
import { REPORT_REASONS, type ReportReason } from "@/lib/moderation/reasons";
import { RelativeTime } from "@/components/board/RelativeTime";

const CATEGORY_LABEL: Record<string, string> = {
  child_sexual_content: "child sexual content",
  sexual: "sexual",
  graphic_violence: "graphic violence",
  threats: "threats",
  personal_info: "personal info",
  hate: "hate",
  harassment: "harassment",
  spam: "spam",
  illegal_goods: "illegal goods",
  self_harm: "self-harm",
  spoiler: "spoiler",
  off_topic: "off-topic",
  other: "other",
};

const VERDICT_LABEL: Record<string, string> = {
  flag: "AI flagged",
  remove: "AI removed",
  refused: "AI declined to review",
  error: "AI check failed",
  skipped: "Not AI-checked",
};

export function ReviewQueue({ items }: { items: QueueItem[] }) {
  if (items.length === 0) {
    return (
      <p className="rounded-xl border border-dashed border-line p-8 text-center text-sm text-muted">
        Nothing waiting for review.
      </p>
    );
  }
  return (
    <ul className="divide-y divide-line overflow-hidden rounded-xl border border-line bg-surface">
      {items.map((item) => (
        <Row key={item.no} item={item} />
      ))}
    </ul>
  );
}

function Row({ item: p }: { item: QueueItem }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [shown, setShown] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function act(kind: "approve" | "delete") {
    let blockImage = false;
    if (kind === "delete") {
      if (!window.confirm(p.isOp ? `Delete thread No.${p.no}?` : `Delete post No.${p.no}?`)) return;
      blockImage =
        p.hasImage &&
        !p.imageBlocked &&
        window.confirm("Also block this image from being posted again?\n\nOK = block it\nCancel = just delete");
    }
    setError(null);
    start(async () => {
      const res = kind === "approve" ? await approvePost(p.no) : await deletePost(p.no, { blockImage });
      if (!res.ok) setError(res.error);
      else router.refresh();
    });
  }

  const href = `/board/${p.boardSlug}/thread/${p.opNo}#p${p.no}`;
  const visible = !p.deletedAt && !p.threadGone;
  const reasons = (p.reportReasons ?? []).map((r) => REPORT_REASONS[r as ReportReason] ?? r);

  return (
    <li className="flex flex-wrap items-start gap-4 p-3 text-sm">
      {p.hasImage && (
        <div className="w-24 shrink-0">
          {shown && p.thumbUrl ? (
            <a href={p.fullUrl ?? p.thumbUrl} target="_blank" rel="noreferrer">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={p.thumbUrl} alt="Post image" className="max-h-24 max-w-24 rounded" />
            </a>
          ) : (
            <button
              type="button"
              onClick={() => setShown(true)}
              className="h-20 w-24 rounded border border-dashed border-line text-[11px] text-faint hover:text-text"
            >
              Show image
              {p.imageStatus === "held" && <span className="block text-danger">held</span>}
            </button>
          )}
        </div>
      )}

      <div className="min-w-0 flex-1 space-y-1">
        <div className="flex flex-wrap items-baseline gap-x-2 text-xs text-faint">
          <span className="font-mono text-accent">/{p.boardSlug}/</span>
          {visible ? (
            <Link href={href} className="font-mono text-muted hover:text-text">No.{p.no}</Link>
          ) : (
            <span className="font-mono text-muted">No.{p.no}</span>
          )}
          <span>{p.isOp ? "thread" : "reply"}</span>
          {p.flaggedAt && <>queued <RelativeTime iso={p.flaggedAt} /></>}
        </div>

        <div className="flex flex-wrap gap-1.5 text-[11px]">
          {p.aiVerdict && VERDICT_LABEL[p.aiVerdict] && (
            <Tag danger={p.aiVerdict === "remove" || p.aiVerdict === "refused"}>
              {VERDICT_LABEL[p.aiVerdict]}
              {p.aiCategory && `: ${CATEGORY_LABEL[p.aiCategory] ?? p.aiCategory}`}
            </Tag>
          )}
          {p.removedByAi && <Tag danger>hidden by AI</Tag>}
          {p.imageStatus === "held" && <Tag danger>image hidden</Tag>}
          {p.openReports > 0 && (
            <Tag danger>
              {p.openReports} report{p.openReports === 1 ? "" : "s"}: {reasons.join(", ")}
            </Tag>
          )}
        </div>
        {p.aiReason && <p className="text-xs text-muted">AI: {p.aiReason}</p>}
        <p className="line-clamp-3 break-words">{p.body.trim() || (p.isOp && p.subject) || <span className="text-faint">(no text)</span>}</p>
      </div>

      <div className="flex shrink-0 flex-col items-end gap-1">
        <div className="flex gap-1.5">
          <button
            type="button"
            onClick={() => act("approve")}
            disabled={pending}
            title="Fine as-is: show it (and its image) and close the reports"
            className="rounded border border-line px-2 py-1 text-xs font-medium text-muted hover:border-accent hover:text-text disabled:opacity-40"
          >
            Approve
          </button>
          <button
            type="button"
            onClick={() => act("delete")}
            disabled={pending}
            className="rounded border border-danger/40 px-2 py-1 text-xs font-semibold text-danger hover:bg-danger/10 disabled:opacity-40"
          >
            {pending ? "…" : "Delete"}
          </button>
        </div>
        {error && <span className="text-[11px] text-danger">{error}</span>}
      </div>
    </li>
  );
}

function Tag({ children, danger = false }: { children: React.ReactNode; danger?: boolean }) {
  return (
    <span className={`rounded px-1.5 py-0.5 ${danger ? "bg-danger/15 text-danger" : "bg-surface-2 text-muted"}`}>
      {children}
    </span>
  );
}
