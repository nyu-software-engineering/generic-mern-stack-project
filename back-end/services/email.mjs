import nodemailer from "nodemailer";

export async function sendPasswordResetEmail(
  toEmail,
  resetCode,
  resetPageLink,
) {
  if (!process.env.EMAIL_USER || !process.env.EMAIL_PASS) {
    console.log(
      `EMAIL_USER or EMAIL_PASS not set, so not emailing. Reset code for ${toEmail}: ${resetCode}`,
    );
    return;
  }

  const transporter = nodemailer.createTransport({
    host: "smtp.gmail.com",
    port: 465,
    secure: true,
    auth: {
      user: process.env.EMAIL_USER,
      pass: process.env.EMAIL_PASS,
    },
    connectionTimeout: 10000,
  });

  await transporter.sendMail({
    from: `Jargonot <${process.env.EMAIL_USER}>`,
    to: toEmail,
    subject: "Your Jargonot password reset code",
    html:
      `<p>Your Jargonot password reset code is:</p>` +
      `<h2>${resetCode}</h2>` +
      `<p>The code is valid for 1 hour.`,
  });
}
