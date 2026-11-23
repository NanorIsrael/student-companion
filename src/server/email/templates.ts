import type { EmailMessage } from "./send-email";

/** Escapes user-provided text before it is placed in HTML (Section 6.1). */
export function escapeHtml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function layout(bodyHtml: string): string {
  return `<!doctype html><html><body style="margin:0;padding:24px;background:#f8fafc;font-family:Arial,Helvetica,sans-serif;color:#0f172a">
<div style="max-width:480px;margin:0 auto;background:#ffffff;border:1px solid #e2e8f0;border-radius:12px;padding:24px">
${bodyHtml}
<p style="margin-top:32px;font-size:12px;color:#64748b">Student Companion</p>
</div></body></html>`;
}

export function passwordResetEmail(params: {
  to: string;
  name: string;
  resetUrl: string;
}): EmailMessage {
  const name = escapeHtml(params.name);
  const url = escapeHtml(params.resetUrl);

  return {
    to: params.to,
    subject: "Reset your Student Companion password",
    text: [
      `Hi ${params.name},`,
      "",
      "We received a request to reset your password. Open this link to choose a new one:",
      params.resetUrl,
      "",
      "The link expires in 1 hour and can be used once. If you didn't ask for this, you can ignore this email.",
    ].join("\n"),
    html: layout(`<p>Hi ${name},</p>
<p>We received a request to reset your password.</p>
<p><a href="${url}" style="display:inline-block;background:#4338ca;color:#ffffff;padding:12px 20px;border-radius:8px;text-decoration:none;font-weight:bold">Reset password</a></p>
<p style="font-size:14px;color:#475569">The link expires in 1 hour and can be used once. If you didn't ask for this, you can ignore this email.</p>`),
  };
}

export type TaskReminderDetails = {
  to: string;
  name: string;
  taskTitle: string;
  /** "Assignment", "Exam", … */
  typeLabel: string;
  courseName: string | null;
  /** "Due" or "Starts" (tests and exams). */
  dueVerb: "Due" | "Starts";
  /** Due date and time formatted in the student's time zone. */
  dueText: string;
  taskUrl: string;
  profileUrl: string;
};

/** Reminder email (scope Feature 5): title, type, course, due time and a link to the task. */
export function taskReminderEmail(details: TaskReminderDetails): EmailMessage {
  const e = {
    name: escapeHtml(details.name),
    title: escapeHtml(details.taskTitle),
    type: escapeHtml(details.typeLabel),
    course: details.courseName ? escapeHtml(details.courseName) : null,
    due: escapeHtml(details.dueText),
    taskUrl: escapeHtml(details.taskUrl),
    profileUrl: escapeHtml(details.profileUrl),
  };
  const facts = [
    `${details.typeLabel}${details.courseName ? ` · ${details.courseName}` : ""}`,
    `${details.dueVerb}: ${details.dueText}`,
  ];

  return {
    to: details.to,
    subject: `Reminder: ${details.taskTitle} (${details.dueVerb.toLowerCase()} ${details.dueText})`,
    text: [
      `Hi ${details.name},`,
      "",
      `This is your reminder for: ${details.taskTitle}`,
      ...facts,
      "",
      `Open the task: ${details.taskUrl}`,
      "",
      `You can turn off email reminders in your profile: ${details.profileUrl}`,
    ].join("\n"),
    html: layout(`<p>Hi ${e.name},</p>
<p>This is your reminder for:</p>
<p style="font-size:18px;font-weight:bold;margin:8px 0">${e.title}</p>
<p style="margin:4px 0;color:#475569">${e.type}${e.course ? ` · ${e.course}` : ""}</p>
<p style="margin:4px 0"><strong>${details.dueVerb}:</strong> ${e.due}</p>
<p style="margin-top:20px"><a href="${e.taskUrl}" style="display:inline-block;background:#4338ca;color:#ffffff;padding:12px 20px;border-radius:8px;text-decoration:none;font-weight:bold">Open task</a></p>
<p style="font-size:12px;color:#64748b">You can turn off email reminders in <a href="${e.profileUrl}" style="color:#4338ca">your profile</a>.</p>`),
  };
}
