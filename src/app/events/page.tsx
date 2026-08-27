import Link from "next/link";
import { createClient } from "@/lib/supabase/server";

export const metadata = { title: "Events" };

export default async function EventsPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold">Events</h1>
      <p className="max-w-prose text-neutral-400">
        Placeholder. Phase 2 builds browse / detail / register / save / manage for the
        favors the game team offers fans, with capacity + waitlist handling and an admin
        CRUD panel. Browsing stays public; registering and saving require an account.
      </p>
      <p className="text-sm text-neutral-500">
        {user ? (
          <>You are signed in as {user.email}.</>
        ) : (
          <>
            <Link href="/login?next=/events" className="underline">Sign in</Link> to
            register or save events.
          </>
        )}
      </p>
    </div>
  );
}
