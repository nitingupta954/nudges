"use client";

import { useState } from "react";
import { Confetti, Crown, Fire, Handshake, IdentificationCard, LockSimple, Medal, ShareNetwork, Star, Trophy, UsersThree, type Icon } from "@phosphor-icons/react";
import { PageHeader } from "@/components/layout/page-header";
import { LoadError } from "@/components/ui/load-error";
import { Skeleton } from "@/components/ui/skeleton";
import { useAchievements, useLeaderboard, type Period } from "@/features/gamification/use-achievements";
import { initials } from "@/lib/format";
import { cn } from "@/lib/utils";

const BADGE_ICONS: Record<string, Icon> = {
  "first-referral": Handshake, connector: ShareNetwork, "super-connector": UsersThree, "talent-spotter": Star,
  "first-hire": Confetti, "dream-team": Crown, "on-a-roll": Fire, "all-set": IdentificationCard,
};
const PERIODS: Record<Period, string> = { week: "This week", month: "This month", all: "All time" };

export default function AchievementsPage() {
  const [period, setPeriod] = useState<Period>("month");
  const { data, error, refetch } = useAchievements();
  const board = useLeaderboard(period);

  if (error) return <LoadError error={error} onRetry={() => void refetch()} />;
  if (!data) return <Skeleton className="h-96 rounded-[2rem]" />;
  const { level } = data;
  const progress = level.next ? Math.round((data.points / (data.points + level.pointsToNext)) * 100) : 100;

  return (
    <>
      <PageHeader title="Achievements" text="You earn points when you refer someone, and more as they move forward." />
      <div className="grid items-start gap-5 lg:grid-cols-[1.4fr_1fr]">
        <div className="space-y-5">
          <section className="brand-gradient rounded-[2rem] p-6 text-white shadow-card sm:p-8">
            <div className="flex flex-wrap items-center gap-6">
              <span className="grid size-20 place-items-center rounded-3xl bg-gold text-ink"><Trophy size={44} weight="duotone" aria-hidden /></span>
              <div className="min-w-48 flex-1">
                <h2 className="text-3xl">{level.name}</h2>
                <p className="text-white/90">{data.points} points{data.streak > 0 && ` · ${data.streak}-week streak`}</p>
                <div className="mt-4 h-3 rounded-full bg-white/20"><div className="h-full rounded-full bg-gold" style={{ width: `${progress}%` }} /></div>
                <p className="mt-2 text-sm text-white/90">{level.next ? `${level.pointsToNext} points to ${level.next}` : "You have reached the top level"}</p>
              </div>
            </div>
          </section>
          <section>
            <h2 className="mb-4 text-2xl">Badges</h2>
            <ul className="grid grid-cols-2 gap-4 sm:grid-cols-3">
              {data.badges.map((badge) => {
                const BadgeIcon = BADGE_ICONS[badge.id] ?? Medal;
                return (
                  <li key={badge.id} className="glass flex flex-col items-center rounded-[1.5rem] p-5 text-center shadow-card">
                    <span className={cn("relative grid size-16 place-items-center rounded-full", badge.earned ? "bg-gold text-ink" : "bg-muted text-muted-foreground")}>
                      <BadgeIcon size={34} weight="duotone" aria-hidden />
                      {!badge.earned && <LockSimple size={16} weight="fill" className="absolute -right-0.5 bottom-0" aria-label="Not earned yet" />}
                    </span>
                    <h3 className="mt-3 text-sm font-semibold">{badge.name}</h3>
                    <p className="mt-0.5 text-xs text-muted-foreground">{badge.description}</p>
                    {!badge.earned && <p className="mt-2 text-xs font-semibold tabular-nums">{Math.min(badge.progress, badge.target)} of {badge.target}</p>}
                  </li>
                );
              })}
            </ul>
          </section>
        </div>
        <section className="glass rounded-[2rem] p-6 shadow-card">
          <h2 className="text-2xl">Leaderboard</h2>
          <div className="my-4 flex gap-1 rounded-full bg-muted p-1" role="group" aria-label="Period">
            {(Object.keys(PERIODS) as Period[]).map((key) => (
              <button key={key} type="button" aria-pressed={period === key} onClick={() => setPeriod(key)} className={cn("h-10 flex-1 rounded-full text-xs font-semibold", period === key && "bg-ink text-white")}>{PERIODS[key]}</button>
            ))}
          </div>
          {board.error ? <LoadError error={board.error} /> : !board.data ? <Skeleton className="h-52 rounded-2xl" /> : board.data.leaders.length === 0 ? (
            <p className="py-8 text-center text-sm text-muted-foreground">No referrals in this period yet.</p>
          ) : (
            <ol className="space-y-1">
              {board.data.leaders.map((leader) => (
                <li key={leader.userId} className={cn("flex items-center gap-3 rounded-2xl p-3", leader.isYou && "bg-secondary")}>
                  <span className="w-6 text-center font-semibold tabular-nums">{leader.rank}</span>
                  <span className={cn("grid size-10 place-items-center rounded-full text-xs font-bold", leader.rank === 1 ? "bg-gold text-ink" : "bg-ink text-white")}>{initials(leader.name)}</span>
                  <span className="min-w-0 flex-1"><span className="block truncate text-sm font-semibold">{leader.isYou ? "You" : leader.name}</span><span className="text-xs text-muted-foreground">{leader.referrals} {leader.referrals === 1 ? "referral" : "referrals"}, {leader.hires} hired</span></span>
                  <span className="font-semibold tabular-nums">{leader.points}</span>
                </li>
              ))}
            </ol>
          )}
        </section>
      </div>
    </>
  );
}
