"use client";

import { AlertTriangle } from "lucide-react";
import { Button, LinkButton } from "@/components/ui";

export default function AppError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <div className="grid min-h-[70dvh] place-items-center px-6">
      <div className="max-w-sm text-center">
        <div className="mx-auto mb-3 grid size-12 place-items-center rounded-2xl bg-bad-soft text-bad">
          <AlertTriangle className="size-6" />
        </div>
        <h1 className="text-lg font-semibold">Something went wrong</h1>
        <p className="mt-1 text-sm text-ink-3">{error.message.includes("permission") ? error.message : "Please try again. If it keeps happening, reload the app."}</p>
        <div className="mt-5 flex justify-center gap-2">
          <Button variant="secondary" onClick={reset}>
            Try again
          </Button>
          <LinkButton href="/dashboard">Go to dashboard</LinkButton>
        </div>
      </div>
    </div>
  );
}
