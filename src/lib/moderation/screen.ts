import "server-only";
import Anthropic from "@anthropic-ai/sdk";
import { zodOutputFormat } from "@anthropic-ai/sdk/helpers/zod";
import * as z from "zod/v4";
import sharp from "sharp";
import { SYSTEM_PROMPT, boardRules } from "./rules";

/**
 * AI screening with Claude. Returns a label; callers decide what to do.
 *
 * Needs ANTHROPIC_API_KEY. Without it every check returns "skipped", which the
 * callers treat as "a human must look" for images and "nothing to do" for text.
 *
 * A refusal (stop_reason "refusal") is itself a strong signal for moderation,
 * so there is deliberately no fallback model: refused images are rejected.
 */
export const MODERATION_MODEL = process.env.MODERATION_MODEL || "claude-opus-5-5";

const CATEGORIES = [
  "none",
  "child_sexual_content",
  "sexual",
  "graphic_violence",
  "threats",
  "personal_info",
  "hate",
  "harassment",
  "spam",
  "illegal_goods",
  "self_harm",
  "spoiler",
  "off_topic",
  "other",
] as const;

const Label = z.object({
  verdict: z.enum(["ok", "flag", "remove"]),
  category: z.enum(CATEGORIES),
  reason: z.string(),
});

export type Verdict = "ok" | "flag" | "remove" | "refused" | "error" | "skipped";
export type Screening = { verdict: Verdict; category: string | null; reason: string };

export function aiConfigured(): boolean {
  return Boolean(process.env.ANTHROPIC_API_KEY);
}

let client: Anthropic | undefined;
function getClient() {
  // Posting waits on image checks, so keep this short; one retry on transient errors.
  client ??= new Anthropic({ timeout: 30_000, maxRetries: 1 });
  return client;
}

async function screen(content: Anthropic.ContentBlockParam[]): Promise<Screening> {
  if (!aiConfigured()) {
    return { verdict: "skipped", category: null, reason: "AI screening isn't configured." };
  }
  try {
    const res = await getClient().messages.parse({
      model: MODERATION_MODEL,
      max_tokens: 4000,
      output_config: { effort: "low", format: zodOutputFormat(Label) },
      // Stable across requests, so it can be served from the prompt cache.
      system: [{ type: "text", text: SYSTEM_PROMPT, cache_control: { type: "ephemeral" } }],
      messages: [{ role: "user", content }],
    });
    if (res.stop_reason === "refusal") {
      return {
        verdict: "refused",
        category: res.stop_details?.category ?? null,
        reason: "The AI screener declined to review this content.",
      };
    }
    const out = res.parsed_output;
    if (!out) return { verdict: "error", category: null, reason: "The AI screener returned no verdict." };
    return {
      verdict: out.verdict,
      category: out.category === "none" ? null : out.category,
      reason: out.reason.slice(0, 300),
    };
  } catch (e) {
    console.error("[moderation] screening failed", e);
    return { verdict: "error", category: null, reason: "The AI screener couldn't be reached." };
  }
}

function header(board: string) {
  return `Board: /${board}/\nBoard notes: ${boardRules(board)}`;
}

export async function screenText(board: string, subject: string, body: string): Promise<Screening> {
  if (!subject.trim() && !body.trim()) return { verdict: "ok", category: null, reason: "" };
  return screen([
    {
      type: "text",
      text: `${header(board)}\n\nScreen this post's text.\n<post>\n${subject ? `Subject: ${subject}\n` : ""}${body}\n</post>`,
    },
  ]);
}

/** Screens an image (first frame, downscaled) with the post's text as context. */
export async function screenImage(board: string, image: Buffer, caption: string): Promise<Screening> {
  let jpeg: Buffer;
  try {
    jpeg = await sharp(image)
      .rotate()
      .resize(1024, 1024, { fit: "inside", withoutEnlargement: true })
      .flatten({ background: "#ffffff" })
      .jpeg({ quality: 80 })
      .toBuffer();
  } catch {
    return { verdict: "error", category: null, reason: "Couldn't prepare the image for screening." };
  }
  return screen([
    { type: "image", source: { type: "base64", media_type: "image/jpeg", data: jpeg.toString("base64") } },
    {
      type: "text",
      text: `${header(board)}\n\nScreen this uploaded image. The post's text is context only.\n<post>\n${caption.slice(0, 1000)}\n</post>`,
    },
  ]);
}

const SEVERITY: Record<Verdict, number> = { ok: 0, skipped: 0, error: 1, flag: 2, refused: 3, remove: 3 };

/** The more severe of two screenings (for posts with both text and image). */
export function worse(a: Screening | null, b: Screening | null): Screening | null {
  if (!a) return b;
  if (!b) return a;
  return SEVERITY[b.verdict] > SEVERITY[a.verdict] ? b : a;
}
