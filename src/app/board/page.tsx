export const metadata = { title: "Board" };

export default function BoardPage() {
  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold">Board</h1>
      <p className="max-w-prose text-neutral-400">
        Placeholder. Phase 3 builds the anonymous message board: boards &rarr; thread
        catalog &rarr; thread view, optional names and tripcodes, one image per post,
        bump and thread limits, and a full anti-abuse layer (rate limiting, Turnstile,
        image processing, wordfilter, bans, report queue, moderation UI).
      </p>
      <p className="text-sm text-neutral-500">No account is ever required here.</p>
    </div>
  );
}
