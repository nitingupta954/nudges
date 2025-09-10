"use client";

import type { ComponentProps } from "react";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter,
  AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger,
} from "./alert-dialog";
import { Button } from "./button";

interface ConfirmButtonProps extends Omit<ComponentProps<typeof Button>, "onClick" | "title"> {
  title: string;
  text: string;
  /** Label of the button that goes ahead */
  action: string;
  onConfirm: () => void;
}

/** A button that asks before it acts. */
export function ConfirmButton({ title, text, action, onConfirm, variant = "outline", size = "sm", ...button }: ConfirmButtonProps) {
  return (
    <AlertDialog>
      <AlertDialogTrigger asChild><Button variant={variant} size={size} {...button} /></AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader><AlertDialogTitle>{title}</AlertDialogTitle><AlertDialogDescription>{text}</AlertDialogDescription></AlertDialogHeader>
        <AlertDialogFooter><AlertDialogCancel>Cancel</AlertDialogCancel><AlertDialogAction variant="destructive" onClick={onConfirm}>{action}</AlertDialogAction></AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
