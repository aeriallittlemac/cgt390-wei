import { redirect } from "next/navigation";
import { getViewer } from "@/lib/auth/session";
import { getAccountPosts } from "@/lib/board/queries";
import { PostList } from "@/components/account/PostList";

export const metadata = { title: "My posts", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

export default async function MyPostsPage() {
  const viewer = await getViewer();
  if (!viewer) redirect("/login?next=/me");
  const posts = await getAccountPosts(viewer.id);

  return (
    <div className="space-y-5">
      <header className="space-y-1">
        <h1 className="text-2xl font-bold tracking-tight">My posts</h1>
        <p className="max-w-prose text-sm text-muted">
          Everything you&apos;ve posted while signed in as <b className="text-text">{viewer.username}</b>.
          Only you can see this list: on the board these posts show your post name, never
          your username. Posts made while signed out aren&apos;t included.
        </p>
      </header>
      <PostList posts={posts} empty="Nothing yet. Posts you make while signed in will show up here." />
    </div>
  );
}
