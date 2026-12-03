import Link from "next/link";
import { getViewer } from "@/lib/auth/session";

export const metadata = { title: "Events" };

export default async function EventsPage() {
  const viewer = await getViewer();

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold">Events</h1>
      <p className="max-w-prose text-muted">
        Placeholder (parked for post-v1). Browse / detail / register / save for the favors
        the game team offers fans. Browsing stays public; registering and saving require an
        account.
      </p>
      <p className="text-sm text-faint">
        {viewer ? (
          <>You are signed in as {viewer.username}.</>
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
