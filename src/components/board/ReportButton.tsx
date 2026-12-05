"use client";

import { useState, useTransition } from "react";
import { reportPost } from "@/app/board/report-actions";
import { REPORT_REASONS, type ReportReason } from "@/lib/moderation/reasons";

/** Small "Report" link that opens an inline reason picker. Anyone can report. */
export function ReportButton({ no }: { no: number }) {
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState<ReportReason | "">("");
  const [done, setDone] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  if (done) return <span className="text-[11px] text-faint">Reported. Thanks.</span>;

  if (!open) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="text-[11px] text-faint hover:text-danger"
        title="Report this post to the moderators"
      >
        Report
      </button>
    );
  }

  function send() {
    if (!reason) return;
    setError(null);
    start(async () => {
      const res = await reportPost(no, reason);
      if (res.ok) setDone(true);
      else setError(res.error);
    });
  }

  return (
    <span className="inline-flex flex-wrap items-center gap-1.5 text-[11px]">
      <select
        autoFocus
        value={reason}
        onChange={(e) => setReason(e.target.value as ReportReason)}
        aria-label="Why are you reporting this post?"
        className="rounded border border-line bg-bg px-1 py-0.5 text-[11px] text-text"
      >
        <option value="">Why?</option>
        {Object.entries(REPORT_REASONS).map(([k, label]) => (
          <option key={k} value={k}>
            {label}
          </option>
        ))}
      </select>
      <button
        type="button"
        onClick={send}
        disabled={!reason || pending}
        className="rounded border border-danger/40 px-1.5 py-0.5 font-semibold text-danger disabled:opacity-40"
      >
        {pending ? "…" : "Send"}
      </button>
      <button type="button" onClick={() => setOpen(false)} className="text-faint hover:text-text">
        Cancel
      </button>
      {error && <span className="text-danger">{error}</span>}
    </span>
  );
}
