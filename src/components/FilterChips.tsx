import Link from "next/link";
import { cx } from "./ui";

/** Link-based filter chips that set one search param, keeping the others. */
export function FilterChips({
  basePath,
  param,
  current,
  options,
  params,
}: {
  basePath: string;
  param: string;
  current: string;
  options: { value: string; label: string; count?: number }[];
  params: Record<string, string | string[] | undefined>;
}) {
  return (
    <div className="-mx-4 flex gap-2 overflow-x-auto px-4 lg:mx-0 lg:flex-wrap lg:px-0">
      {options.map((o) => {
        const next = new URLSearchParams();
        for (const [k, v] of Object.entries(params)) if (typeof v === "string" && k !== param && k !== "page") next.set(k, v);
        if (o.value) next.set(param, o.value);
        const active = current === o.value;
        return (
          <Link
            key={o.value || "__default"}
            href={`${basePath}?${next.toString()}`}
            scroll={false}
            className={cx(
              "shrink-0 rounded-full border px-3 py-1.5 text-[13px] font-medium whitespace-nowrap",
              active ? "border-ink bg-ink text-bg" : "border-line bg-surface text-ink-2 hover:text-ink",
            )}
          >
            {o.label}
            {o.count != null && <span className={cx("ml-1.5", active ? "opacity-70" : "text-ink-3")}>{o.count}</span>}
          </Link>
        );
      })}
    </div>
  );
}
