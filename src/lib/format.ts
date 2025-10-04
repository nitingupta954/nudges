import { differenceInCalendarDays, format, formatDistanceToNowStrict } from "date-fns";
import type { Job } from "@/types";

export function formatSalary(job: Pick<Job, "salaryMin" | "salaryMax" | "salaryCurrency">): string | null {
  const { salaryMin: min, salaryMax: max } = job;
  if (!min && !max) return null;
  const money = new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: job.salaryCurrency || "USD",
    notation: "compact",
    maximumFractionDigits: 1,
  });
  if (min && max) return `${money.format(min)} – ${money.format(max)}`;
  return max ? `Up to ${money.format(max)}` : `From ${money.format(min!)}`;
}

export const timeAgo = (date: string) => formatDistanceToNowStrict(new Date(date), { addSuffix: true });
export const shortDate = (date: string) => format(new Date(date), "MMM d, yyyy");

/** "Closes today", "Closes in 3 days", "Closed"; null without a closing date. */
export function closingLabel(closingDate: string | null): { text: string; urgent: boolean } | null {
  if (!closingDate) return null;
  const date = new Date(closingDate);
  if (date.getTime() < Date.now()) return { text: "Closed", urgent: false };
  const days = differenceInCalendarDays(date, new Date());
  if (days === 0) return { text: "Closes today", urgent: true };
  if (days === 1) return { text: "Closes tomorrow", urgent: true };
  if (days <= 7) return { text: `Closes in ${days} days`, urgent: true };
  return { text: `Closes ${format(date, "MMM d")}`, urgent: false };
}

export const initials = (name: string) =>
  name.split(/\s+/).filter(Boolean).slice(0, 2).map((part) => part[0]!.toUpperCase()).join("");

export const titleCase = (text: string) => text.replace(/(^|[\s-])\w/g, (letter) => letter.toUpperCase());

export function jobLocation(job: Pick<Job, "location" | "isRemote">): string {
  if (job.isRemote) return job.location && !/remote/i.test(job.location) ? `Remote · ${job.location}` : "Remote";
  return job.location || "Location not given";
}

export const formatMoney = (amount: number, currency: string) =>
  new Intl.NumberFormat("en-US", { style: "currency", currency, maximumFractionDigits: 0 }).format(amount);
