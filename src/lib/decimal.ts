/**
 * Helpers for typed numbers (quantity, price, amount). The text a person is
 * typing is kept as text until it is a finished number, so "1." or "0.0"
 * never lose their dot while typing.
 */

/** True when `text` is an acceptable partial entry with at most `places` decimals. */
export function isDecimalDraft(text: string, places = 3) {
  return new RegExp(`^\\d*(\\.\\d{0,${places}})?$`).test(text);
}

/** Number for a finished entry, or null when it is empty or not a number yet. */
export function parseDecimal(text: string): number | null {
  const t = text.trim();
  if (t === "" || t === ".") return null;
  const n = Number(t);
  return Number.isFinite(n) ? n : null;
}

/** Text to show for a number that came from outside (buttons, defaults). */
export function decimalText(n: number | null | undefined) {
  if (n == null || !Number.isFinite(n)) return "";
  return String(Math.round(n * 1000) / 1000);
}
