import Link from "next/link";
import type { ReactNode } from "react";
import { ChevronLeft } from "lucide-react";

/**
 * Phones: a sticky app bar. Main tabs (`large`) get a big title; inner pages
 * get a compact bar with a back arrow.
 * Larger screens: a roomy page title row with full action buttons.
 */
export function PageHeader({
  title,
  subtitle,
  back,
  actions,
  mobileActions,
  large,
}: {
  title: ReactNode;
  subtitle?: ReactNode;
  back?: string;
  actions?: ReactNode;
  /** Compact actions for the phone app bar; defaults to none. */
  mobileActions?: ReactNode;
  /** Big title for the main tabs (Home, Items, Udhaar, More). */
  large?: boolean;
}) {
  return (
    <>
      <header className="pt-safe sticky top-0 z-30 border-b border-line bg-bg/90 backdrop-blur-md lg:hidden">
        {large ? (
          <div className="flex items-end gap-2 px-4 pt-3 pb-2.5">
            <div className="min-w-0 flex-1">
              <h1 className="font-display truncate text-[28px] leading-tight font-semibold tracking-tight">{title}</h1>
              {subtitle && <p className="truncate text-[13px] text-ink-3">{subtitle}</p>}
            </div>
            <div className="flex items-center gap-1 pb-0.5">{mobileActions}</div>
          </div>
        ) : (
          <div className="flex h-14 items-center gap-1 px-2">
            {back ? (
              <Link href={back} className="grid size-10 place-items-center rounded-full text-ink-2 active:bg-surface-3" aria-label="Back">
                <ChevronLeft className="size-6" />
              </Link>
            ) : (
              <div className="w-2" />
            )}
            <div className="min-w-0 flex-1">
              <h1 className="truncate text-[17px] font-semibold">{title}</h1>
              {subtitle && <p className="-mt-0.5 truncate text-[12px] text-ink-3">{subtitle}</p>}
            </div>
            <div className="flex items-center gap-1 pr-1">{mobileActions}</div>
          </div>
        )}
      </header>

      <div className="hidden items-end justify-between gap-4 px-8 pt-8 pb-6 lg:flex">
        <div className="min-w-0">
          {back && (
            <Link href={back} className="mb-1 inline-flex items-center gap-1 text-[13px] text-ink-3 hover:text-ink">
              <ChevronLeft className="size-4" /> Back
            </Link>
          )}
          <h1 className="font-display truncate text-[30px] leading-tight font-semibold tracking-tight">{title}</h1>
          {subtitle && <p className="mt-1 text-sm text-ink-3">{subtitle}</p>}
        </div>
        {actions && <div className="flex shrink-0 items-center gap-2">{actions}</div>}
      </div>
    </>
  );
}

/** Standard page body padding for both layouts (room at the bottom for the floating tab bar). */
export function PageBody({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <div className={`px-4 pt-4 pb-32 md:px-6 md:pb-10 lg:px-8 lg:pt-0 ${className}`}>{children}</div>;
}
