"use client";

import { useRef, useState, useTransition } from "react";
import { ImagePlus, Store } from "lucide-react";
import { setShopLogo } from "@/actions/shop";
import { processPhotoFile } from "@/lib/camera";
import { Button } from "@/components/ui";

/** Pick or take a photo of the shop logo; it is compressed in the browser and printed on bills. */
export function LogoUpload({ src, shopName }: { src: string | null; shopName: string }) {
  const input = useRef<HTMLInputElement>(null);
  const [preview, setPreview] = useState<string | null>(src);
  const [error, setError] = useState<string>();
  const [pending, start] = useTransition();

  const pick = async (file?: File) => {
    if (!file) return;
    setError(undefined);
    try {
      const { photo } = await processPhotoFile(file);
      start(async () => {
        const res = await setShopLogo(photo);
        if (res.error) setError(res.error);
        else setPreview(photo);
      });
    } catch {
      setError("That image could not be read. Try another one.");
    } finally {
      if (input.current) input.current.value = "";
    }
  };

  return (
    <div className="flex items-center gap-4">
      <input suppressHydrationWarning ref={input} type="file" accept="image/*" className="hidden" onChange={(e) => pick(e.target.files?.[0])} />
      <button suppressHydrationWarning
        type="button"
        onClick={() => input.current?.click()}
        className="grid size-20 shrink-0 place-items-center overflow-hidden rounded-2xl border border-line bg-surface-2"
        aria-label="Change logo"
      >
        {preview ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={preview} alt={`${shopName} logo`} className="size-full object-contain" />
        ) : (
          <Store className="size-8 text-ink-3" />
        )}
      </button>
      <div className="min-w-0">
        <p className="text-[15px] font-medium">Shop logo</p>
        <p className="text-[13px] text-ink-3">Printed at the top of every bill.</p>
        <div className="mt-2 flex gap-2">
          <Button type="button" size="sm" variant="secondary" onClick={() => input.current?.click()} disabled={pending}>
            <ImagePlus className="size-4" /> {pending ? "Saving…" : preview ? "Change" : "Upload logo"}
          </Button>
          {preview && (
            <Button
              type="button"
              size="sm"
              variant="ghost"
              disabled={pending}
              onClick={() =>
                start(async () => {
                  const res = await setShopLogo(null);
                  if (res.error) setError(res.error);
                  else setPreview(null);
                })
              }
            >
              Remove
            </Button>
          )}
        </div>
        {error && <p className="mt-1 text-[13px] text-bad">{error}</p>}
      </div>
    </div>
  );
}
