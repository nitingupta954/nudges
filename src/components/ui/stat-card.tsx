import { cn } from "@/lib/utils";
import { TrendIndicator } from "./trend-indicator";

interface StatCardProps {
    title: string;
    value: string | number;
    trend?: number;
    trendLabel?: string;
    className?: string;
    description?: string;
}

export function StatCard({ title, value, trend, trendLabel, className, description }: StatCardProps) {
    return (
        <div className={cn("rounded-[1.5rem] border border-border/70 glass p-5 shadow-card", className)}>
            <div className="flex items-start justify-between gap-3">
                <div>
                    <p className="text-sm text-muted-foreground">{title}</p>
                    <p className="mt-1 font-display text-4xl font-medium tabular-nums">{value}</p>
                </div>
            </div>
            {(trend !== undefined || description) && (
                <div className="mt-3 flex flex-wrap items-center gap-2">
                    {trend !== undefined && <TrendIndicator value={trend} label={trendLabel} />}
                    {description && <p className="text-xs text-muted-foreground">{description}</p>}
                </div>
            )}
        </div>
    );
}
