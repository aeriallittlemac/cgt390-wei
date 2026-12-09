"use client";

import Link from "next/link";
import { useActionState, useEffect } from "react";
import { askArchive, type AskState } from "@/app/ask/actions";
import { TextBox } from "@/components/game/Dialogue";
import type { Character } from "@/components/game/characters";
import { track } from "@/lib/analytics";

const initial: AskState = { ok: false, nonce: 0 };

const EXAMPLES = ["How do I get the secret ending?", "Best route for 1F any%?", "Who is Jake?"];

/** Answer text with >>123 citations turned into links to the cited posts. */
function Cited({ text, sources }: { text: string; sources: NonNullable<AskState["sources"]> }) {
  const byNo = new Map(sources.map((s) => [s.no, s]));
  return (
    <>
      {text.split(/(>>\d+)/g).map((part, i) => {
        const m = /^>>(\d+)$/.exec(part);
        const s = m ? byNo.get(Number(m[1])) : undefined;
        if (!s) return <span key={i}>{part}</span>;
        return (
          <Link
            key={i}
            href={`/board/${s.boardSlug}/thread/${s.opNo}#p${s.no}`}
            aria-label={`Source: post ${s.no} on /${s.boardSlug}/`}
            className="font-mono text-accent underline decoration-dotted hover:text-white"
          >
            {part}
          </Link>
        );
      })}
    </>
  );
}

export function AskArchive({ c, enabled }: { c: Character; enabled: boolean }) {
  const [state, action, pending] = useActionState(askArchive, initial);

  useEffect(() => {
    if (state.nonce === 0) return;
    track("ask_archive", { answered: state.ok, sources: state.sources?.length ?? 0 });
  }, [state]);

  const answered = state.ok && state.answer;
  // The character reacts (second expression) once there's an answer.
  const portrait = answered && c.alt ? `/game/portraits/${c.key}-alt.png` : `/game/portraits/${c.key}.png`;

  return (
    <div className="space-y-5">
      <form action={action} className="tbox space-y-3 p-4">
        <label htmlFor="question" className="font-pixel block text-xs uppercase text-muted">
          Your question
        </label>
        <div className="flex flex-wrap gap-2">
          <input
            id="question"
            name="question"
            required
            minLength={3}
            maxLength={300}
            defaultValue={state.question ?? ""}
            placeholder="e.g. How do I get past the spike room on 3F?"
            className="field min-w-0 flex-1"
            disabled={!enabled}
            autoComplete="off"
          />
          <button type="submit" className="btn-primary" disabled={pending || !enabled}>
            {pending ? "Thinking…" : "Ask"}
          </button>
        </div>
        {!state.question && (
          <p className="flex flex-wrap gap-2 text-xs text-faint">
            Try:
            {EXAMPLES.map((e) => (
              <span key={e} className="text-muted">&ldquo;{e}&rdquo;</span>
            ))}
          </p>
        )}
      </form>

      <div className="flex items-end gap-3" aria-live="polite">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={portrait}
          alt=""
          className="pixelated hidden h-[204px] w-auto shrink-0 select-none sm:block"
          draggable={false}
        />
        <TextBox name={c.name} className="min-h-[7rem] flex-1">
          {!enabled ? (
            "The archive assistant isn't switched on for this site yet. Search still works."
          ) : pending ? (
            <span className="animate-pulse">Digging through the archive…</span>
          ) : state.error ? (
            <span className="text-danger">{state.error}</span>
          ) : answered ? (
            <>
              <p className="whitespace-pre-line">
                <Cited text={state.answer!} sources={state.sources ?? []} />
              </p>
              {state.sources && state.sources.length > 0 && (
                <p className="mt-2 text-xs text-faint">AI-written summary. Check the sources below.</p>
              )}
            </>
          ) : (
            "Ask me anything about the game. I'll answer from what people have posted here, and show you where they said it."
          )}
        </TextBox>
      </div>

      {answered && state.sources && state.sources.length > 0 && (
        <section className="space-y-2">
          <h2 className="font-pixel text-xs uppercase text-muted">Sources</h2>
          <ul className="space-y-2">
            {state.sources.map((s) => (
              <li key={s.no}>
                <Link
                  href={`/board/${s.boardSlug}/thread/${s.opNo}#p${s.no}`}
                  className="tbox-thin block p-3 text-sm hover:border-accent"
                >
                  <span className="font-mono text-xs text-accent">
                    &gt;&gt;{s.no} · /{s.boardSlug}/ {s.subject && `· ${s.subject}`}
                  </span>
                  <span className="mt-1 line-clamp-2 block text-muted">{s.excerpt}</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
