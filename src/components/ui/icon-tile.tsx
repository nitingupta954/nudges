import type { ComponentType } from "react";
import { cn } from "@/lib/utils";

const TONES = { amber: "bg-gold text-ink", dark: "bg-ink text-gold", light: "bg-secondary text-brand" };
const SIZES = { sm: "size-10 rounded-xl [&>svg]:size-5", md: "size-12 rounded-2xl [&>svg]:size-6" };

interface IconTileProps {
  icon: ComponentType<{ "aria-hidden"?: boolean }>;
  tone?: keyof typeof TONES;
  size?: keyof typeof SIZES;
  className?: string;
}

/** Line icon on a flat tile. */
export function IconTile({ icon: Icon, tone = "amber", size = "md", className }: IconTileProps) {
  return <span className={cn("relative grid shrink-0 place-items-center", TONES[tone], SIZES[size], className)}><Icon aria-hidden /></span>;
}
