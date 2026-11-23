import { describe, expect, it } from "vitest";
import { safeRedirectPath } from "@/lib/safe-redirect";
import { escapeHtml, passwordResetEmail } from "@/server/email/templates";

describe("safeRedirectPath", () => {
  it.each([
    ["/tasks", "/tasks"],
    ["/calendar?view=week", "/calendar?view=week"],
  ])("allows the relative path %s", (input, expected) => {
    expect(safeRedirectPath(input)).toBe(expected);
  });

  it.each([
    null,
    undefined,
    "",
    "https://evil.example",
    "//evil.example",
    "/\\evil.example",
    "tasks",
  ])("falls back to the dashboard for %s", (input) => {
    expect(safeRedirectPath(input)).toBe("/dashboard");
  });
});

describe("email templates", () => {
  it("escapes HTML special characters", () => {
    expect(escapeHtml(`<script>alert("x")</script> & 'y'`)).toBe(
      "&lt;script&gt;alert(&quot;x&quot;)&lt;/script&gt; &amp; &#39;y&#39;",
    );
  });

  it("escapes the user's name in the password reset email", () => {
    const email = passwordResetEmail({
      to: "ama@example.com",
      name: "<b>Ama</b>",
      resetUrl: "http://localhost:3000/reset?token=abc",
    });
    expect(email.html).not.toContain("<b>Ama</b>");
    expect(email.html).toContain("&lt;b&gt;Ama&lt;/b&gt;");
    expect(email.text).toContain("http://localhost:3000/reset?token=abc");
  });
});
