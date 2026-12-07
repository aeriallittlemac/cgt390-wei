// Shown the moment a link is clicked, while the next page's data loads (Next.js
// prefetches this with each link). Fades in after a beat so quick loads don't flash it.
export default function Loading() {
  return (
    <div className="loading-in flex justify-center py-16" role="status" aria-live="polite">
      <div className="tbox px-6 py-4 font-pixel text-sm uppercase">
        Loading<span className="loading-dots" aria-hidden />
      </div>
    </div>
  );
}
