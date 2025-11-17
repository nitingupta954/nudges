import { STATUS_META } from "@/lib/labels";
import { cn } from "@/lib/utils";
import type { ReferralStatus } from "@/types";

export function StatusBadge({ status, className }: { status: ReferralStatus; className?: string }) {
  const { label, badge } = STATUS_META[status];
  return <span className={cn("inline-flex h-7 w-fit items-center whitespace-nowrap rounded-full px-3 text-xs font-semibold", badge, className)}>{label}</span>;
}
