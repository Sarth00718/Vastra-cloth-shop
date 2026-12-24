import nodemailer from "nodemailer";

export async function notifyOrderEmail({ to, subject, text }) {
  if (!to || !process.env.SMTP_USER || !process.env.SMTP_PASS) return false;
  try {
    const host = process.env.SMTP_HOST || "smtp.gmail.com";
    const port = Number(process.env.SMTP_PORT) || 587;
    const transporter = host.includes("gmail")
      ? nodemailer.createTransport({
          service: "gmail",
          auth: {
            user: process.env.SMTP_USER.trim(),
            pass: process.env.SMTP_PASS.trim(),
          },
        })
      : nodemailer.createTransport({
          host,
          port,
          secure: port === 465,
          auth: {
            user: process.env.SMTP_USER.trim(),
            pass: process.env.SMTP_PASS.trim(),
          },
        });

    await transporter.sendMail({
      from: process.env.SMTP_USER.trim(),
      to,
      subject,
      text,
    });
    return true;
  } catch {
    return false;
  }
}
