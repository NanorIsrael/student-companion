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
