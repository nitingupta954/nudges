import {
  Bell, Briefcase, Buildings, ChartLineUp, Gear, House, Trophy, UserCircle, UsersThree, Kanban, PaperPlaneTilt, type Icon,
} from "@phosphor-icons/react";
import type { Role } from "@/types";

export interface NavItem {
  href: string;
  label: string;
  icon: Icon;
  /** Highlight only on the page itself, not on the pages below it */
  exact?: boolean;
}

interface RoleNav {
  home: string;
  /** Shown in the navigation bar, and in the bottom bar on phones */
  main: NavItem[];
  /** Shown in the account menu */
  account: NavItem[];
  cta: { href: string; label: string };
}

const settings: NavItem = { href: "/settings", label: "Settings", icon: Gear };
const notifications: NavItem = { href: "/notifications", label: "Notifications", icon: Bell };

export const ROLE_NAV: Record<Role, RoleNav> = {
  MEMBER: {
    home: "/dashboard/member",
    main: [
      { href: "/dashboard/member", label: "Home", icon: House, exact: true },
      { href: "/dashboard/member/jobs", label: "Jobs", icon: Briefcase },
      { href: "/dashboard/member/referrals", label: "Referrals", icon: PaperPlaneTilt },
      { href: "/dashboard/member/achievements", label: "Achievements", icon: Trophy },
    ],
    account: [{ href: "/dashboard/member/profile", label: "Profile", icon: UserCircle }, notifications, settings],
    cta: { href: "/dashboard/member/jobs", label: "Refer someone" },
  },
  RECRUITER: {
    home: "/dashboard/recruiter",
    main: [
      { href: "/dashboard/recruiter", label: "Dashboard", icon: ChartLineUp, exact: true },
      { href: "/dashboard/recruiter/jobs", label: "Jobs", icon: Briefcase },
      { href: "/dashboard/recruiter/referrals", label: "Referrals", icon: Kanban },
    ],
    account: [{ href: "/dashboard/recruiter/profile", label: "Profile", icon: UserCircle }, notifications, settings],
    cta: { href: "/dashboard/recruiter/jobs?new=1", label: "Post a job" },
  },
  ADMIN: {
    home: "/dashboard/admin",
    main: [
      { href: "/dashboard/admin", label: "Overview", icon: ChartLineUp, exact: true },
      { href: "/dashboard/admin/users", label: "Users", icon: UsersThree },
      { href: "/dashboard/admin/companies", label: "Companies", icon: Buildings },
      { href: "/dashboard/recruiter/jobs", label: "Jobs", icon: Briefcase },
      { href: "/dashboard/recruiter/referrals", label: "Referrals", icon: Kanban },
    ],
    account: [notifications, settings],
    cta: { href: "/dashboard/recruiter/jobs?new=1", label: "Post a job" },
  },
};

export function isActive(pathname: string, item: NavItem): boolean {
  return pathname === item.href || (!item.exact && pathname.startsWith(`${item.href}/`));
}
