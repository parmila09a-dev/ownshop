import { cx } from "./ui";

/** Two letters from the item name, the way a shopkeeper would shorten it: "Aashirvaad Atta 5kg" → "AA". */
export function monogram(name: string) {
  const words = name
    .trim()
    .split(/\s+/)
    .filter((w) => /^[\p{L}]/u.test(w));
  if (words.length === 0) return name.trim().slice(0, 2).toUpperCase() || "?";
  if (words.length === 1) return words[0].slice(0, 2).toUpperCase();
  return (words[0][0] + words[1][0]).toUpperCase();
}

/** Product photo, or a plain two-letter tile when there is no photo. */
export function ProductThumb({
  id,
  name,
  imageVersion,
  className,
}: {
  id: string;
  name: string;
  imageVersion: number;
  className?: string;
}) {
  if (imageVersion > 0) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={`/api/products/${id}/image?v=${imageVersion}`}
        alt=""
        loading="lazy"
        className={cx("shrink-0 rounded-lg bg-surface-3 object-cover", className ?? "size-11")}
      />
    );
  }
  return (
    <div
      aria-hidden
      className={cx(
        "grid shrink-0 place-items-center rounded-lg border border-line bg-surface-2 text-[13px] font-semibold tracking-tight text-ink-2",
        className ?? "size-11",
      )}
    >
      {monogram(name)}
    </div>
  );
}
