"use client";

// Browser-side camera helpers: photo compression and barcode reading.

type Detected = { rawValue: string };
type Detector = { detect(source: CanvasImageSource | ImageBitmap): Promise<Detected[]> };
type DetectorCtor = {
  new(opts?: { formats?: string[] }): Detector;
  getSupportedFormats(): Promise<string[]>;
};

const WANTED = ["ean_13", "ean_8", "upc_a", "upc_e", "code_128", "code_39", "code_93", "itf", "qr_code"];
let detectorPromise: Promise<Detector | null> | null = null;

/** The phone's built-in barcode reader (Android Chrome etc.), or null if unsupported. */
export function getBarcodeDetector(): Promise<Detector | null> {
  if (!detectorPromise) {
    detectorPromise = (async () => {
      const Ctor = (globalThis as unknown as { BarcodeDetector?: DetectorCtor }).BarcodeDetector;
      if (!Ctor) return null;
      try {
        const supported = await Ctor.getSupportedFormats();
        const formats = WANTED.filter((f) => supported.includes(f));
        return formats.length ? new Ctor({ formats }) : null;
      } catch {
        return null;
      }
    })();
  }
  return detectorPromise;
}

export async function readBarcode(source: CanvasImageSource | ImageBitmap): Promise<string | null> {
  const detector = await getBarcodeDetector();
  if (!detector) return null;
  try {
    const found = await detector.detect(source);
    return found[0]?.rawValue?.trim() || null;
  } catch {
    return null;
  }
}

/** True when the live camera (getUserMedia) is usable — needs https or localhost. */
export function canUseLiveCamera() {
  return typeof navigator !== "undefined" && !!navigator.mediaDevices?.getUserMedia && window.isSecureContext;
}

function toDataUrl(source: CanvasImageSource, w: number, h: number, max = 480, quality = 0.72) {
  const scale = Math.min(1, max / Math.max(w, h));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(w * scale);
  canvas.height = Math.round(h * scale);
  canvas.getContext("2d")!.drawImage(source, 0, 0, canvas.width, canvas.height);
  const webp = canvas.toDataURL("image/webp", quality);
  return webp.startsWith("data:image/webp") ? webp : canvas.toDataURL("image/jpeg", quality);
}

/** Compress a picked/captured file to a small square-ish photo; also try to read a barcode in it. */
export async function processPhotoFile(file: File): Promise<{ photo: string; barcode: string | null }> {
  const bitmap = await createImageBitmap(file);
  try {
    const barcode = await readBarcode(bitmap);
    return { photo: toDataUrl(bitmap, bitmap.width, bitmap.height), barcode };
  } finally {
    bitmap.close();
  }
}

/** Grab the current video frame as a compressed photo. */
export function captureFrame(video: HTMLVideoElement) {
  return toDataUrl(video, video.videoWidth, video.videoHeight);
}

export function buzz(ms = 60) {
  try {
    navigator.vibrate?.(ms);
  } catch {
    /* not supported */
  }
}
