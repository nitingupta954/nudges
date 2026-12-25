/** How Nudges introduces itself in browser tabs, search results and shared links. */
export const SITE = {
  name: "Nudges",
  title: "Nudges: employee referrals made easy",
  description:
    "See which open jobs at your company fit the people you know, refer them in a few minutes and follow every referral until a decision is made.",
  url: (process.env.NEXT_PUBLIC_APP_URL || "https://nudges-lake.vercel.app").replace(/\/+$/, ""),
  background: "#fcf6ea",
  ink: "#2b1d10",
};
