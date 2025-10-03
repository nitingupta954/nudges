"use client";

import dynamic from "next/dynamic";
import { Skeleton } from "@/components/ui/skeleton";

/** Rendered in the browser only: it reads the remembered email and the page address. */
export const LoginFormLoader = dynamic(() => import("./login-form").then((m) => m.LoginForm), {
  ssr: false,
  loading: () => <Skeleton className="h-80 rounded-2xl" />,
});
