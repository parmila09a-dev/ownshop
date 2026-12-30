"use client";

import { useEffect, useState, type ReactNode } from "react";
import { CheckCircle2, XCircle } from "lucide-react";
import { checkLoginId } from "@/actions/auth";
import { LOGIN_ID_RULES, loginIdProblem, normaliseLoginId } from "@/lib/loginId";
import { Field, Input, cx } from "@/components/ui";
import { IconInput } from "@/components/auth/AuthInputs";

/**
 * Shop ID box: lowercases as you type, checks the format at once and
 * asks the server whether the ID is free (after a short pause).
 */
export function ShopIdInput({
  label = "Shop ID",
  error,
  defaultValue = "",
  current,
  autoFocus,
  icon,
  placeholder = "e.g. pooja.collection",
  hideHint,
}: {
  /** Show this icon inside the box (sign-in screens). */
  icon?: ReactNode;
  placeholder?: string;
  label?: string;
  error?: string;
  defaultValue?: string;
  /** The user's present ID (Settings): not reported as "taken". */
  current?: string;
  autoFocus?: boolean;
  hideHint?: boolean;
}) {
  const [value, setValue] = useState(defaultValue);
  const [remote, setRemote] = useState<{ id: string; ok: boolean; message: string } | null>(null);
  const id = normaliseLoginId(value);
  const formatProblem = id ? loginIdProblem(id) : null;

  useEffect(() => {
    if (!id || formatProblem || id === current) return;
    const t = setTimeout(async () => {
      const r = await checkLoginId(id);
      setRemote({ id, ...r });
    }, 350);
    return () => clearTimeout(t);
  }, [id, formatProblem, current]);

  const status =
    !id || id === current
      ? null
      : formatProblem
        ? { ok: false, message: formatProblem }
        : remote && remote.id === id
          ? remote
          : { ok: true, message: "Checking…", pending: true };

  const inputProps = {
    name: "loginId",
    value,
    onChange: (e: React.ChangeEvent<HTMLInputElement>) => setValue(e.target.value.toLowerCase().replace(/\s+/g, "")),
    autoComplete: "username",
    autoCapitalize: "none",
    autoCorrect: "off",
    spellCheck: false,
    maxLength: 30,
    placeholder,
    required: true,
    autoFocus,
    "aria-invalid": status && !status.ok ? true : undefined,
  } as const;

  return (
    <Field label={label} error={error} hint={!hideHint && !status && !error ? LOGIN_ID_RULES : undefined}>
      {icon ? <IconInput icon={icon} {...inputProps} /> : <Input suppressHydrationWarning {...inputProps} />}
      {status && !error && (
        <span
          className={cx(
            "mt-1.5 flex items-center gap-1.5 text-[13px]",
            "pending" in status ? "text-ink-3" : status.ok ? "text-good" : "text-bad",
          )}
          aria-live="polite"
        >
          {!("pending" in status) && (status.ok ? <CheckCircle2 className="size-3.5" /> : <XCircle className="size-3.5" />)}
          {status.message}
        </span>
      )}
    </Field>
  );
}
