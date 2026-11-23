import { and, asc, eq, exists, sql } from "drizzle-orm";
import { academicTasks, classSchedules, courses } from "@/db/schema";
import type { DbExecutor } from "@/db/types";

/**
 * Courses have no screen of their own in Phase 1 (PROJECT_SCOPE.md Feature 2):
 * the class form creates and renames them, the task form picks from them, and
 * they are deleted once nothing references them.
 */

export type CourseOption = { id: string; name: string; code: string | null };

export async function listCourses(db: DbExecutor, userId: string): Promise<CourseOption[]> {
  return db
    .select({ id: courses.id, name: courses.name, code: courses.code })
    .from(courses)
    .where(eq(courses.userId, userId))
    .orderBy(asc(sql`lower(${courses.name})`));
}

export async function courseBelongsToUser(
  db: DbExecutor,
  userId: string,
  courseId: string,
): Promise<boolean> {
  const [course] = await db
    .select({ id: courses.id })
    .from(courses)
    .where(and(eq(courses.id, courseId), eq(courses.userId, userId)));
  return course !== undefined;
}

/** Removes a course once no class schedule or task references it. */
export async function deleteCourseIfUnused(
  db: DbExecutor,
  userId: string,
  courseId: string,
): Promise<boolean> {
  const deleted = await db
    .delete(courses)
    .where(
      and(
        eq(courses.id, courseId),
        eq(courses.userId, userId),
        sql`not ${exists(
          db
            .select({ one: sql`1` })
            .from(classSchedules)
            .where(eq(classSchedules.courseId, courseId)),
        )}`,
        sql`not ${exists(
          db
            .select({ one: sql`1` })
            .from(academicTasks)
            .where(eq(academicTasks.courseId, courseId)),
        )}`,
      ),
    )
    .returning({ id: courses.id });
  return deleted.length > 0;
}
