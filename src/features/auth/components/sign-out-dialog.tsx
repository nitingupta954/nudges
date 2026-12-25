"use client";

import { useState } from "react";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter,
  AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { useAuth } from "@/features/auth/auth-context";
import { errorMessage } from "@/lib/api";

interface SignOutDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Gets keyboard focus back when the person stays signed in */
  returnFocus: React.RefObject<HTMLElement | null>;
}

export function SignOutDialog({ open, onOpenChange, returnFocus }: SignOutDialogProps) {
  const { user, logout } = useAuth();
  const [leaving, setLeaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function change(next: boolean) {
    if (leaving) return;
    setError(null);
    onOpenChange(next);
  }

  async function signOut() {
    setLeaving(true);
    setError(null);
    try {
      await logout();
      // A full page load also drops everything cached for this account
      window.location.replace("/login");
    } catch (err) {
      setError(`You're still signed in. ${errorMessage(err)}`);
      setLeaving(false);
    }
  }

  return (
    <AlertDialog open={open} onOpenChange={change}>
      <AlertDialogContent
        className="gap-6 rounded-[1.75rem] p-6 shadow-overlay sm:max-w-md sm:p-7"
        onCloseAutoFocus={(e) => { e.preventDefault(); returnFocus.current?.focus(); }}
      >
        <AlertDialogHeader>
          <AlertDialogTitle className="text-2xl font-medium">Sign out of Nudges?</AlertDialogTitle>
          <AlertDialogDescription className="text-base">
            You&apos;re signed in as <span className="wrap-break-word font-medium text-foreground">{user?.email}</span>. Anything you haven&apos;t saved will be lost.
          </AlertDialogDescription>
          {error && <p role="alert" className="mt-2 text-sm text-destructive">{error}</p>}
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel disabled={leaving}>Stay signed in</AlertDialogCancel>
          {/* Stays open until signing out has worked, so a failure can be shown here */}
          <AlertDialogAction disabled={leaving} onClick={(e) => { e.preventDefault(); void signOut(); }}>{leaving ? "Signing out…" : error ? "Try again" : "Sign out"}</AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
