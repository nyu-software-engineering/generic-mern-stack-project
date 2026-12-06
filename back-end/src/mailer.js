import 'dotenv/config';
import nodemailer from 'nodemailer';

export const transporter = nodemailer.createTransport({
  service: 'gmail',
  auth: {
    user: process.env.GMAIL_USER,
    pass: process.env.GMAIL_APP_PASSWORD,
  },
});

export async function sendEmail(to, subject, html) {
  if (process.env.NODE_ENV === 'test') {
    return { skipped: true };
  }

  return transporter.sendMail({
    from: `"Hotel Planner Password Reset" <${process.env.GMAIL_USER}>`,
    to,
    subject,
    html,
  });
}