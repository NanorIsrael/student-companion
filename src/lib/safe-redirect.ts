const DEFAULT_PATH = "/dashboard";

/**
 * Only allows same-site relative paths as post-login destinations,
 * preventing open redirects like `?next=//evil.example`.
 */
export function safeRedirectPath(next: string | null | undefined): string {
  if (!next || !next.startsWith("/") || next.startsWith("//") || next.startsWith("/\\")) {
    return DEFAULT_PATH;
  }
  return next;
}
