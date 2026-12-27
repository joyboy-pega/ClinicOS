import { betterAuth } from "better-auth";
import { prismaAdapter } from "better-auth/adapters/prisma";
import { prisma } from "@/lib/prisma";
import { sendSmtpEmail } from "@/modules/notifications/smtp";

const secret = process.env.BETTER_AUTH_SECRET;

async function sendAuthEmail(to: string, subject: string, url: string) {
  try {
    await sendSmtpEmail(to, subject, `Use this secure link to continue: ${url}`);
  } catch (error) {
    if (process.env.NODE_ENV !== "production") {
      console.info(`Development auth email for ${to}: ${url}`);
      return;
    }
    throw error;
  }
}

if (process.env.NODE_ENV === "production" && (!secret || secret.length < 32)) {
  throw new Error("BETTER_AUTH_SECRET must contain at least 32 characters in production.");
}

export const auth = betterAuth({
  appName: "ClinicOS",
  baseURL: process.env.BETTER_AUTH_URL,
  secret,
  database: prismaAdapter(prisma, { provider: "postgresql" }),
  emailAndPassword: {
    enabled: true,
    minPasswordLength: 12,
    maxPasswordLength: 128,
    requireEmailVerification: true,
    autoSignIn: false,
    sendResetPassword: async ({ user, url }) => {
      await sendAuthEmail(user.email, "Reset your ClinicOS password", url);
    },
  },
  emailVerification: {
    sendOnSignUp: true,
    sendVerificationEmail: async ({ user, url }) => {
      await sendAuthEmail(user.email, "Verify your ClinicOS email", url);
    },
  },
  rateLimit: {
    enabled: true,
    window: 60,
    max: 60,
    storage: "database",
  },
  advanced: {
    useSecureCookies: process.env.NODE_ENV === "production",
  },
});
