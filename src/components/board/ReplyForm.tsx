"use client";

import { useEffect, useRef } from "react";
import { LIMITS } from "@/lib/board/format";
import { ImagePicker, imageFromDataTransfer, MAX_BYTES } from "./ImagePicker";

export type ReplyDraft = {
  name: string;
  body: string;
  sage: boolean;
  file: File | null;
};

/**
 * Presentational reply box. All state lives in ThreadView so the box can be
 * re-anchored under a different post without losing the draft or attachment.
 */
export function ReplyForm({
  draft,
  onChange,
  onSubmit,
  onClose,
  pending,
  error,
  anchoredTo,
  autoFocusKey,
}: {
  draft: ReplyDraft;
  onChange: (patch: Partial<ReplyDraft>) => void;
  onSubmit: () => void;
  onClose?: () => void;
  pending: boolean;
  error?: string;
  anchoredTo: number | null;
  /** Changes whenever the box should grab focus (e.g. a new quote was added). */
  autoFocusKey: number;
}) {
  const textRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    if (autoFocusKey === 0) return;
    const el = textRef.current;
    if (!el) return;
    el.focus();
    el.setSelectionRange(el.value.length, el.value.length);
  }, [autoFocusKey]);

  const tooBig = draft.file !== null && draft.file.size > MAX_BYTES;
  const canSubmit = !pending && !tooBig && (draft.body.trim() !== "" || draft.file !== null);

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (canSubmit) onSubmit();
      }}
      onDragOver={(e) => e.preventDefault()}
      onDrop={(e) => {
        const f = imageFromDataTransfer(e.dataTransfer);
        if (f) {
          e.preventDefault();
          onChange({ file: f });
        }
      }}
      className={[
        "tbox space-y-2 p-3",
        anchoredTo ? "ml-4 sm:ml-8" : "",
      ].join(" ")}
      aria-label={anchoredTo ? `Reply to post ${anchoredTo}` : "Reply to thread"}
    >
      <div className="flex items-center justify-between gap-2 text-xs">
        <span className="tbox-tag">
          {anchoredTo ? <>Replying to <span className="font-mono text-accent">&gt;&gt;{anchoredTo}</span></> : "Reply"}
        </span>
        {onClose && (
          <button type="button" onClick={onClose} className="btn btn-sm">
            Move to bottom
          </button>
        )}
      </div>
      <div className="flex items-end gap-2">
        <label className="block min-w-0 flex-1 space-y-1">
          <span className="font-pixel block text-[10px] uppercase text-muted">Name (optional)</span>
          <input
            value={draft.name}
            onChange={(e) => onChange({ name: e.target.value })}
            maxLength={LIMITS.name}
            placeholder="Anonymous  (name#trip)"
            autoComplete="off"
            className="field w-full"
          />
        </label>
        <label className="flex min-h-9 items-center gap-1.5 text-xs text-muted" title="Reply without bumping the thread">
          <input type="checkbox" checked={draft.sage} onChange={(e) => onChange({ sage: e.target.checked })} />
          sage
        </label>
      </div>
      <label className="block space-y-1">
      <span className="font-pixel block text-[10px] uppercase text-muted">{anchoredTo ? "Reply to >>" + anchoredTo : "Reply"}</span>
      <textarea
        ref={textRef}
        value={draft.body}
        onChange={(e) => onChange({ body: e.target.value })}
        onPaste={(e) => {
          const f = imageFromDataTransfer(e.clipboardData);
          if (f) {
            e.preventDefault();
            onChange({ file: f });
          }
        }}
        onKeyDown={(e) => {
          if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) {
            e.preventDefault();
            if (canSubmit) onSubmit();
          }
        }}
        maxLength={LIMITS.body}
        rows={4}
        placeholder="Ctrl+Enter to post"
        className="field w-full resize-y"
      />
      </label>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <ImagePicker file={draft.file} onChange={(file) => onChange({ file })} />
        <div className="flex items-center gap-3">
          {error && <p role="alert" className="text-sm text-danger">{error}</p>}
          <span className="font-mono text-xs text-faint">
            {draft.body.length}/{LIMITS.body}
          </span>
          <button type="submit" disabled={!canSubmit} className="btn-primary">
            {pending ? "Posting…" : "Post"}
          </button>
        </div>
      </div>
    </form>
  );
}
