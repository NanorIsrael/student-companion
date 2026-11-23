import { APIError } from "better-auth/api";

/** Returns Better Auth's error code (e.g. "INVALID_EMAIL_OR_PASSWORD"), if any. */
export function authErrorCode(error: unknown): string | undefined {
  if (error instanceof APIError) {
    const code = (error.body as { code?: unknown } | undefined)?.code;
    return typeof code === "string" ? code : undefined;
  }
  return undefined;
}

/**
 * Next.js signals redirect()/notFound() by throwing. Rethrow those from
 * catch blocks in server actions instead of treating them as failures.
 */
export function isNextControlFlowError(error: unknown): boolean {
  const digest = (error as { digest?: unknown } | null)?.digest;
  return (
    typeof digest === "string" &&
    (digest.startsWith("NEXT_REDIRECT") || digest.startsWith("NEXT_HTTP_ERROR_FALLBACK"))
  );
}
