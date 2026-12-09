import Link from "next/link";
import { redirect } from "next/navigation";
import { getViewer } from "@/lib/auth/session";
import {
  getBlockedImages,
  getDeletedPosts,
  getModerationEvents,
  getRecentPosts,
  getReviewQueue,
} from "@/lib/board/queries";
import { aiConfigured, MODERATION_MODEL } from "@/lib/moderation/screen";
import { uploadsAvailable } from "@/lib/board/storage";
import { PostList } from "@/components/account/PostList";
import { BlockedImageList } from "@/components/account/BlockedImageList";
import { ReviewQueue } from "@/components/account/ReviewQueue";
import { RelativeTime } from "@/components/board/RelativeTime";

export const metadata = { title: "Moderation", robots: { index: false, follow: false } };

const EVENT_LABELS: Record<string, string> = {
  image_rejected: "image rejected",
  image_refused: "AI declined to review image",
  text_blocked: "post blocked by word filter",
  mod_delete: "deleted",
  mod_approve: "approved",
  mod_restore: "restored",
  mod_block_image: "image blocked",
  mod_unblock_image: "image unblocked",
};
export const dynamic = "force-dynamic";

export default async function AdminPage() {
  const viewer = await getViewer();
  if (!viewer) redirect("/login?next=/admin");

  if (!viewer.isMod) {
    return (
      <div className="space-y-2">
        <h1 className="text-xl font-bold">Moderators only</h1>
        <p className="max-w-prose text-sm text-muted">
          You&apos;re signed in as <b className="text-text">{viewer.username}</b>, which isn&apos;t a
          moderator account. Admins are listed in the <code>ADMIN_USERNAMES</code> setting and
          janitors in <code>JANITOR_USERNAMES</code>.
        </p>
      </div>
    );
  }
  const admin = viewer.isAdmin;

  const [queue, recent, deleted, blocked, events] = await Promise.all([
    getReviewQueue(),
    getRecentPosts(),
    getDeletedPosts(),
    admin ? getBlockedImages() : [],
    admin ? getModerationEvents() : [],
  ]);

  const warnings: React.ReactNode[] = [];
  if (admin && !uploadsAvailable()) {
    warnings.push(
      <>Image uploads are off: no storage. In Vercel, open Storage, create a <b>Blob</b> store, connect it to this project, and redeploy.</>,
    );
  }
  if (admin && !aiConfigured()) {
    warnings.push(
      <>Claude screening is off (<code>ANTHROPIC_API_KEY</code> isn&apos;t set), so images go through the free on-server nudity detector: explicit ones are rejected, and unsure ones are posted and listed in the review queue (set <code>NSFW_HOLD_UNSURE=1</code> to hide them until you approve). It doesn&apos;t catch gore or other rule-breaking images. Text only goes through the local word filter (slurs, personal info, link spam); reports still work.</>,
    );
  }
  if (admin && !process.env.CSAM_HASH_MATCHING) {
    warnings.push(
      <>Uploads aren&apos;t checked against databases of known child sexual abuse material (PhotoDNA or Cloudflare&apos;s CSAM Scanning Tool). AI screening and reports are not a substitute. Set <code>CSAM_HASH_MATCHING</code> once one is in place.</>,
    );
  }

  return (
    <div className="space-y-8">
      <header className="space-y-1">
        <h1 className="text-2xl font-bold tracking-tight">Moderation</h1>
        <p className="text-xs text-faint">
          Signed in as {viewer.username} · {admin ? "admin" : "janitor"}
        </p>
        <p className="max-w-prose text-sm text-muted">
          Review flagged and reported posts first. Deleting a thread&apos;s first post removes the
          whole thread. Deletes can be undone under Recently deleted. Judge posts by the{" "}
          <Link href="/rules" className="text-accent underline">board rules</Link>.
        </p>
        {admin && aiConfigured() && <p className="text-xs text-faint">AI screening: {MODERATION_MODEL}</p>}
        {admin && (
          <p className="text-sm">
            <Link href="/admin/layout" className="text-accent underline">Character layout editor</Link>
          </p>
        )}
      </header>

      {warnings.length > 0 && (
        <ul className="space-y-2">
          {warnings.map((w, i) => (
            <li key={i} className="rounded-lg border border-danger/40 bg-danger/10 px-3 py-2 text-sm text-text">
              {w}
            </li>
          ))}
        </ul>
      )}

      <section className="space-y-3">
        <div>
          <h2 className="font-semibold">
            Review queue {queue.length > 0 && <span className="text-danger">({queue.length})</span>}
          </h2>
          <p className="max-w-prose text-xs text-muted">
            Flagged or removed by the AI, images held for review, and reported posts. Approve shows
            the post and its image and closes its reports; Delete removes it.
          </p>
        </div>
        <ReviewQueue items={queue} canBlock={admin} />
      </section>

      <section className="space-y-3">
        <h2 className="font-semibold">Recent posts</h2>
        <PostList posts={recent} mod canBlock={admin} empty="No posts yet." />
      </section>

      <section className="space-y-3">
        <h2 className="font-semibold">Recently deleted</h2>
        <PostList posts={deleted} mod canBlock={admin} empty="Nothing has been deleted." />
      </section>

      {admin && (
      <>
      <section className="space-y-3">
        <div>
          <h2 className="font-semibold">Blocked images</h2>
          <p className="max-w-prose text-xs text-muted">
            Uploads matching these are rejected, including resized, re-saved, and mirrored copies.
            Heavily cropped or edited versions can still get through.
          </p>
        </div>
        <BlockedImageList images={blocked} />
      </section>

      <section className="space-y-3">
        <div>
          <h2 className="font-semibold">Moderation log</h2>
          <p className="max-w-prose text-xs text-muted">
            Every delete, approve, restore, and blocklist change by a moderator, plus images and
            posts the filters rejected before they were saved. The log is append-only and never
            stores the rejected images or text.
          </p>
        </div>
        {events.length === 0 ? (
          <p className="tbox p-6 text-center text-sm text-muted">
            None yet.
          </p>
        ) : (
          <ul className="tbox divide-y divide-line overflow-hidden text-xs">
            {events.map((e) => (
              <li key={e.id} className="flex flex-wrap gap-x-3 gap-y-1 p-3 text-faint">
                {e.boardSlug && <span className="font-mono text-accent">/{e.boardSlug}/</span>}
                <span className="text-danger">{EVENT_LABELS[e.kind] ?? e.kind.replaceAll("_", " ")}</span>
                {e.category && <span className="text-text">{e.category.replaceAll("_", " ")}</span>}
                <RelativeTime iso={e.createdAt} />
                {e.detail && <span className="basis-full text-muted">{e.detail}</span>}
              </li>
            ))}
          </ul>
        )}
      </section>
      </>
      )}
    </div>
  );
}
