import nodemailer, { type Transporter } from "nodemailer";

let transporter: Transporter | null = null;

function getTransporter() {
  const host = process.env.SMTP_HOST;
  const from = process.env.SMTP_FROM;
  if (!host || !from) return null;
  if (!transporter) {
    const port = Number(process.env.SMTP_PORT ?? "587");
    if (!Number.isInteger(port) || port < 1 || port > 65535) {
      throw new Error("SMTP_PORT must be a valid TCP port.");
    }
    const user = process.env.SMTP_USER;
    const pass = process.env.SMTP_PASSWORD;
    if (Boolean(user) !== Boolean(pass)) {
      throw new Error("Configure both SMTP_USER and SMTP_PASSWORD, or neither.");
    }
    transporter = nodemailer.createTransport({
      host,
      port,
      secure: process.env.SMTP_SECURE === "true",
      auth: user && pass ? { user, pass } : undefined,
    });
  }
  return { transporter, from };
}

export async function sendSmtpEmail(to: string, subject: string, text: string) {
  const mail = getTransporter();
  if (!mail) throw new Error("SMTP_HOST and SMTP_FROM must be configured to send email.");
  await mail.transporter.sendMail({ from: mail.from, to, subject, text });
}
