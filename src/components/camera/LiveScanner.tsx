"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Camera, ScanBarcode, X } from "lucide-react";
import { buzz, canUseLiveCamera, captureFrame, getBarcodeDetector, processPhotoFile, readBarcode } from "@/lib/camera";

export type ScanResult = { barcode: string | null; photo: string | null };

/**
 * Full-screen camera. Reads barcodes continuously (each new code calls
 * onScan once) and has a shutter button to snap an item that has no barcode.
 * Falls back to the phone's camera app when the live camera is unavailable.
 */
export function LiveScanner({
  open,
  onClose,
  onScan,
  onSnap,
  footer,
  hint = "Point at a barcode, or tap the button to take a photo",
}: {
  open: boolean;
  onClose: () => void;
  /** A barcode was read. Return true to keep scanning. */
  onScan: (barcode: string, frame: string | null) => boolean | void;
  /** Shutter pressed (or a photo was picked in fallback mode). */
  onSnap: (r: ScanResult) => void;
  footer?: React.ReactNode;
  hint?: string;
}) {
  const video = useRef<HTMLVideoElement>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  const [status, setStatus] = useState<"starting" | "live" | "fallback">("starting");
  const [canScan, setCanScan] = useState(false);
  const lastCode = useRef<{ code: string; at: number } | null>(null);
  const onScanRef = useRef(onScan);
  useEffect(() => {
    onScanRef.current = onScan;
  });

  useEffect(() => {
    if (!open) return;
    let stream: MediaStream | null = null;
    let stopped = false;
    let timer: ReturnType<typeof setTimeout> | undefined;

    (async () => {
      if (!canUseLiveCamera()) {
        setStatus("fallback");
        return;
      }
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: "environment" }, width: { ideal: 1280 }, height: { ideal: 720 } },
          audio: false,
        });
        if (stopped) return stream.getTracks().forEach((t) => t.stop());
        const v = video.current!;
        v.srcObject = stream;
        await v.play();
        setStatus("live");
        const detector = await getBarcodeDetector();
        setCanScan(!!detector);
        if (!detector) return;
        const tick = async () => {
          if (stopped) return;
          if (v.readyState >= 2) {
            const code = await readBarcode(v);
            const now = Date.now();
            // Ignore the same code for 2.5s so one packet isn't added repeatedly.
            if (code && !(lastCode.current && lastCode.current.code === code && now - lastCode.current.at < 2500)) {
              lastCode.current = { code, at: now };
              buzz();
              const keep = onScanRef.current(code, captureFrame(v));
              if (keep === false) return;
            }
          }
          timer = setTimeout(tick, 250);
        };
        tick();
      } catch {
        setStatus("fallback");
      }
    })();

    return () => {
      stopped = true;
      clearTimeout(timer);
      stream?.getTracks().forEach((t) => t.stop());
      setStatus("starting");
    };
  }, [open]);

  if (!open || typeof document === "undefined") return null;

  const snap = () => {
    if (status === "live" && video.current) {
      onSnap({ barcode: null, photo: captureFrame(video.current) });
    } else {
      fileInput.current?.click();
    }
  };

  return createPortal(
    <div className="fixed inset-0 z-50 flex flex-col bg-black text-white">
      <input suppressHydrationWarning
        ref={fileInput}
        type="file"
        accept="image/*"
        capture="environment"
        className="hidden"
        onChange={async (e) => {
          const f = e.target.files?.[0];
          if (!f) return;
          const r = await processPhotoFile(f);
          e.target.value = "";
          if (r.barcode) {
            buzz();
            onScanRef.current(r.barcode, r.photo);
          } else onSnap({ barcode: null, photo: r.photo });
        }}
      />
      <div className="pt-safe"><div className="flex items-center gap-2 px-3 py-2">
        <button suppressHydrationWarning onClick={onClose} className="grid size-11 place-items-center rounded-full bg-white/10" aria-label="Close camera">
          <X className="size-6" />
        </button>
        <div className="flex-1 text-center text-[15px] font-medium">Camera</div>
        <div className="size-11" />
      </div></div>

      <div className="relative flex-1 overflow-hidden">
        <video ref={video} playsInline muted className={status === "live" ? "absolute inset-0 size-full object-cover" : "hidden"} />
        {status === "live" && canScan && (
          <div className="pointer-events-none absolute inset-0 grid place-items-center">
            <div className="h-40 w-72 max-w-[80%] rounded-2xl border-2 border-white/80 shadow-[0_0_0_9999px_rgba(0,0,0,0.35)]" />
          </div>
        )}
        {status !== "live" && (
          <div className="absolute inset-0 grid place-items-center px-8 text-center">
            {status === "starting" ? (
              <p className="text-white/70">Starting camera…</p>
            ) : (
              <div>
                <ScanBarcode className="mx-auto mb-3 size-12 text-white/60" />
                <p className="font-medium">Tap the button below to open the camera</p>
                <p className="mt-1 text-sm text-white/60">Take a photo of the barcode or the item.</p>
              </div>
            )}
          </div>
        )}
      </div>

      <div className="pb-safe bg-black"><div className="px-4 pt-3 pb-4">
        {footer}
        <p className="mb-3 text-center text-[13px] text-white/70">
          {status === "live" && !canScan ? "Barcode reading isn't supported on this phone. Take a photo instead." : hint}
        </p>
        <div className="flex justify-center">
          <button suppressHydrationWarning
            onClick={snap}
            aria-label="Take photo"
            className="grid size-18 place-items-center rounded-full border-4 border-white/80 bg-white/10 active:scale-95"
          >
            <span className="grid size-14 place-items-center rounded-full bg-white text-black">
              <Camera className="size-6" />
            </span>
          </button>
        </div>
      </div></div>
    </div>,
    document.body,
  );
}
