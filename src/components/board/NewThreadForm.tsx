"use client";

import { useActionState, useEffect, useRef, useState, startTransition } from "react";
import { useRouter } from "next/navigation";
import { createThread, type PostState } from "@/app/board/actions";
import { LIMITS } from "@/lib/board/format";
import { ImagePicker, imageFromDataTransfer, MAX_BYTES } from "./ImagePicker";
import { addOwnPost, readSavedName, saveName } from "./ownPosts";
import { track } from "@/lib/analytics";

const initial: PostState = { ok: false, nonce: 0 };

export function NewThreadForm({
  board,
  tags,
  defaultTag = "",
}: {
  board: string;
  tags: string[];
  /** Pre-selected tag, e.g. the catalog's active filter. */
  defaultTag?: string;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [subject, setSubject] = useState("");
  const [name, setName] = useState("");
  const [tag, setTag] = useState(defaultTag);

  // Follow the catalog filter until the form is opened.
  useEffect(() => {
    if (!open) setTag(defaultTag);
  }, [defaultTag, open]);
  const [body, setBody] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [state, dispatch, pending] = useActionState(createThread, initial);
  // What was submitted, for the analytics event once the post goes through.
  const sent = useRef({ tag: "", hasImage: false });

  useEffect(() => setName(readSavedName()), []);

  useEffect(() => {
    if (state.ok && state.postNo && state.href) {
      addOwnPost(state.postNo);
      track("post_created", {
        kind: "thread",
        board,
        thread: state.postNo,
        tag: sent.current.tag || "none",
        has_image: sent.current.hasImage,
      });
      router.push(state.href);
    }
  }, [state, router, board]);

  if (!open) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="btn expr-trigger w-full py-3 text-sm"
      >
        + Start a new thread
      </button>
    );
  }

  const canSubmit =
    !pending &&
    (file === null || file.size <= MAX_BYTES) &&
    Boolean(body.trim() || subject.trim() || file);

  function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!canSubmit) return;
    saveName(name);
    const fd = new FormData();
    fd.set("board", board);
    fd.set("subject", subject);
    fd.set("name", name);
    fd.set("tag", tag);
    fd.set("body", body);
    if (file) fd.set("image", file);
    sent.current = { tag, hasImage: Boolean(file) };
    startTransition(() => dispatch(fd));
  }

  return (
    <form
      onSubmit={submit}
      onDragOver={(e) => e.preventDefault()}
      onDrop={(e) => {
        const f = imageFromDataTransfer(e.dataTransfer);
        if (f) {
          e.preventDefault();
          setFile(f);
        }
      }}
      className="tbox space-y-3 p-4"
    >
      <div className="flex items-center justify-between">
        <h2 className="tbox-tag">New thread</h2>
        <button type="button" onClick={() => setOpen(false)} className="btn btn-sm">
          Close
        </button>
      </div>
      <div className="grid gap-3 sm:grid-cols-[1fr_12rem_9rem]">
        <label className="block space-y-1">
          <span className="font-pixel block text-[10px] uppercase text-muted">Subject</span>
          <input
            value={subject}
            onChange={(e) => setSubject(e.target.value)}
            maxLength={LIMITS.subject}
            className="field w-full"
          />
        </label>
        <label className="block space-y-1">
          <span className="font-pixel block text-[10px] uppercase text-muted">Name (optional)</span>
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            maxLength={LIMITS.name}
            placeholder="Anonymous  (name#trip)"
            className="field w-full"
            autoComplete="off"
          />
        </label>
        <label className="block space-y-1">
          <span className="font-pixel block text-[10px] uppercase text-muted">Tag</span>
          <select value={tag} onChange={(e) => setTag(e.target.value)} className="field w-full">
            <option value="">No tag</option>
            {tags.map((t) => (
              <option key={t} value={t}>{t}</option>
            ))}
          </select>
        </label>
      </div>
      <label htmlFor="new-thread-body" className="font-pixel block text-[10px] uppercase text-muted">Post</label>
      <textarea
        id="new-thread-body"
        value={body}
        onChange={(e) => setBody(e.target.value)}
        onPaste={(e) => {
          const f = imageFromDataTransfer(e.clipboardData);
          if (f) {
            e.preventDefault();
            setFile(f);
          }
        }}
        maxLength={LIMITS.body}
        rows={5}
        placeholder=">greentext and >>123 quotes work."
        className="field w-full resize-y"
      />
      <div className="flex flex-wrap items-center justify-between gap-3">
        <ImagePicker file={file} onChange={setFile} />
        <div className="flex items-center gap-3">
          {state.error && <p role="alert" className="text-sm text-danger">{state.error}</p>}
          <button type="submit" disabled={!canSubmit} className="btn-primary">
            {pending ? "Posting…" : "Post thread"}
          </button>
        </div>
      </div>
    </form>
  );
}
