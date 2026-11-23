"use client";

import Link from "next/link";
import { useActionState, useId, useRef, useState, type ChangeEvent } from "react";
import { FormField, inputClass } from "@/components/forms/form-field";
import { FormMessage } from "@/components/forms/form-message";
import { DAY_NAMES, DAY_SHORT_NAMES } from "@/lib/dates";
import {
  COURSE_CODE_MAX,
  COURSE_NAME_MAX,
  MAX_SLOTS,
  VENUE_MAX,
  type ClassFormValues,
} from "@/lib/validation/class-schedule";
import { saveClassAction, type ClassFormState } from "@/server/classes/actions";
import type { CourseOption } from "@/server/courses/course-service";

type ClassFormProps = {
  /** null when adding a class. */
  scheduleId: string | null;
  initialValues: ClassFormValues;
  courses: CourseOption[];
  /** Shows "Save & add another" (new classes only). */
  allowAddAnother?: boolean;
  /** Used in the onboarding setup: saving returns to the setup steps. */
  setup?: boolean;
};

const initialState: ClassFormState = { status: "idle", version: 0 };

export function ClassForm({
  scheduleId,
  initialValues,
  courses,
  allowAddAnother = false,
  setup = false,
}: ClassFormProps) {
  const [state, formAction, pending] = useActionState(
    saveClassAction.bind(null, scheduleId),
    initialState,
  );
  const values = state.values ?? initialValues;
  const errors = state.fieldErrors ?? {};
  const warning = state.status === "warning";
  const confirmSuffix = warning ? "-confirmed" : "";

  return (
    <form action={formAction} className="flex flex-col gap-5" noValidate>
      {setup ? <input type="hidden" name="flow" value="setup" /> : null}
      {state.status === "error" ? <FormMessage status="error" message={state.message} /> : null}

      {/* Keyed by response so the fields re-mount with the submitted values. */}
      <ClassFields key={state.version} values={values} errors={errors} courses={courses} />

      {warning && state.overlaps ? (
        <div
          role="alert"
          className="rounded-lg border border-warning/40 bg-warning/10 px-3 py-3 text-sm"
        >
          <p className="font-semibold">This class clashes with:</p>
          <ul className="mt-1 list-disc pl-5">
            {state.overlaps.map((overlap) => (
              <li key={`${overlap.scheduleId}-${overlap.dayOfWeek}-${overlap.startTime}`}>
                {overlap.courseName} ({DAY_SHORT_NAMES[overlap.dayOfWeek]} {overlap.startTime}–
                {overlap.endTime})
              </li>
            ))}
          </ul>
          <p className="mt-2 text-muted">
            You can save anyway: both classes will show side by side in your timetable.
          </p>
        </div>
      ) : null}

      <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap">
        <button
          type="submit"
          name="intent"
          value={`save${confirmSuffix}`}
          disabled={pending}
          className={`${buttonClass} bg-primary text-primary-foreground hover:opacity-90`}
        >
          {pending
            ? "Saving…"
            : warning
              ? "Save anyway"
              : setup
                ? "Save and continue"
                : "Save class"}
        </button>
        {allowAddAnother ? (
          <button
            type="submit"
            name="intent"
            value={`save-and-add${confirmSuffix}`}
            disabled={pending}
            className={`${buttonClass} border border-line bg-surface hover:bg-line/50`}
          >
            {warning ? "Save anyway & add another" : "Save & add another"}
          </button>
        ) : null}
        <Link
          href={setup ? "/welcome/deadline" : "/timetable"}
          className={`${buttonClass} text-muted hover:text-foreground hover:underline`}
        >
          {setup ? "Skip to next step" : "Cancel"}
        </Link>
      </div>
    </form>
  );
}

const buttonClass =
  "inline-flex min-h-11 items-center justify-center rounded-lg px-4 text-sm font-semibold focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-60";

/**
 * Slot inputs are uncontrolled (defaultValue) so React's automatic form reset
 * after an action can't desynchronise them; the row state mirrors what was
 * typed so "Add another day" can copy the previous times.
 */
type SlotRow = ClassFormValues["slots"][number] & { key: number };

function ClassFields({
  values,
  errors,
  courses,
}: {
  values: ClassFormValues;
  errors: Record<string, string>;
  courses: CourseOption[];
}) {
  const listId = useId();
  // Row keys must stay unique: start after the rows created below.
  const nextKey = useRef(Math.max(values.slots.length, 1));
  const [slots, setSlots] = useState<SlotRow[]>(() =>
    (values.slots.length > 0 ? values.slots : [emptySlot()]).map((slot, key) => ({
      ...slot,
      key,
    })),
  );

  // Picking an existing course fills in its code if the code field is empty.
  function handleCourseInput(event: ChangeEvent<HTMLInputElement>) {
    const name = event.currentTarget.value.trim().toLowerCase();
    const match = courses.find((course) => course.name.toLowerCase() === name);
    const codeInput = event.currentTarget.form?.elements.namedItem("courseCode");
    if (match?.code && codeInput instanceof HTMLInputElement && codeInput.value === "") {
      codeInput.value = match.code;
    }
  }

  function addSlot() {
    setSlots((rows) => {
      const last = rows.at(-1);
      // Most courses meet at the same time on another day: copy the times.
      const next: SlotRow = {
        dayOfWeek: last ? String((Number(last.dayOfWeek) + 1) % 7) : "0",
        startTime: last?.startTime ?? "",
        endTime: last?.endTime ?? "",
        key: nextKey.current++,
      };
      return [...rows, next];
    });
  }

  function updateSlot(key: number, field: keyof ClassFormValues["slots"][number], value: string) {
    setSlots((rows) => rows.map((row) => (row.key === key ? { ...row, [field]: value } : row)));
  }

  return (
    <>
      <div className="grid gap-4 sm:grid-cols-[2fr_1fr]">
        <FormField
          label="Course name"
          name="courseName"
          required
          maxLength={COURSE_NAME_MAX}
          autoComplete="off"
          list={listId}
          defaultValue={values.courseName}
          onChange={handleCourseInput}
          error={errors.courseName}
          hint={courses.length > 0 ? "Pick one of your courses or type a new one." : undefined}
        />
        <datalist id={listId}>
          {courses.map((course) => (
            <option key={course.id} value={course.name}>
              {course.code ?? undefined}
            </option>
          ))}
        </datalist>
        <FormField
          label="Course code (optional)"
          name="courseCode"
          maxLength={COURSE_CODE_MAX}
          autoComplete="off"
          defaultValue={values.courseCode}
          error={errors.courseCode}
        />
      </div>

      <FormField
        label="Venue (optional)"
        name="venue"
        maxLength={VENUE_MAX}
        defaultValue={values.venue}
        error={errors.venue}
      />

      <fieldset className="flex flex-col gap-3">
        <legend className="mb-2 text-sm font-medium">Weekly class times</legend>
        {slots.map((slot, index) => (
          <SlotFields
            key={slot.key}
            index={index}
            slot={slot}
            errors={errors}
            canRemove={slots.length > 1}
            onChange={(field, value) => updateSlot(slot.key, field, value)}
            onRemove={() => setSlots((rows) => rows.filter((row) => row.key !== slot.key))}
          />
        ))}
        {errors.slots ? <p className="text-sm text-danger">{errors.slots}</p> : null}
        {slots.length < MAX_SLOTS ? (
          <button
            type="button"
            onClick={addSlot}
            className="inline-flex min-h-11 items-center self-start rounded-lg px-2 text-sm font-semibold text-primary hover:underline focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-none"
          >
            + Add another day
          </button>
        ) : null}
      </fieldset>

      <fieldset>
        <legend className="mb-2 text-sm font-medium">Term dates</legend>
        <div className="grid grid-cols-2 gap-3">
          <FormField
            label="First day"
            name="startDate"
            type="date"
            required
            defaultValue={values.startDate}
            error={errors.startDate}
          />
          <FormField
            label="Last day"
            name="endDate"
            type="date"
            required
            defaultValue={values.endDate}
            error={errors.endDate}
          />
        </div>
        <p className="mt-1.5 text-xs text-muted">
          The class repeats every week between these dates.
        </p>
      </fieldset>
    </>
  );
}

function SlotFields({
  index,
  slot,
  errors,
  canRemove,
  onChange,
  onRemove,
}: {
  index: number;
  slot: SlotRow;
  errors: Record<string, string>;
  canRemove: boolean;
  onChange: (field: "dayOfWeek" | "startTime" | "endTime", value: string) => void;
  onRemove: () => void;
}) {
  const id = useId();
  const error =
    errors[`slots.${index}.dayOfWeek`] ??
    errors[`slots.${index}.startTime`] ??
    errors[`slots.${index}.endTime`];
  const label = `Class time ${index + 1}`;

  return (
    <div
      role="group"
      aria-label={label}
      aria-describedby={error ? `${id}-error` : undefined}
      className="rounded-lg border border-line p-3"
    >
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
        <div className="flex items-end gap-2 sm:flex-[1.4]">
          <div className="flex flex-1 flex-col gap-1.5">
            <label htmlFor={`${id}-day`} className="text-xs font-medium text-muted">
              Day
            </label>
            <select
              id={`${id}-day`}
              name="slotDay"
              defaultValue={slot.dayOfWeek}
              onChange={(event) => onChange("dayOfWeek", event.currentTarget.value)}
              className={inputClass}
            >
              {DAY_NAMES.map((day, value) => (
                <option key={day} value={value}>
                  {day}
                </option>
              ))}
            </select>
          </div>
          {canRemove ? (
            <RemoveButton label={label} onRemove={onRemove} className="inline-flex sm:hidden" />
          ) : null}
        </div>
        <div className="grid flex-[2] grid-cols-2 gap-3">
          <div className="flex flex-col gap-1.5">
            <label htmlFor={`${id}-start`} className="text-xs font-medium text-muted">
              Starts
            </label>
            <input
              id={`${id}-start`}
              name="slotStart"
              type="time"
              required
              defaultValue={slot.startTime}
              onChange={(event) => onChange("startTime", event.currentTarget.value)}
              aria-invalid={errors[`slots.${index}.startTime`] ? true : undefined}
              className={inputClass}
            />
          </div>
          <div className="flex flex-col gap-1.5">
            <label htmlFor={`${id}-end`} className="text-xs font-medium text-muted">
              Ends
            </label>
            <input
              id={`${id}-end`}
              name="slotEnd"
              type="time"
              required
              defaultValue={slot.endTime}
              onChange={(event) => onChange("endTime", event.currentTarget.value)}
              aria-invalid={errors[`slots.${index}.endTime`] ? true : undefined}
              className={inputClass}
            />
          </div>
        </div>
        {canRemove ? (
          <RemoveButton label={label} onRemove={onRemove} className="hidden sm:inline-flex" />
        ) : null}
      </div>
      {error ? (
        <p id={`${id}-error`} className="mt-2 text-sm text-danger">
          {error}
        </p>
      ) : null}
    </div>
  );
}

function RemoveButton({
  label,
  onRemove,
  className,
}: {
  label: string;
  onRemove: () => void;
  className: string;
}) {
  return (
    <button
      type="button"
      onClick={onRemove}
      aria-label={`Remove ${label.toLowerCase()}`}
      className={`size-11 shrink-0 items-center justify-center rounded-lg text-muted hover:bg-line/60 hover:text-danger focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-none ${className}`}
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
  );
}

function emptySlot(): ClassFormValues["slots"][number] {
  return { dayOfWeek: "0", startTime: "", endTime: "" };
}
