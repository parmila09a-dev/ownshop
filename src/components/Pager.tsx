import Link from "next/link";
import { buttonClass } from "./ui";

export const PAGE_SIZE = 30;

export function pageFrom(sp: Record<string, string | string[] | undefined>) {
  const p = Number(typeof sp.page === "string" ? sp.page : 1);
  return Number.isFinite(p) && p >= 1 ? Math.floor(p) : 1;
}

export function Pager({
  basePath,
  params,
  page,
  total,
}: {
  basePath: string;
  params: Record<string, string | string[] | undefined>;
  page: number;
  total: number;
}) {
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  if (pages <= 1) return null;
  const href = (p: number) => {
    const next = new URLSearchParams();
    for (const [k, v] of Object.entries(params)) if (typeof v === "string" && k !== "page") next.set(k, v);
    next.set("page", String(p));
    return `${basePath}?${next.toString()}`;
  };
  return (
    <div className="flex items-center justify-between gap-2 pt-4 text-sm text-ink-3">
      <span>
        Page {page} of {pages}
      </span>
      <div className="flex gap-2">
        {page > 1 && (
          <Link href={href(page - 1)} className={buttonClass("secondary", "sm")}>
            Previous
          </Link>
        )}
        {page < pages && (
          <Link href={href(page + 1)} className={buttonClass("secondary", "sm")}>
            Next
          </Link>
        )}
      </div>
    </div>
  );
}
