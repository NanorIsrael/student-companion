import type { ClassFormValues } from "@/lib/validation/class-schedule";
import type { ClassSchedule } from "@/server/classes/class-service";

/** Fills the class form from a saved class (edit and duplicate). */
export function scheduleToFormValues(schedule: ClassSchedule): ClassFormValues {
  return {
    courseName: schedule.courseName,
    courseCode: schedule.courseCode ?? "",
    venue: schedule.venue ?? "",
    startDate: schedule.startDate,
    endDate: schedule.endDate,
    slots: schedule.slots.map((slot) => ({
      dayOfWeek: String(slot.dayOfWeek),
      startTime: slot.startTime,
      endTime: slot.endTime,
    })),
  };
}
