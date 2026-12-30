"use client";

import { useState, type ComponentProps, type ReactNode } from "react";
import { Eye, EyeOff, Lock } from "lucide-react";
import { Input, cx } from "@/components/ui";

const big = "h-12 rounded-xl pl-11 text-[15px] lg:h-12 lg:text-[15px]";

/** Text box with an icon on the left (sign-in screens). */
export function IconInput({ icon, className, ...props }: ComponentProps<"input"> & { icon: ReactNode }) {
  return (
    <div className="relative">
      <span className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-ink-3 [&_svg]:size-[18px]">{icon}</span>
      <Input suppressHydrationWarning className={cx(big, className)} {...props} />
    </div>
  );
}

/** Password box with a lock icon and a show / hide button. */
export function PasswordInput({ className, ...props }: Omit<ComponentProps<"input">, "type">) {
  const [show, setShow] = useState(false);
  return (
    <div className="relative">
      <span className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-ink-3">
        <Lock className="size-[18px]" />
      </span>
      <Input suppressHydrationWarning type={show ? "text" : "password"} className={cx(big, "pr-11", className)} {...props} />
      <button
        suppressHydrationWarning
        type="button"
        onClick={() => setShow((s) => !s)}
        className="absolute top-1/2 right-2 grid size-9 -translate-y-1/2 place-items-center rounded-lg text-ink-3 hover:text-ink"
        aria-label={show ? "Hide password" : "Show password"}
        aria-pressed={show}
      >
        {show ? <EyeOff className="size-[18px]" /> : <Eye className="size-[18px]" />}
      </button>
    </div>
  );
}

