import { redirect } from "next/navigation";

// The dashboard is the home screen. Once authentication exists,
// signed-out visitors will be sent to the login page instead.
export default function Home() {
  redirect("/dashboard");
}
