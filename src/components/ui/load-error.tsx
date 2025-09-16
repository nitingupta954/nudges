"use client";

import { WarningCircle } from "@phosphor-icons/react";
import { errorMessage } from "@/lib/api";
import { Button } from "./button";

export function LoadError({ error, onRetry }: { error: unknown; onRetry?: () => void }) {
  return (
    <div role="alert" className="flex flex-col items-center gap-3 rounded-[1.5rem] border glass p-8 text-center shadow-card">
      <WarningCircle size={36} weight="duotone" className="text-destructive" aria-hidden />
      <p>{errorMessage(error)}</p>
      {onRetry && <Button variant="outline" size="sm" onClick={onRetry}>Try again</Button>}
    </div>
  );
}
