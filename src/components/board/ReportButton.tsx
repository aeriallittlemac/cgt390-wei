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

  if (done) return <span className="text-xs text-faint">Reported. Thanks.</span>;

  if (!open) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="btn btn-sm"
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
    <span className="inline-flex flex-wrap items-center gap-1.5 text-xs">
      <select
        autoFocus
        value={reason}
        onChange={(e) => setReason(e.target.value as ReportReason)}
        aria-label="Why are you reporting this post?"
        className="field px-1 py-0.5 text-xs"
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
        className="btn-danger btn-sm"
      >
        {pending ? "…" : "Send"}
      </button>
      <button type="button" onClick={() => setOpen(false)} className="btn btn-sm">
        Cancel
      </button>
      {error && <span className="text-danger">{error}</span>}
    </span>
  );
}
