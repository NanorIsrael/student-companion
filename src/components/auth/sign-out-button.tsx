import { logoutAction } from "@/server/auth/actions";

/** Sign-out as a form post, so it works before JavaScript loads. */
export function SignOutButton({ className = "" }: { className?: string }) {
  return (
    <form action={logoutAction}>
      <button
        type="submit"
        className={`flex min-h-11 w-full items-center gap-3 rounded-lg px-3 text-sm font-medium text-muted hover:bg-line/60 hover:text-foreground focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-none ${className}`}
      >
        Sign out
      </button>
    </form>
  );
}
