import { LinkButton } from "@/components/ui";

export default function NotFound() {
  return (
    <div className="grid min-h-dvh place-items-center px-6">
      <div className="text-center">
        <p className="text-sm font-medium text-brand">404</p>
        <h1 className="mt-1 text-xl font-semibold">We couldn&apos;t find that page</h1>
        <p className="mt-1 text-sm text-ink-3">It may have been deleted, or the link is wrong.</p>
        <LinkButton href="/dashboard" className="mt-5">
          Back to dashboard
        </LinkButton>
      </div>
    </div>
  );
}
