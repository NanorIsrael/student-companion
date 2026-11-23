import type { Metadata } from "next";
import Link from "next/link";
import { Suspense, type ReactNode } from "react";
import { db } from "@/db";
import { formatDate, formatLongDate, utcToZonedTime } from "@/lib/dates";
import { UPCOMING_DAYS, type DashboardClass } from "@/lib/dashboard";
import { requireUser } from "@/server/auth/session";
import { getDashboard } from "@/server/dashboard/dashboard-service";
import type { TaskListItem } from "@/server/tasks/task-service";
import { PageSkeleton } from "../signed-in";
import { TaskCard } from "../tasks/task-card";

export const metadata: Metadata = { title: "Dashboard" };

export default function DashboardPage() {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <DashboardContent />
    </Suspense>
  );
}

const primaryButton =
  "inline-flex min-h-11 flex-1 items-center justify-center rounded-lg bg-primary px-4 text-sm font-semibold text-primary-foreground hover:opacity-90 focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 focus-visible:outline-none sm:flex-none";
const secondaryButton =
  "inline-flex min-h-11 flex-1 items-center justify-center rounded-lg border border-line bg-surface px-4 text-sm font-semibold hover:bg-line/50 focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-none sm:flex-none";

async function DashboardContent() {
  const user = await requireUser();
  const now = new Date();
  const tz = user.timezone;
  const today = utcToZonedTime(now, tz).date;
  const dashboard = await getDashboard(db, user, now);
  const { tasks, counts, classes } = dashboard;

  const firstName = user.name.split(" ")[0];
  const isNew = !dashboard.hasClasses && counts.pending + counts.completed === 0;
  const nothingDue = tasks.overdue.length + tasks.today.length + tasks.upcoming.length === 0;

  return (
    <div className="flex flex-col gap-6">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">
            <span className="sr-only">Dashboard: </span>Hi {firstName}
          </h1>
          <p className="mt-1 text-sm text-muted">{formatLongDate(today)}</p>
        </div>
        <div className="flex gap-3">
          <Link href="/tasks/new" className={primaryButton}>
            Add task
          </Link>
          <Link href="/timetable/new" className={secondaryButton}>
            Add class
          </Link>
        </div>
      </header>

      <ul aria-label="Summary" className="grid grid-cols-3 gap-2 sm:gap-3">
        <Stat
          href="/tasks?status=overdue"
          label="Overdue"
          value={counts.overdue}
          tone={counts.overdue > 0 ? "danger" : "normal"}
        />
        <Stat href="/tasks" label="To do" value={counts.pending} />
        <Stat
          href="/notifications"
          label="Unread"
          value={dashboard.unread}
          tone={dashboard.unread > 0 ? "primary" : "normal"}
        />
      </ul>

      {isNew ? (
        <GetStarted />
      ) : (
        <div className="grid gap-6 lg:grid-cols-3">
          <div className="flex flex-col gap-6 lg:col-span-2">
            {tasks.overdue.length > 0 ? (
              <TaskSection
                title="Overdue"
                tasks={tasks.overdue}
                now={now}
                timeZone={tz}
                danger
                seeAll={tasks.overdue.length < counts.overdue ? "/tasks?status=overdue" : undefined}
              />
            ) : null}
            <TaskSection
              title="Due today"
              tasks={tasks.today}
              now={now}
              timeZone={tz}
              empty={
                nothingDue
                  ? "Nothing due this week. You're all caught up."
                  : "Nothing else due today."
              }
            />
            {tasks.upcoming.length > 0 ? (
              <TaskSection
                title={`Next ${UPCOMING_DAYS} days`}
                tasks={tasks.upcoming}
                now={now}
                timeZone={tz}
                seeAll="/tasks"
              />
            ) : null}
          </div>

          <div className="flex flex-col gap-6">
            <Section
              title={classes.heading === "today" ? "Today's classes" : "Next class"}
              action={<SectionLink href="/timetable">Timetable</SectionLink>}
            >
              {classes.classes.length === 0 ? (
                <p className="text-sm text-muted">
                  {dashboard.hasClasses ? (
                    "No classes in the next four weeks."
                  ) : (
                    <>
                      No classes yet.{" "}
                      <Link href="/timetable/new" className="font-semibold text-primary underline">
                        Add your timetable
                      </Link>
                    </>
                  )}
                </p>
              ) : (
                <ul className="flex flex-col gap-2">
                  {classes.classes.map((entry) => (
                    <ClassRow
                      key={`${entry.scheduleId}-${entry.date}-${entry.startTime}`}
                      entry={entry}
                      today={today}
                    />
                  ))}
                </ul>
              )}
            </Section>

            {dashboard.recentlyCompleted.length > 0 ? (
              <TaskSection
                title="Recently completed"
                tasks={dashboard.recentlyCompleted}
                now={now}
                timeZone={tz}
                seeAll="/tasks?status=completed"
              />
            ) : null}
          </div>
        </div>
      )}
    </div>
  );
}

function Section({
  title,
  action,
  danger = false,
  children,
}: {
  title: string;
  action?: ReactNode;
  danger?: boolean;
  children: ReactNode;
}) {
  const id = `section-${title.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`;
  return (
    <section
      aria-labelledby={id}
      className={`rounded-xl border p-4 ${danger ? "border-danger/40 bg-danger/5" : "border-line bg-surface"}`}
    >
      <div className="mb-3 flex items-center justify-between gap-2">
        <h2 id={id} className={`text-base font-semibold ${danger ? "text-danger" : ""}`}>
          {title}
        </h2>
        {action}
      </div>
      {children}
    </section>
  );
}

function SectionLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <Link
      href={href}
      className="inline-flex min-h-11 items-center px-1 text-sm font-semibold text-primary hover:underline"
    >
      {children}
    </Link>
  );
}

function TaskSection({
  title,
  tasks,
  now,
  timeZone,
  danger = false,
  seeAll,
  empty,
}: {
  title: string;
  tasks: TaskListItem[];
  now: Date;
  timeZone: string;
  danger?: boolean;
  seeAll?: string;
  empty?: string;
}) {
  return (
    <Section
      title={`${title}${tasks.length > 0 ? ` (${tasks.length})` : ""}`}
      danger={danger}
      action={seeAll ? <SectionLink href={seeAll}>See all</SectionLink> : undefined}
    >
      {tasks.length === 0 ? (
        <p className="text-sm text-muted">{empty}</p>
      ) : (
        <ul className="flex flex-col gap-2">
          {tasks.map((task) => (
            <TaskCard key={task.id} task={task} now={now} timeZone={timeZone} />
          ))}
        </ul>
      )}
    </Section>
  );
}

function ClassRow({ entry, today }: { entry: DashboardClass; today: string }) {
  return (
    <li>
      <Link
        href={`/timetable/${entry.scheduleId}/edit`}
        className={`flex gap-3 rounded-lg border p-3 hover:border-primary focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-none ${
          entry.ongoing ? "border-primary bg-primary/5" : "border-line"
        }`}
      >
        <span className="w-14 shrink-0 text-sm text-muted tabular-nums">
          {entry.startTime}
          <br />
          {entry.endTime}
        </span>
        <span className="min-w-0">
          <span className="block font-medium break-words">{entry.courseName}</span>
          {entry.venue ? (
            <span className="block text-sm break-words text-muted">{entry.venue}</span>
          ) : null}
          {entry.ongoing ? (
            <span className="text-xs font-semibold text-primary">In progress</span>
          ) : entry.date !== today ? (
            <span className="text-xs text-muted">{formatDate(entry.date)}</span>
          ) : null}
        </span>
      </Link>
    </li>
  );
}

function Stat({
  href,
  label,
  value,
  tone = "normal",
}: {
  href: string;
  label: string;
  value: number;
  tone?: "normal" | "danger" | "primary";
}) {
  const color = tone === "danger" ? "text-danger" : tone === "primary" ? "text-primary" : "";
  return (
    <li>
      <Link
        href={href}
        aria-label={`${label}: ${value}`}
        className="flex flex-col rounded-xl border border-line bg-surface p-3 hover:border-primary focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-none"
      >
        <span className={`text-2xl font-semibold tabular-nums ${color}`}>{value}</span>
        <span className="text-xs text-muted">{label}</span>
      </Link>
    </li>
  );
}

/** Shown until the student has a class or a task (step 9 replaces it with the onboarding checklist). */
function GetStarted() {
  const steps = [
    {
      href: "/timetable/new",
      title: "Add your classes",
      text: "Enter each course once; it repeats every week.",
    },
    { href: "/tasks/new", title: "Add your first task", text: "Just a title and a due date." },
    {
      href: "/profile",
      title: "Set a default reminder",
      text: "Get emailed before every deadline.",
    },
  ];
  return (
    <section
      aria-labelledby="get-started"
      className="rounded-xl border border-line bg-surface p-4 sm:p-6"
    >
      <h2 id="get-started" className="text-lg font-semibold">
        Get started
      </h2>
      <p className="mt-1 text-sm text-muted">Three quick steps and your dashboard fills itself.</p>
      <ol className="mt-4 flex flex-col gap-2">
        {steps.map((step, index) => (
          <li key={step.href}>
            <Link
              href={step.href}
              className="flex items-start gap-3 rounded-lg border border-line p-3 hover:border-primary focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-none"
            >
              <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-primary/10 text-sm font-semibold text-primary">
                {index + 1}
              </span>
              <span>
                <span className="block font-medium">{step.title}</span>
                <span className="block text-sm text-muted">{step.text}</span>
              </span>
            </Link>
          </li>
        ))}
      </ol>
    </section>
  );
}
