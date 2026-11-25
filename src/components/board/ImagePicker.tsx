"use client";

import { useEffect, useId, useState } from "react";
import { formatBytes } from "@/lib/board/format";

export const ACCEPT = "image/jpeg,image/png,image/gif,image/webp";
export const MAX_BYTES = 4 * 1024 * 1024;

/** Pull an image File out of a paste/drop event, if there is one. */
export function imageFromDataTransfer(dt: DataTransfer | null): File | null {
  if (!dt) return null;
  for (const f of Array.from(dt.files)) {
    if (f.type.startsWith("image/")) return f;
  }
  return null;
}

/**
 * Controlled file picker. The File lives in the parent's state (not in the
 * <input>) so the reply box can move between posts without losing it.
 */
export function ImagePicker({
  file,
  onChange,
  required,
}: {
  file: File | null;
  onChange: (f: File | null) => void;
  required?: boolean;
}) {
  const id = useId();
  const [preview, setPreview] = useState<string | null>(null);

  useEffect(() => {
    if (!file) return setPreview(null);
    const url = URL.createObjectURL(file);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  const tooBig = file !== null && file.size > MAX_BYTES;

  return (
    <div className="flex items-center gap-3">
      {preview ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={preview} alt="" className="h-14 w-14 rounded-md border border-line object-cover" />
      ) : (
        <div className="flex h-14 w-14 items-center justify-center rounded-md border border-dashed border-line text-[10px] text-faint">
          {required ? "required" : "image"}
        </div>
      )}
      <div className="min-w-0 flex-1 text-xs">
        <label
          htmlFor={id}
          className="inline-block cursor-pointer rounded-md border border-line px-2.5 py-1 font-medium text-text hover:border-accent"
        >
          {file ? "Change image" : "Attach image"}
        </label>
        <input
          id={id}
          type="file"
          accept={ACCEPT}
          className="sr-only"
          onChange={(e) => {
            onChange(e.target.files?.[0] ?? null);
            e.target.value = "";
          }}
        />
        {file ? (
          <p className={`mt-1 truncate ${tooBig ? "text-danger" : "text-muted"}`}>
            {file.name} · {formatBytes(file.size)}
            {tooBig && " (over 4 MB)"}
            <button type="button" onClick={() => onChange(null)} className="ml-2 underline hover:text-text">
              remove
            </button>
          </p>
        ) : (
          <p className="mt-1 text-faint">JPG, PNG, GIF, WebP · 4 MB · or paste/drop one</p>
        )}
      </div>
    </div>
  );
}
