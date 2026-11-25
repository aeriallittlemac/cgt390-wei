"use client";

import { useEffect, useState } from "react";
import { relativeTime } from "@/lib/board/format";

/** "3m ago" with the exact time on hover; ticks every 30 s. */
export function RelativeTime({ iso, className }: { iso: string; className?: string }) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 30_000);
    return () => clearInterval(id);
  }, []);
  return (
    <time
      dateTime={iso}
      title={new Date(iso).toLocaleString()}
      className={className}
      suppressHydrationWarning
    >
      {relativeTime(iso, now)}
    </time>
  );
}
