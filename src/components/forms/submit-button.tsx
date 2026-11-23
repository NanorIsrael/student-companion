"use client";

import type { ReactNode } from "react";
import { useFormStatus } from "react-dom";

type SubmitButtonProps = {
  children: ReactNode;
  pendingLabel: string;
  variant?: "primary" | "danger" | "secondary";
  fullWidth?: boolean;
};

const variants = {
  primary: "bg-primary text-primary-foreground hover:opacity-90",
  danger: "bg-danger text-white hover:opacity-90",
  secondary: "border border-line bg-surface text-foreground hover:bg-line/50",
};

/** Submit button that shows a loading label while its form's action runs. */
export function SubmitButton({
  children,
  pendingLabel,
  variant = "primary",
  fullWidth = false,
}: SubmitButtonProps) {
  const { pending } = useFormStatus();

  return (
    <button
      type="submit"
      disabled={pending}
      aria-disabled={pending}
      className={`inline-flex min-h-11 items-center justify-center rounded-lg px-4 text-sm font-semibold focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-60 ${variants[variant]} ${fullWidth ? "w-full" : ""}`}
    >
      {pending ? pendingLabel : children}
    </button>
  );
}
