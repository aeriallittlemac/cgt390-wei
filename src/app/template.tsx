// Re-mounts on every navigation: the main menu's white swoosh sweeps across, then the
// page flies in (animations in globals.css; off under prefers-reduced-motion).
export default function Template({ children }: { children: React.ReactNode }) {
  return (
    <>
      <div aria-hidden className="swoosh" />
      <div className="page-in">{children}</div>
    </>
  );
}
