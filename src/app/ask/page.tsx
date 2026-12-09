import Link from "next/link";
import { AskArchive } from "@/components/ask/AskArchive";
import { randomCharacter } from "@/components/game/characters";
import { chatConfigured } from "@/lib/chat/ask";

export const metadata = {
  title: "Ask the archive",
  description:
    "Ask a question about I Wanna Be and get a short answer drawn from the community board's own posts, with links to each source post.",
};
export const dynamic = "force-dynamic";

export default function AskPage() {
  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <header className="space-y-1">
        <h1 className="text-2xl uppercase">Ask the archive</h1>
        <p className="text-sm text-muted">
          An AI assistant (running on Purdue&apos;s GenAI Studio) answers from posts on this board,
          and links the posts it used. It can be wrong, so check the sources. Your question is sent
          to GenAI Studio along with the matching posts; it isn&apos;t saved here, so don&apos;t
          include personal info. Prefer keywords?{" "}
          <Link href="/search" className="text-accent underline">Search</Link> instead.
        </p>
      </header>
      <AskArchive c={randomCharacter([], { withAlt: true })} enabled={chatConfigured()} />
    </div>
  );
}
