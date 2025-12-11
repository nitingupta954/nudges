import { Suspense } from "react";
import { PageHeader } from "@/components/layout/page-header";
import { JobBrowser } from "@/features/jobs/components/job-browser";
import { JobGridSkeleton } from "@/features/jobs/components/job-card";

export default function JobsPage() {
  return (
    <>
      <PageHeader title="Open jobs" text="Ranked by how well each one fits you and the people you know." />
      <Suspense fallback={<JobGridSkeleton />}><JobBrowser /></Suspense>
    </>
  );
}
