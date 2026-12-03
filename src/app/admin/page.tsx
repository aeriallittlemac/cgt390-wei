import { redirect } from "next/navigation";
import { getViewer } from "@/lib/auth/session";
import { getBlockedImages, getDeletedPosts, getRecentPosts } from "@/lib/board/queries";
import { PostList } from "@/components/account/PostList";
import { BlockedImageList } from "@/components/account/BlockedImageList";

export const metadata = { title: "Admin" };
export const dynamic = "force-dynamic";

export default async function AdminPage() {
  const viewer = await getViewer();
  if (!viewer) redirect("/login?next=/admin");

  if (!viewer.isAdmin) {
    return (
      <div className="space-y-2">
        <h1 className="text-xl font-bold">Admins only</h1>
        <p className="max-w-prose text-sm text-muted">
          You&apos;re signed in as <b className="text-text">{viewer.username}</b>, which isn&apos;t an
          admin account. Admins are the usernames listed in the <code>ADMIN_USERNAMES</code>{" "}
          setting.
        </p>
      </div>
    );
  }

  const [recent, deleted, blocked] = await Promise.all([
    getRecentPosts(),
    getDeletedPosts(),
    getBlockedImages(),
  ]);

  return (
    <div className="space-y-8">
      <header className="space-y-1">
        <h1 className="text-2xl font-bold tracking-tight">Admin</h1>
        <p className="max-w-prose text-sm text-muted">
          Delete posts here or with the Delete button on any post in a thread. Deleting a
          thread&apos;s first post removes the whole thread. Deletes can be undone below.
        </p>
      </header>

      <section className="space-y-3">
        <h2 className="font-semibold">Recent posts</h2>
        <PostList posts={recent} mod empty="No posts yet." />
      </section>

      <section className="space-y-3">
        <h2 className="font-semibold">Recently deleted</h2>
        <PostList posts={deleted} mod empty="Nothing has been deleted." />
      </section>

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
    </div>
  );
}
