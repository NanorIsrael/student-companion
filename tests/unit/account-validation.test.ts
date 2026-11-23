import { describe, expect, it } from "vitest";
import { isValidTimeZone } from "@/lib/timezones";
import {
  changePasswordSchema,
  loginSchema,
  profileSchema,
  registerSchema,
  resetPasswordSchema,
  toFieldErrors,
} from "@/lib/validation/account";

describe("registerSchema", () => {
  const valid = {
    name: "  Ama Mensah ",
    email: " Ama@Example.COM ",
    password: "s3cure-pass",
    timezone: "Africa/Accra",
  };

  it("trims the name and normalises the email", () => {
    expect(registerSchema.parse(valid)).toEqual({
      name: "Ama Mensah",
      email: "ama@example.com",
      password: "s3cure-pass",
      timezone: "Africa/Accra",
    });
  });

  it("falls back to UTC for a missing or invalid time zone", () => {
    expect(registerSchema.parse({ ...valid, timezone: "" }).timezone).toBe("UTC");
    expect(registerSchema.parse({ ...valid, timezone: "Mars/Olympus" }).timezone).toBe("UTC");
  });

  it("reports field errors for invalid input", () => {
    const result = registerSchema.safeParse({
      name: " ",
      email: "nope",
      password: "short",
      timezone: "",
    });
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(Object.keys(toFieldErrors(result.error)).sort()).toEqual([
        "email",
        "name",
        "password",
      ]);
    }
  });
});

describe("loginSchema", () => {
  it("requires a password", () => {
    expect(loginSchema.safeParse({ email: "ama@example.com", password: "" }).success).toBe(false);
  });
});

describe("password confirmation", () => {
  it("rejects mismatched passwords on reset", () => {
    const result = resetPasswordSchema.safeParse({
      token: "t",
      password: "new-password-1",
      confirmPassword: "new-password-2",
    });
    expect(result.success).toBe(false);
    if (!result.success) expect(toFieldErrors(result.error)).toHaveProperty("confirmPassword");
  });

  it("accepts matching passwords on change", () => {
    expect(
      changePasswordSchema.safeParse({
        currentPassword: "old",
        newPassword: "new-password-1",
        confirmPassword: "new-password-1",
      }).success,
    ).toBe(true);
  });
});

describe("profileSchema", () => {
  const base = { name: "Ama", timezone: "Africa/Accra" };

  it("maps an empty reminder choice to null and a checked box to true", () => {
    expect(
      profileSchema.parse({
        ...base,
        defaultReminderOffsetMinutes: "",
        emailRemindersEnabled: "on",
      }),
    ).toMatchObject({ defaultReminderOffsetMinutes: null, emailRemindersEnabled: true });
  });

  it("treats an unchecked box as false", () => {
    expect(profileSchema.parse({ ...base, defaultReminderOffsetMinutes: "1440" })).toMatchObject({
      defaultReminderOffsetMinutes: 1440,
      emailRemindersEnabled: false,
    });
  });

  it("only accepts preset reminder offsets and valid time zones", () => {
    expect(profileSchema.safeParse({ ...base, defaultReminderOffsetMinutes: "37" }).success).toBe(
      false,
    );
    expect(
      profileSchema.safeParse({
        ...base,
        timezone: "Nowhere/City",
        defaultReminderOffsetMinutes: "",
      }).success,
    ).toBe(false);
  });
});

describe("isValidTimeZone", () => {
  it("accepts IANA zones and rejects anything else", () => {
    expect(isValidTimeZone("Africa/Accra")).toBe(true);
    expect(isValidTimeZone("UTC")).toBe(true);
    expect(isValidTimeZone("")).toBe(false);
    expect(isValidTimeZone("Not/AZone")).toBe(false);
  });
});
