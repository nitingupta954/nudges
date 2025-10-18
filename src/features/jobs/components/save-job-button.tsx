"use client";

import { BookmarkSimple } from "@phosphor-icons/react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { useJobActions } from "@/features/jobs/hooks/use-jobs";
import { errorMessage } from "@/lib/api";
import type { Job } from "@/types";

export function SaveJobButton({ job, withLabel = false }: { job: Pick<Job, "id" | "title" | "isSaved">; withLabel?: boolean }) {
  const { setSaved } = useJobActions();
  // Show the new state while the request is on its way
  const saved = setSaved.isPending ? setSaved.variables.saved : Boolean(job.isSaved);
  return (
    <Button
      type="button"
      variant={withLabel ? "outline" : "ghost"}
      size={withLabel ? "default" : "icon"}
      aria-pressed={saved}
      aria-label={withLabel ? undefined : `Save ${job.title}`}
      disabled={setSaved.isPending}
      onClick={() => setSaved.mutate({ id: job.id, saved: !saved }, { onError: (error) => toast.error(errorMessage(error)) })}
    >
      <BookmarkSimple className="size-5.5 text-brand" weight={saved ? "fill" : "regular"} aria-hidden />
      {withLabel && (saved ? "Saved" : "Save")}
    </Button>
  );
}
