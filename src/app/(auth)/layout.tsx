import Link from "next/link";
import type { ReactNode } from "react";

/** Centered single-column layout for login, registration and password reset. */
export default function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-full flex-1 flex-col items-center px-4 py-10 sm:justify-center">
      <Link href="/" className="mb-8 text-lg font-semibold">
        Student Companion
      </Link>
      <main className="w-full max-w-sm rounded-2xl border border-line bg-surface p-6 shadow-sm sm:p-8">
        {children}
      </main>
    </div>
  );
}
