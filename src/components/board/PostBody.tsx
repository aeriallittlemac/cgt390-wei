"use client";

import { Fragment, useMemo } from "react";
import { parseBody } from "@/lib/board/format";
import { QuoteLink } from "./QuoteLink";

/** Renders post text as React nodes. Never uses innerHTML. */
export function PostBody({ body, nested = false }: { body: string; nested?: boolean }) {
  const lines = useMemo(() => parseBody(body), [body]);
  if (!body) return null;
  return (
    <div className="whitespace-pre-wrap break-words text-[0.94rem] leading-relaxed">
      {lines.map((line, i) => (
        <Fragment key={i}>
          {i > 0 && "\n"}
          <span className={line.green ? "text-green" : undefined}>
            {line.segments.map((s, j) =>
              s.kind === "text" ? (
                <Fragment key={j}>{s.text}</Fragment>
              ) : (
                <QuoteLink key={j} no={s.no} nested={nested} />
              ),
            )}
          </span>
        </Fragment>
      ))}
    </div>
  );
}
