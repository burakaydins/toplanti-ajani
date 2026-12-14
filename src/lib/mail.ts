import nodemailer from "nodemailer";
import { env } from "./env";

export const mailConfigured = () => Boolean(env().SMTP_HOST && env().SMTP_FROM);

export async function sendMail(m: { to: string[]; subject: string; text: string }) {
  const e = env();
  if (!mailConfigured()) throw new Error("E-posta (SMTP) ayarları .env dosyasında eksik.");
  const transport = nodemailer.createTransport({
    host: e.SMTP_HOST,
    port: e.SMTP_PORT,
    secure: e.SMTP_PORT === 465,
    auth: e.SMTP_USER ? { user: e.SMTP_USER, pass: e.SMTP_PASS } : undefined,
  });
  const info = await transport.sendMail({ from: e.SMTP_FROM, ...m });
  return { messageId: info.messageId as string };
}
