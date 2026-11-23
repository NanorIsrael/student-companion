import { redirect } from "next/navigation";
import { getCurrentUser } from "@/server/auth/session";

/** Sends already signed-in users to the dashboard. Render inside <Suspense>. */
export async function RedirectIfSignedIn() {
  if (await getCurrentUser()) redirect("/dashboard");
  return null;
}
