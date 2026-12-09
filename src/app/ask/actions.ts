"use server";

import { and, count, eq, gt } from "drizzle-orm";
import { getDb } from "@/db";
import { chatQuestions } from "@/db/schema";
import { posterIdentity } from "@/lib/board/identity";
import { postsForQuestion } from "@/lib/board/queries";
import { answerQuestion } from "@/lib/chat/ask";
import { checkText } from "@/lib/moderation/text-filter";

export type AskState = {
  ok: boolean;
  question?: string;
  answer?: string;
  /** Posts the answer was drawn from (cited ones first). */
  sources?: { no: number; opNo: number; boardSlug: string; subject: string; excerpt: string; cited: boolean }[];
  error?: string;
  nonce: number;
};

// Per poster: a handful of questions per 10 minutes. Site-wide: a daily cap,
// so a flood of questions can't run up the API bill (CHAT_DAILY_LIMIT).
const PER_POSTER = 5;
const WINDOW_MS = 10 * 60 * 1000;
const DAILY_LIMIT = Number(process.env.CHAT_DAILY_LIMIT) || 500;

const fail = (error: string, question?: string): AskState => ({ ok: false, error, question, nonce: Date.now() });

export async function askArchive(_prev: AskState, fd: FormData): Promise<AskState> {
  const question = String(fd.get("question") ?? "").trim().slice(0, 300);
  if (question.length < 3) return fail("Ask a question (a few words is enough).");
  // Questions go to an outside service (GenAI Studio), so personal info and slurs never leave the site.
  const filtered = checkText(question);
  if (filtered.action === "block") {
    return fail(
      filtered.category === "personal_info"
        ? "Don't include emails, phone numbers, or addresses in your question. Remove it and try again."
        : filtered.category === "hate"
          ? "Slurs aren't allowed here. Rephrase your question."
          : "That doesn't look like a question. Try asking in plain words.",
      question,
    );
  }

  const db = await getDb();
  const id = await posterIdentity();
  const [[mine], [today]] = await Promise.all([
    db
      .select({ n: count() })
      .from(chatQuestions)
      .where(and(eq(chatQuestions.posterHash, id.posterHash), gt(chatQuestions.createdAt, new Date(Date.now() - WINDOW_MS)))),
    db
      .select({ n: count() })
      .from(chatQuestions)
      .where(gt(chatQuestions.createdAt, new Date(Date.now() - 24 * 60 * 60 * 1000))),
  ]);
  if ((mine?.n ?? 0) >= PER_POSTER) return fail("That's a lot of questions. Try again in a few minutes.", question);
  if ((today?.n ?? 0) >= DAILY_LIMIT) return fail("The assistant is resting for today. Use search instead.", question);

  const posts = await postsForQuestion(question);
  if (posts.length === 0) {
    // Nothing to ground an answer on: say so without calling the model.
    return {
      ok: true,
      question,
      answer: "Nobody on the board has talked about that yet. Try different words, or start a thread and ask.",
      sources: [],
      nonce: Date.now(),
    };
  }

  await db.insert(chatQuestions).values({ posterHash: id.posterHash });
  const res = await answerQuestion(question, posts);
  if (!res.ok) return fail(res.error, question);

  const cited = new Set(res.cited);
  const sources = posts
    .map((p) => ({
      no: p.no,
      opNo: p.opNo,
      boardSlug: p.boardSlug,
      subject: p.subject,
      excerpt: p.body.slice(0, 160),
      cited: cited.has(p.no),
    }))
    .filter((s) => s.cited)
    .sort((a, b) => res.cited.indexOf(a.no) - res.cited.indexOf(b.no));

  return { ok: true, question, answer: res.text, sources, nonce: Date.now() };
}
