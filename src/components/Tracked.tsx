"use client";

import Link from "next/link";
import { useEffect, useRef } from "react";
import { track } from "@/lib/analytics";

type Params = Parameters<typeof track>[1];

/** A Link that records a GA event when clicked. */
export function TrackedLink({
  event,
  params,
  ...props
}: React.ComponentProps<typeof Link> & { event: string; params?: Params }) {
  return (
    <Link
      {...props}
      onClick={(e) => {
        track(event, params);
        props.onClick?.(e);
      }}
    />
  );
}

/** Records a GA event once when rendered (e.g. a search results page). */
export function TrackOnce({ event, params }: { event: string; params?: Params }) {
  const key = JSON.stringify([event, params]);
  const sent = useRef<string | null>(null);
  useEffect(() => {
    if (sent.current === key) return;
    sent.current = key;
    track(event, params);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  return null;
}
