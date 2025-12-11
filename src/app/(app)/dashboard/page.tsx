import { redirect } from "next/navigation";

/** src/proxy.ts sends signed-in users from here to their own dashboard. */
export default function Dashboard() {
  redirect("/login");
}
