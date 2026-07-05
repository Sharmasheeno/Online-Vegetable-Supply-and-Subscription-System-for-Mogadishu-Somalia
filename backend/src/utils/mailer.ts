import nodemailer from "nodemailer";
import dotenv from "dotenv";

dotenv.config();

const placeholderValues = new Set(["", "test@yourdomain.com", "your_app_password"]);

export const isMailerConfigured = () => {
  const user = process.env.SMTP_USER?.trim() ?? "";
  const pass = process.env.SMTP_PASS?.trim() ?? "";

  return !placeholderValues.has(user) && !placeholderValues.has(pass);
};

export const sendOTP = async (email: string, otp: string) => {
  if (!isMailerConfigured()) {
    return false;
  }

  try {
    const transporter = nodemailer.createTransport({
      host: process.env.SMTP_HOST || "smtp.gmail.com",
      port: Number(process.env.SMTP_PORT) || 587,
      secure: Number(process.env.SMTP_PORT) === 465,
      auth: {
        user: process.env.SMTP_USER,
        pass: process.env.SMTP_PASS,
      },
    });

    const info = await transporter.sendMail({
      from: '"FreshSupply Support" <noreply@freshsupply.so>',
      to: email,
      subject: "FreshSupply password reset code",
      text: `Your 6-digit verification code is ${otp}. It expires in 10 minutes.`,
      html: `<div style="font-family: Arial, sans-serif; max-width: 520px; margin: 0 auto; color: #153021;">
        <h2 style="margin-bottom: 8px;">FreshSupply password reset</h2>
        <p style="line-height: 1.7;">Use the verification code below to reset your password.</p>
        <div style="margin: 24px 0; padding: 16px; border-radius: 14px; background: #eef6ef; font-size: 28px; font-weight: 700; letter-spacing: 0.35em; text-align: center;">
          ${otp}
        </div>
        <p style="line-height: 1.7;">This code expires in 10 minutes. If you did not request a reset, you can safely ignore this email.</p>
      </div>`,
    });

    console.log(`Email sent successfully to ${email}. Message ID: ${info.messageId}`);
    return true;
  } catch (error) {
    console.error("Error sending email:", error);
    return false;
  }
};
