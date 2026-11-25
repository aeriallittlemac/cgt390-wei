"use client";

import { useActionState, useEffect, useState, startTransition } from "react";
import { useRouter } from "next/navigation";
import { createThread, type PostState } from "@/app/board/actions";
import { LIMITS } from "@/lib/board/format";
import { ImagePicker, imageFromDataTransfer, MAX_BYTES } from "./ImagePicker";
import { addOwnPost, readSavedName, saveName } from "./ownPosts";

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

  useEffect(() => setName(readSavedName()), []);

  useEffect(() => {
    if (state.ok && state.postNo && state.href) {
      addOwnPost(state.postNo);
      router.push(state.href);
    }
  }, [state, router]);

  if (!open) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="w-full rounded-xl border border-dashed border-line py-3 text-sm font-medium text-muted hover:border-accent hover:text-text"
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
      className="space-y-3 rounded-xl border border-line bg-surface p-4"
    >
      <div className="flex items-center justify-between">
        <h2 className="font-semibold">New thread</h2>
        <button type="button" onClick={() => setOpen(false)} className="text-xs text-muted hover:text-text">
          Close
        </button>
      </div>
      <div className="grid gap-3 sm:grid-cols-[1fr_12rem_9rem]">
        <input
          value={subject}
          onChange={(e) => setSubject(e.target.value)}
          maxLength={LIMITS.subject}
          placeholder="Subject"
          className="field"
        />
        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          maxLength={LIMITS.name}
          placeholder="Anonymous  (name#trip)"
          className="field"
          autoComplete="off"
        />
        <select value={tag} onChange={(e) => setTag(e.target.value)} className="field">
          <option value="">No tag</option>
          {tags.map((t) => (
            <option key={t} value={t}>{t}</option>
          ))}
        </select>
      </div>
      <textarea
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
        placeholder="What's on your mind? >greentext and >>123 quotes work."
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
