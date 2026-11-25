"use client";

import { Fragment, startTransition, useActionState, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { createReply, type PostState } from "@/app/board/actions";
import { buildBacklinks, type PublicPost } from "@/lib/board/format";
import { PostCard } from "./PostCard";
import { ReplyForm, type ReplyDraft } from "./ReplyForm";
import { ThreadContext, type ThreadCtx } from "./threadContext";
import { addOwnPost, readOwnPosts, readSavedName, saveName } from "./ownPosts";

const POLL_MS = 15_000;
const initial: PostState = { ok: false, nonce: 0 };

export function ThreadView({
  board,
  opNo,
  posts,
  replyCount,
  imageCount,
  closed,
  closedReason,
  bumpLimitReached,
}: {
  board: string;
  opNo: number;
  posts: PublicPost[];
  replyCount: number;
  imageCount: number;
  closed: boolean;
  closedReason: "archived" | "locked" | null;
  bumpLimitReached: boolean;
}) {
  const router = useRouter();
  const [own, setOwn] = useState<Set<number>>(() => new Set());
  const [anchor, setAnchor] = useState<number | null>(null);
  const [focusKey, setFocusKey] = useState(0);
  const [highlight, setHighlight] = useState<number | null>(null);
  const [draft, setDraft] = useState<ReplyDraft>({ name: "", body: "", sage: false, file: null });
  const [state, dispatch, pending] = useActionState(createReply, initial);
  const scrollTarget = useRef<number | null>(null);

  const postsByNo = useMemo(() => new Map(posts.map((p) => [p.no, p])), [posts]);
  const backlinks = useMemo(() => buildBacklinks(posts), [posts]);

  // Browser-only state: own posts, saved name, #pN in the URL.
  useEffect(() => {
    setOwn(readOwnPosts());
    setDraft((d) => ({ ...d, name: readSavedName() }));
    const m = /^#p(\d+)$/.exec(window.location.hash);
    if (m) {
      setHighlight(Number(m[1]));
      scrollTarget.current = Number(m[1]);
    }
  }, []);

  // Scroll once the target post is actually in the list (after a refresh).
  useEffect(() => {
    const no = scrollTarget.current;
    if (no === null || !postsByNo.has(no)) return;
    scrollTarget.current = null;
    document.getElementById(`p${no}`)?.scrollIntoView({ block: "center" });
  }, [postsByNo]);

  // Poll for new replies while the tab is visible.
  useEffect(() => {
    if (closed) return;
    const id = setInterval(() => {
      if (document.visibilityState === "visible") router.refresh();
    }, POLL_MS);
    return () => clearInterval(id);
  }, [closed, router]);

  // Post succeeded → remember it, reset the box, scroll to + highlight it.
  useEffect(() => {
    if (!state.ok || !state.postNo) return;
    setOwn(addOwnPost(state.postNo));
    setDraft((d) => ({ ...d, body: "", file: null, sage: false }));
    setAnchor(null);
    setHighlight(state.postNo);
    scrollTarget.current = state.postNo;
    history.replaceState(null, "", `#p${state.postNo}`);
    router.refresh();
  }, [state, router]);

  const jumpTo = useCallback((no: number) => {
    setHighlight(no);
    history.replaceState(null, "", `#p${no}`);
    document.getElementById(`p${no}`)?.scrollIntoView({ block: "center", behavior: "smooth" });
  }, []);

  const quote = useCallback(
    (no: number) => {
      if (closed) return;
      setAnchor(no);
      setDraft((d) => {
        const line = `>>${no}\n`;
        if (d.body.includes(`>>${no}`)) return d;
        const sep = d.body === "" || d.body.endsWith("\n") ? "" : "\n";
        return { ...d, body: d.body + sep + line };
      });
      setFocusKey((k) => k + 1);
    },
    [closed],
  );

  const ctx: ThreadCtx = useMemo(
    () => ({ opNo, postsByNo, own, jumpTo, quote }),
    [opNo, postsByNo, own, jumpTo, quote],
  );

  function submit() {
    saveName(draft.name);
    const fd = new FormData();
    fd.set("board", board);
    fd.set("opNo", String(opNo));
    fd.set("name", draft.name);
    fd.set("body", draft.body);
    if (draft.sage) fd.set("sage", "on");
    if (draft.file) fd.set("image", draft.file);
    startTransition(() => dispatch(fd));
  }

  const form = (anchoredTo: number | null) => (
    <ReplyForm
      draft={draft}
      onChange={(patch) => setDraft((d) => ({ ...d, ...patch }))}
      onSubmit={submit}
      onClose={anchoredTo ? () => setAnchor(null) : undefined}
      pending={pending}
      error={state.ok ? undefined : state.error}
      anchoredTo={anchoredTo}
      autoFocusKey={focusKey}
    />
  );

  const [op, ...replies] = posts;

  return (
    <ThreadContext.Provider value={ctx}>
      <div className="space-y-3">
        {op && (
          <>
            <PostCard post={op} variant="op" backlinks={backlinks.get(op.no)} highlighted={highlight === op.no} />
            {anchor === op.no && form(op.no)}
          </>
        )}

        <div className="flex items-center gap-3 border-y border-line py-2 font-mono text-xs text-muted">
          <span>{replyCount} replies</span>
          <span>{imageCount} images</span>
          {bumpLimitReached && <span className="text-danger">bump limit reached</span>}
          {!closed && <span className="ml-auto text-faint">auto-refresh 15s</span>}
        </div>

        <ol className="space-y-2">
          {replies.map((p) => (
            <Fragment key={p.no}>
              <li className="max-w-full sm:max-w-[85%]">
                <PostCard post={p} variant="reply" backlinks={backlinks.get(p.no)} highlighted={highlight === p.no} />
              </li>
              {anchor === p.no && <li>{form(p.no)}</li>}
            </Fragment>
          ))}
        </ol>

        {closed ? (
          <p className="rounded-lg border border-dashed border-line p-4 text-center text-sm text-muted">
            This thread is {closedReason}. You can read it, but not reply.
          </p>
        ) : (
          anchor === null && <div className="pt-2">{form(null)}</div>
        )}
      </div>
    </ThreadContext.Provider>
  );
}
