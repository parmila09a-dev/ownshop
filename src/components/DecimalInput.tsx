"use client";

import { useState, type ComponentProps } from "react";
import { decimalText, isDecimalDraft, parseDecimal } from "@/lib/decimal";
import { cx, inputClass } from "./ui";

type Props = Omit<ComponentProps<"input">, "value" | "defaultValue" | "onChange" | "type"> & {
  value: number | null;
  /** Called with the number whenever the text is a finished number (null when empty). */
  onValue: (n: number | null) => void;
  /** Decimal places allowed while typing (3 for quantities, 2 for money). */
  places?: number;
  /** Skip the standard input styling (for compact steppers). */
  bare?: boolean;
};

/**
 * A number box that keeps what the person types ("1.", "0.0") instead of
 * re-rendering the parsed number, which used to drop the decimal point.
 */
export function DecimalInput({ value, onValue, places = 3, bare, className, onBlur, ...rest }: Props) {
  const [text, setText] = useState(() => decimalText(value));
  const [seen, setSeen] = useState(value);

  // When the value changes, show it — unless the text already means that number
  // (it came from typing), so "1." stays "1." while the person types.
  if (value !== seen) {
    setSeen(value);
    if (parseDecimal(text) !== value) setText(decimalText(value));
  }

  return (
    <input suppressHydrationWarning
      {...rest}
      type="text"
      inputMode="decimal"
      autoComplete="off"
      value={text}
      onChange={(e) => {
        const t = e.target.value.replace(",", ".").replace(/\s/g, "");
        if (!isDecimalDraft(t, places)) return;
        setText(t);
        onValue(parseDecimal(t));
      }}
      onBlur={(e) => {
        // Tidy "1." to "1"; an empty box shows the value the form kept.
        const n = parseDecimal(text);
        setText(decimalText(n ?? value));
        onBlur?.(e);
      }}
      className={bare ? className : cx(inputClass, "tabular", className)}
    />
  );
}
