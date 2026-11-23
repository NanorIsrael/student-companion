import "server-only";
import nodemailer from "nodemailer";
import { env } from "@/lib/env";

export type EmailMessage = {
  to: string;
  subject: string;
  text: string;
  html: string;
};

const transport = nodemailer.createTransport({
  host: env.SMTP_HOST,
  port: env.SMTP_PORT,
  secure: env.SMTP_SECURE,
  auth: env.SMTP_USER ? { user: env.SMTP_USER, pass: env.SMTP_PASSWORD } : undefined,
});

/** Sends one email. Throws on failure so callers can decide whether to retry. */
export async function sendEmail(message: EmailMessage): Promise<void> {
  await transport.sendMail({ from: env.EMAIL_FROM, ...message });
}
