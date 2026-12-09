import { redirect } from "next/navigation";
import Link from "next/link";
import { getViewer } from "@/lib/auth/session";
import { getLayout } from "@/lib/site/layout";
import { LayoutEditor } from "@/components/admin/LayoutEditor";

export const metadata = { title: "Character layout", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

export default async function LayoutPage() {
  const viewer = await getViewer();
  if (!viewer) redirect("/login?next=/admin/layout");
  if (!viewer.isAdmin) redirect("/admin");
  const layout = await getLayout();

  return (
    <div className="space-y-4">
      <header className="space-y-1">
        <Link href="/admin" className="text-xs text-muted hover:text-text">← Admin</Link>
        <h1 className="font-pixel text-2xl uppercase">Character layout</h1>
        <p className="max-w-prose text-sm text-muted">
          Drag characters to place them, or select one and use the inspector. Arrow keys nudge
          (Shift = 10 px). Saving updates the live site right away.
        </p>
      </header>
      <LayoutEditor initial={layout} />
    </div>
  );
}
