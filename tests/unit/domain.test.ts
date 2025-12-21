import { pbkdf2Sync } from "node:crypto";
import { describe, expect, it } from "vitest";
import { hashPassword, isOutdatedHash, verifyPassword } from "@/server/auth/session";
import { evaluateBudget, estimateCost } from "@/server/modules/ai/ai.budget.service";
import { buildMailtoLink, textToHtml } from "@/server/modules/email/email.service";
import { getLevel, referralPoints, weeklyStreak } from "@/server/modules/gamification/gamification.service";
import { getTier, scoreMatch, WEIGHTS } from "@/server/modules/matching/matching.service";
import { assignVariant, buildNudgeContent, selectNudgeType } from "@/server/modules/nudges/nudge-content";
import { checkTransition } from "@/server/modules/referrals/referrals.service";

describe("matching", () => {
  const member = {
    skills: ["react"], pastCompanies: ["Stripe"], domains: ["fintech"], industries: [],
    experienceLevel: "SENIOR" as const, yearsOfExperience: 8, location: "Austin, TX",
  };
  const job = {
    domain: "fintech", industry: null, experienceLevel: "SENIOR" as const, minExperience: 5,
    maxExperience: 10, location: "Austin, TX", isRemote: false,
    jobTag: { skills: ["react"], domains: ["fintech"], industry: null, targetCompanies: ["Stripe"] },
  };

  it("uses the documented weights", () => {
    expect(WEIGHTS).toEqual({ skillOverlap: 0.4, companyOverlap: 0.2, industryOverlap: 0.15, seniorityMatch: 0.15, locationProximity: 0.1 });
    expect(scoreMatch(member, job).overall).toBe(100);
  });

  it("drops the company share when there is no company overlap", () => {
    expect(scoreMatch({ ...member, pastCompanies: [] }, job).overall).toBe(80);
  });

  it("shares the company weight out when no companies are named", () => {
    const open = { ...job, jobTag: { ...job.jobTag, targetCompanies: [] } };
    expect(scoreMatch(member, open).overall).toBe(100);
    expect(scoreMatch(member, open).reasons.find((r) => r.type === "skill_match")?.weight).toBeCloseTo(0.5);
  });

  it("has tiers at 70 and 40", () => {
    expect([70, 69, 40, 39].map(getTier)).toEqual(["HIGH", "MEDIUM", "MEDIUM", "LOW"]);
  });
});

describe("passwords", () => {
  it("verifies only the right password and salts each hash", async () => {
    const hash = await hashPassword("secret-password");
    expect(hash).not.toBe(await hashPassword("secret-password"));
    expect(await verifyPassword("secret-password", hash)).toBe(true);
    expect(await verifyPassword("other-password", hash)).toBe(false);
    expect(isOutdatedHash(hash)).toBe(false);
  });

  it("still accepts older hashes, and marks them for replacement", async () => {
    const old = `abcd:${pbkdf2Sync("secret-password", "abcd", 10_000, 64, "sha512").toString("hex")}`;
    expect(await verifyPassword("secret-password", old)).toBe(true);
    expect(await verifyPassword("other-password", old)).toBe(false);
    expect(isOutdatedHash(old)).toBe(true);
  });
});

describe("AI budget", () => {
  it("stops at the daily, per-user and hourly limits", () => {
    const usage = { dailySpend: 0, userDailySpend: 0, hourlyCalls: 0 };
    expect(evaluateBudget(usage).exceeded).toBeFalsy();
    expect(evaluateBudget({ ...usage, dailySpend: 1e6 }).exceeded).toBeTruthy();
    expect(evaluateBudget({ ...usage, userDailySpend: 1e6 }).exceeded).toBeTruthy();
    expect(evaluateBudget({ ...usage, hourlyCalls: 1e6 }).exceeded).toBeTruthy();
    expect(estimateCost("gpt-4o-mini", 1000, 1000)).toBeGreaterThan(0);
  });
});

describe("referral status rules", () => {
  const referrer = { isReferrer: true, isReviewer: false };
  const reviewer = { isReferrer: false, isReviewer: true };
  it.each([
    ["DRAFT", "SUBMITTED", referrer, true],
    ["DRAFT", "HIRED", referrer, false],
    ["DRAFT", "SUBMITTED", reviewer, false],
    ["SUBMITTED", "WITHDRAWN", referrer, true],
    ["SUBMITTED", "SHORTLISTED", referrer, false],
    ["SUBMITTED", "SHORTLISTED", reviewer, true],
    ["HIRED", "WITHDRAWN", referrer, false],
    ["WITHDRAWN", "HIRED", reviewer, false],
    ["SUBMITTED", "DRAFT", reviewer, false],
  ] as const)("%s to %s", (from, to, actor, allowed) => {
    expect(checkTransition(from, to, actor) === null).toBe(allowed);
  });
});

describe("nudges", () => {
  const reason = (type: string) => ({ type, weight: 1, score: 100, explanation: type });
  it("picks each of the five types", () => {
    const pick = (tier: "HIGH" | "MEDIUM", ...types: string[]) => selectNudgeType({ tier, reasons: types.map(reason) });
    expect(pick("HIGH", "company_overlap", "skill_match")).toBe("PERSONALIZED");
    expect(pick("MEDIUM", "company_overlap")).toBe("COMPANY_BASED");
    expect(pick("MEDIUM", "skill_match")).toBe("SKILL_BASED");
    expect(pick("MEDIUM", "industry_match")).toBe("INDUSTRY_BASED");
    expect(pick("MEDIUM")).toBe("GENERIC");
  });

  it("keeps variants stable and splits members roughly in half", () => {
    const variants = Array.from({ length: 1000 }, (_, i) => assignVariant(`member${i}`));
    expect(assignVariant("member1")).toBe(variants[1]);
    const a = variants.filter((v) => v === "A").length;
    expect(a).toBeGreaterThan(400);
    expect(a).toBeLessThan(600);
  });

  it("fills in stored templates", () => {
    const { content, templateUsed } = buildNudgeContent(
      "SKILL_BASED", "A",
      { title: "Dev", company: "X", domain: "general", skills: ["react"] },
      { skills: ["React"], pastCompanies: [], domains: [], industries: [] },
      { reasons: [], topInferences: [] },
      [{ name: "t", matchField: "skills", template: "You know {{skills}}{{unknown}}", minMatchCount: 1 }]
    );
    expect(content.body).toBe("You know React");
    expect(templateUsed).toBe("t");
  });
});

describe("gamification", () => {
  it("levels up and rewards hires most", () => {
    expect(getLevel(0)).toMatchObject({ name: "Bronze", next: "Silver", pointsToNext: 100 });
    expect(getLevel(500).name).toBe("Gold");
    expect(referralPoints("HIRED")).toBeGreaterThan(referralPoints("OFFERED"));
    expect(referralPoints("DRAFT")).toBe(0);
  });

  it("counts weekly streaks and stops at a gap", () => {
    const now = new Date("2026-06-15");
    const weeksAgo = (n: number) => new Date(now.getTime() - n * 7 * 864e5);
    expect(weeklyStreak([weeksAgo(0), weeksAgo(1), weeksAgo(3)], now)).toBe(2);
    expect(weeklyStreak([weeksAgo(1), weeksAgo(2)], now)).toBe(2);
    expect(weeklyStreak([], now)).toBe(0);
  });
});

describe("email", () => {
  it("escapes markup and encodes links", () => {
    expect(textToHtml("<b>\nhi")).toBe("&lt;b&gt;<br>hi");
    expect(buildMailtoLink("a@b.c", "Hello there", "x&y")).toBe("mailto:a@b.c?subject=Hello%20there&body=x%26y");
  });
});
