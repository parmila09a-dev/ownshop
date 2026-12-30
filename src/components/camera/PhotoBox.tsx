"use client";

import { useRef, useState } from "react";
import { Camera, RefreshCw, X } from "lucide-react";
import { processPhotoFile } from "@/lib/camera";
import { cx } from "../ui";

/**
 * Big tap-to-take-photo box. Uses the phone's own camera app (works on every
 * phone, even over plain http), then compresses the photo and looks for a
 * barcode in it.
 */
export function PhotoBox({
  photo,
  existingUrl,
  onPhoto,
  onRemove,
  className,
  label = "Take photo",
}: {
  photo: string | null;
  existingUrl?: string | null;
  onPhoto: (photo: string, barcode: string | null) => void;
  onRemove?: () => void;
  className?: string;
  label?: string;
}) {
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();
  const shown = photo ?? existingUrl ?? null;

  const pick = async (file?: File) => {
    if (!file) return;
    setBusy(true);
    setError(undefined);
    try {
      const { photo, barcode } = await processPhotoFile(file);
      onPhoto(photo, barcode);
    } catch {
      setError("Could not read that photo. Try again.");
    } finally {
      setBusy(false);
      if (input.current) input.current.value = "";
    }
  };

  return (
    <div className={className}>
      <input suppressHydrationWarning
        ref={input}
        type="file"
        accept="image/*"
        capture="environment"
        className="hidden"
        onChange={(e) => pick(e.target.files?.[0])}
      />
      <button suppressHydrationWarning
        type="button"
        onClick={() => input.current?.click()}
        className={cx(
          "relative grid w-full place-items-center overflow-hidden rounded-2xl border-2 border-dashed transition-colors",
          shown ? "border-transparent bg-surface-3" : "border-line-strong bg-surface-2 hover:border-brand",
          "aspect-[4/3]",
        )}
      >
        {shown ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={shown} alt="Item photo" className="size-full object-cover" />
        ) : (
          <span className="flex flex-col items-center gap-2 text-ink-2">
            <span className="grid size-14 place-items-center rounded-full bg-brand text-brand-ink">
              <Camera className="size-7" />
            </span>
            <span className="text-[15px] font-medium">{busy ? "Reading photo…" : label}</span>
            <span className="text-[12px] text-ink-3">Optional, but makes billing faster</span>
          </span>
        )}
        {shown && (
          <span className="absolute right-2 bottom-2 flex items-center gap-1 rounded-full bg-black/60 px-3 py-1.5 text-[13px] font-medium text-white">
            <RefreshCw className="size-3.5" /> {busy ? "Reading…" : "Retake"}
          </span>
        )}
      </button>
      {shown && onRemove && (
        <button suppressHydrationWarning type="button" onClick={onRemove} className="mt-1.5 inline-flex items-center gap-1 text-[13px] text-ink-3 hover:text-bad">
          <X className="size-3.5" /> Remove photo
        </button>
      )}
      {error && <p className="mt-1 text-[12px] text-bad">{error}</p>}
    </div>
  );
}
