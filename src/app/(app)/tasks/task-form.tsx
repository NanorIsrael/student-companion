"use client";

import Link from "next/link";
import { useActionState, useId, useRef, useState } from "react";
import { FormField, inputClass } from "@/components/forms/form-field";
import { FormMessage } from "@/components/forms/form-message";
import { TASK_PRIORITY_LABELS, TASK_TYPE_META } from "@/lib/task-display";
import { REMINDER_PRESETS } from "@/lib/validation/account";
import {
  DESCRIPTION_MAX,
  MAX_REMINDERS,
  TASK_PRIORITIES,
  TASK_TYPES,
  TITLE_MAX,
  type TaskFormValues,
} from "@/lib/validation/task";
import type { CourseOption } from "@/server/courses/course-service";
import { saveTaskAction, type TaskFormState } from "@/server/tasks/actions";

type TaskFormProps = {
  /** null when adding a task. */
  taskId: string | null;
  initialValues: TaskFormValues;
  courses: CourseOption[];
  cancelHref: string;
};

const initialState: TaskFormState = { status: "idle", version: 0 };

const DETAIL_FIELDS = ["type", "priority", "courseId", "description"];

/**
 * Task form. Only the title and due date are needed (quick add, scope 5.6);
 * type, course, priority and description sit under "More details".
 */
export function TaskForm({ taskId, initialValues, courses, cancelHref }: TaskFormProps) {
  const [state, formAction, pending] = useActionState(
    saveTaskAction.bind(null, taskId),
    initialState,
  );
  const values = state.values ?? initialValues;
  const errors = state.fieldErrors ?? {};
  // Open when editing, when a detail has an error, or when one was changed
  // (so it doesn't collapse and hide the student's choices after an error).
  const detailsOpen =
    taskId !== null ||
    DETAIL_FIELDS.some((field) => errors[field] !== undefined) ||
    (values.type !== "" && values.type !== "assignment") ||
    (values.priority !== "" && values.priority !== "medium") ||
    values.courseId !== "" ||
    values.description.trim() !== "";

  return (
    <form action={formAction} className="flex flex-col gap-5" noValidate>
      {state.status === "error" ? <FormMessage status="error" message={state.message} /> : null}

      {/* Keyed by response so the fields re-mount with the submitted values. */}
      <TaskFields
        key={state.version}
        values={values}
        errors={errors}
        courses={courses}
        detailsOpen={detailsOpen}
      />

      <div className="flex flex-col gap-3 sm:flex-row">
        <button
          type="submit"
          disabled={pending}
          className="inline-flex min-h-11 items-center justify-center rounded-lg bg-primary px-4 text-sm font-semibold text-primary-foreground hover:opacity-90 focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-60"
        >
          {pending ? "Saving…" : taskId ? "Save task" : "Add task"}
        </button>
        <Link
          href={cancelHref}
          className="inline-flex min-h-11 items-center justify-center rounded-lg px-4 text-sm font-semibold text-muted hover:text-foreground hover:underline"
        >
          Cancel
        </Link>
      </div>
    </form>
  );
}

type ReminderRow = TaskFormValues["reminders"][number] & { key: number };

function TaskFields({
  values,
  errors,
  courses,
  detailsOpen,
}: {
  values: TaskFormValues;
  errors: Record<string, string>;
  courses: CourseOption[];
  detailsOpen: boolean;
}) {
  const nextKey = useRef(values.reminders.length);
  // Inputs are uncontrolled (defaultValue) so React's form reset after an
  // action can't desynchronise them; this state tracks rows and the choice.
  const [rows, setRows] = useState<ReminderRow[]>(() =>
    values.reminders.map((reminder, key) => ({ ...reminder, key })),
  );

  function addReminder() {
    setRows((current) => [
      ...current,
      { option: "1440", at: "", fromDefault: "", key: nextKey.current++ },
    ]);
  }

  return (
    <>
      <FormField
        label="Title"
        name="title"
        required
        maxLength={TITLE_MAX}
        autoComplete="off"
        placeholder="e.g. Data structures assignment 2"
        defaultValue={values.title}
        error={errors.title}
      />

      <div className="grid grid-cols-2 gap-3">
        <FormField
          label="Due date"
          name="dueDate"
          type="date"
          required
          defaultValue={values.dueDate}
          error={errors.dueDate}
        />
        <FormField
          label="Time"
          name="dueTime"
          type="time"
          defaultValue={values.dueTime}
          error={errors.dueTime}
          hint="Blank means 23:59. For tests and exams, use the start time."
        />
      </div>

      <fieldset className="flex flex-col gap-3">
        <legend className="mb-1 text-sm font-medium">Reminders</legend>
        {rows.length === 0 ? <p className="text-sm text-muted">No reminders.</p> : null}
        {rows.map((row, index) => (
          <ReminderFields
            key={row.key}
            index={index}
            row={row}
            error={errors[`reminders.${index}`] ?? errors[`reminders.${index}.at`]}
            onOptionChange={(option) =>
              setRows((current) =>
                current.map((r) => (r.key === row.key ? { ...r, option, fromDefault: "" } : r)),
              )
            }
            onRemove={() => setRows((current) => current.filter((r) => r.key !== row.key))}
          />
        ))}
        {errors.reminders ? <p className="text-sm text-danger">{errors.reminders}</p> : null}
        {rows.length < MAX_REMINDERS ? (
          <button
            type="button"
            onClick={addReminder}
            className="inline-flex min-h-11 items-center self-start rounded-lg px-2 text-sm font-semibold text-primary hover:underline focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-none"
          >
            + Add reminder
          </button>
        ) : null}
      </fieldset>

      <details open={detailsOpen} className="group rounded-lg border border-line">
        <summary className="flex min-h-11 cursor-pointer items-center px-3 text-sm font-medium">
          More details
          <span className="ml-1 text-muted">(type, course, priority, notes)</span>
        </summary>
        <div className="flex flex-col gap-5 border-t border-line p-3">
          <ChoiceGroup
            legend="Type"
            name="type"
            defaultValue={values.type || "assignment"}
            options={TASK_TYPES.map((type) => ({
              value: type,
              label: `${TASK_TYPE_META[type].icon} ${TASK_TYPE_META[type].label}`,
            }))}
            error={errors.type}
          />

          <div className="flex flex-col gap-1.5">
            <label htmlFor="task-course" className="text-sm font-medium">
              Course (optional)
            </label>
            <select
              id="task-course"
              name="courseId"
              defaultValue={values.courseId}
              aria-describedby="task-course-hint"
              aria-invalid={errors.courseId ? true : undefined}
              className={inputClass}
            >
              <option value="">No course</option>
              {courses.map((course) => (
                <option key={course.id} value={course.id}>
                  {course.code ? `${course.name} (${course.code})` : course.name}
                </option>
              ))}
            </select>
            <p id="task-course-hint" className="text-xs text-muted">
              {courses.length === 0
                ? "Courses come from your timetable. Add a class to create one."
                : "Courses come from your timetable."}
            </p>
            {errors.courseId ? <p className="text-sm text-danger">{errors.courseId}</p> : null}
          </div>

          <ChoiceGroup
            legend="Priority"
            name="priority"
            defaultValue={values.priority || "medium"}
            options={TASK_PRIORITIES.map((priority) => ({
              value: priority,
              label: TASK_PRIORITY_LABELS[priority],
            }))}
            error={errors.priority}
          />

          <div className="flex flex-col gap-1.5">
            <label htmlFor="task-description" className="text-sm font-medium">
              Notes (optional)
            </label>
            <textarea
              id="task-description"
              name="description"
              rows={4}
              maxLength={DESCRIPTION_MAX}
              defaultValue={values.description}
              placeholder="Instructions, submission link, exam venue…"
              aria-invalid={errors.description ? true : undefined}
              className={`${inputClass} py-2`}
            />
            {errors.description ? (
              <p className="text-sm text-danger">{errors.description}</p>
            ) : null}
          </div>
        </div>
      </details>
    </>
  );
}

function ReminderFields({
  index,
  row,
  error,
  onOptionChange,
  onRemove,
}: {
  index: number;
  row: ReminderRow;
  error?: string;
  onOptionChange: (option: string) => void;
  onRemove: () => void;
}) {
  const id = useId();
  const label = `Reminder ${index + 1}`;
  const custom = row.option === "custom";

  return (
    <div role="group" aria-label={label} className="flex flex-col gap-2">
      {/* Marks a reminder pre-filled from the profile default and left unchanged. */}
      <input type="hidden" name="reminderDefault" value={row.fromDefault} />
      <div className="flex items-center gap-2">
        <label htmlFor={`${id}-option`} className="sr-only">
          {label}
        </label>
        <select
          id={`${id}-option`}
          name="reminderOption"
          defaultValue={row.option}
          onChange={(event) => onOptionChange(event.currentTarget.value)}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? `${id}-error` : undefined}
          className={inputClass}
        >
          {REMINDER_PRESETS.map((preset) => (
            <option key={preset.minutes} value={preset.minutes}>
              {preset.label}
            </option>
          ))}
          <option value="custom">Custom date and time</option>
        </select>
        <button
          type="button"
          onClick={onRemove}
          aria-label={`Remove ${label.toLowerCase()}`}
          className="inline-flex size-11 shrink-0 items-center justify-center rounded-lg text-muted hover:bg-line/60 hover:text-danger focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-none"
        >
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden>
            <path
              d="M6 6l12 12M18 6L6 18"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
            />
          </svg>
        </button>
      </div>
      {/* Always submitted (keeps rows aligned); only shown for custom reminders. */}
      <div className={custom ? "flex flex-col gap-1.5" : "hidden"}>
        <label htmlFor={`${id}-at`} className="text-xs font-medium text-muted">
          Remind me at
        </label>
        <input
          id={`${id}-at`}
          name="reminderAt"
          type="datetime-local"
          defaultValue={row.at}
          className={inputClass}
        />
      </div>
      {error ? (
        <p id={`${id}-error`} className="text-sm text-danger">
          {error}
        </p>
      ) : null}
    </div>
  );
}

function ChoiceGroup({
  legend,
  name,
  defaultValue,
  options,
  error,
}: {
  legend: string;
  name: string;
  defaultValue: string;
  options: { value: string; label: string }[];
  error?: string;
}) {
  return (
    <fieldset>
      <legend className="mb-2 text-sm font-medium">{legend}</legend>
      <div className="flex flex-wrap gap-2">
        {options.map((option) => (
          <label
            key={option.value}
            className="relative inline-flex min-h-11 cursor-pointer items-center rounded-full border border-line px-4 text-sm has-checked:border-primary has-checked:bg-primary/10 has-checked:font-semibold has-checked:text-primary has-focus-visible:ring-2 has-focus-visible:ring-primary"
          >
            <input
              type="radio"
              name={name}
              value={option.value}
              defaultChecked={option.value === defaultValue}
              // Invisible but covering the whole chip, so taps land on the input itself.
              className="absolute inset-0 cursor-pointer appearance-none rounded-full opacity-0"
            />
            {option.label}
          </label>
        ))}
      </div>
      {error ? <p className="mt-1 text-sm text-danger">{error}</p> : null}
    </fieldset>
  );
}
