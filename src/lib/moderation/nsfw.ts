import "server-only";
import sharp from "sharp";
import type { Screening } from "./screen";
import { nsfwVerdict } from "./nsfw-rules";

/**
 * Free, on-server nudity check (NSFW.js, a MobileNetV2 image classifier) used when
 * Claude screening isn't configured. Nothing leaves the server and there's no API bill.
 *
 * It only looks for sexual content. It does NOT detect gore, hate symbols, or illegal
 * material, and it makes mistakes both ways; reports still catch the rest.
 *
 * The thresholds live in nsfw-rules.ts.
 */

type Model = { classify: (img: unknown) => Promise<{ className: string; probability: number }[]> };
type Tf = typeof import("@tensorflow/tfjs");

// Loaded once per server instance (about a second), then reused.
let loading: Promise<{ tf: Tf; model: Model }> | null = null;
function loadModel() {
  loading ??= (async () => {
    const tf = await import("@tensorflow/tfjs");
    await tf.setBackend("cpu");
    await tf.ready();
    const nsfw = await import("nsfwjs");
    const model = (await nsfw.load("MobileNetV2")) as unknown as Model;
    return { tf, model };
  })().catch((e) => {
    loading = null; // try again on the next upload
    throw e;
  });
  return loading;
}

export async function classifyImage(image: Buffer): Promise<Screening> {
  try {
    const { tf, model } = await loadModel();
    // First frame, flattened onto white, squashed to the model's 224×224 input.
    const raw = await sharp(image)
      .rotate()
      .flatten({ background: "#ffffff" })
      .resize(224, 224, { fit: "fill" })
      .removeAlpha()
      .raw()
      .toBuffer();
    const input = tf.tensor3d(raw, [224, 224, 3], "int32");
    let preds: { className: string; probability: number }[];
    try {
      preds = await model.classify(input);
    } finally {
      input.dispose();
    }
    return nsfwVerdict(Object.fromEntries(preds.map((x) => [x.className, x.probability])));
  } catch (e) {
    console.error("[moderation] nudity detector failed", e);
    return { verdict: "error", category: null, reason: "The nudity detector couldn't check this image." };
  }
}
