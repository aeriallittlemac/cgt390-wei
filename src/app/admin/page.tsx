import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export const metadata = { title: "Admin" };

export default async function AdminPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  // middleware already redirects unauthenticated requests; this is defense in depth.
  if (!user) redirect("/login?next=/admin");

  const { data: profile } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", user.id)
    .single();

  if (profile?.role !== "admin") {
    return (
      <div className="space-y-2">
        <h1 className="text-xl font-bold">403 — admins only</h1>
        <p className="text-sm text-neutral-400">
          Your account is signed in but does not have the <code>admin</code> role.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold">Admin</h1>
      <ul className="list-disc space-y-1 pl-5 text-neutral-400">
        <li>Event management &mdash; Phase 2</li>
        <li>Board moderation (reports, bans, delete/lock/pin) &mdash; Phase 3</li>
      </ul>
    </div>
  );
}
