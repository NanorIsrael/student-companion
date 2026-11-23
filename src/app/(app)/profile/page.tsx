import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense, type ReactNode } from "react";
import { SignOutButton } from "@/components/auth/sign-out-button";
import { PageHeader } from "@/components/page-header";
import { db } from "@/db";
import { listTimeZones } from "@/lib/timezones";
import { getProfile } from "@/server/account/account-service";
import { requireUser } from "@/server/auth/session";
import { PageSkeleton } from "../signed-in";
import { ChangePasswordForm } from "./change-password-form";
import { DeleteAccountForm } from "./delete-account-form";
import { ProfileForm } from "./profile-form";

export const metadata: Metadata = { title: "Profile" };

export default function ProfilePage({ searchParams }: PageProps<"/profile">) {
  return (
    <>
      <PageHeader title="Profile" description="Your details, reminder preferences and account." />
      <Suspense fallback={<PageSkeleton />}>
        <ProfileContent searchParams={searchParams} />
      </Suspense>
    </>
  );
}

async function ProfileContent({
  searchParams,
}: {
  searchParams: PageProps<"/profile">["searchParams"];
}) {
  const user = await requireUser();
  const passwordChanged = (await searchParams).passwordChanged === "1";
  const profile = await getProfile(db, user.id);
  if (!profile) redirect("/login");

  return (
    <div className="flex max-w-xl flex-col gap-6">
      <Section title="Details" description={`Signed in as ${profile.email}`}>
        <ProfileForm profile={profile} timeZones={listTimeZones()} />
      </Section>

      <Section title="Change password">
        <ChangePasswordForm passwordChanged={passwordChanged} />
      </Section>

      <Section title="Sign out">
        <SignOutButton className="justify-center border border-line" />
      </Section>

      <Section
        title="Delete account"
        description="You will be signed out and no more reminders will be sent. This can't be undone from the app."
        danger
      >
        <DeleteAccountForm />
      </Section>
    </div>
  );
}

function Section({
  title,
  description,
  danger = false,
  children,
}: {
  title: string;
  description?: string;
  danger?: boolean;
  children: ReactNode;
}) {
  return (
    <section
      className={`rounded-xl border bg-surface p-4 sm:p-6 ${danger ? "border-danger/40" : "border-line"}`}
    >
      <h2 className={`text-lg font-semibold ${danger ? "text-danger" : ""}`}>{title}</h2>
      {description ? <p className="mt-1 text-sm text-muted">{description}</p> : null}
      <div className="mt-4">{children}</div>
    </section>
  );
}
