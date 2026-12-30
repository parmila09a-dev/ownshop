"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { setProductPhoto } from "@/actions/inventory";
import { PhotoBox } from "@/components/camera/PhotoBox";

/** Item photo that saves as soon as a new one is taken. */
export function PhotoEditor({ productId, url, canEdit }: { productId: string; url: string | null; canEdit: boolean }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [error, setError] = useState<string>();
  const [preview, setPreview] = useState<string | null>(null);

  if (!canEdit) {
    return url ? (
      // eslint-disable-next-line @next/next/no-img-element
      <img src={url} alt="" className="aspect-[4/3] w-full rounded-2xl object-cover" />
    ) : null;
  }
  const save = (photo: string | null) =>
    start(async () => {
      const res = await setProductPhoto(productId, photo);
      if (!res.ok) return setError(res.error);
      setError(undefined);
      router.refresh();
    });

  return (
    <div>
      <PhotoBox
        photo={preview}
        existingUrl={url}
        label="Add a photo"
        onPhoto={(p) => {
          setPreview(p);
          save(p);
        }}
        onRemove={() => {
          setPreview(null);
          save(null);
        }}
      />
      {pending && <p className="mt-1 text-[12px] text-ink-3">Saving photo…</p>}
      {error && <p className="mt-1 text-[12px] text-bad">{error}</p>}
    </div>
  );
}
