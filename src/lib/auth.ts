import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { nextCookies } from "better-auth/next-js";
import { db } from "@/db/client";
import * as schema from "@/db/schema";
import { siteUrl } from "@/lib/site-url";

/** One owner, created with `pnpm admin`. Nobody can sign up over the web. */
export const auth = betterAuth({
  baseURL: siteUrl.origin,
  trustedOrigins: process.env.VERCEL_URL
    ? // Preview deployments live on their own addresses.
      [`https://${process.env.VERCEL_URL}`]
    : // Next picks another port when 3000 is busy, and signing in has to work there too.
      process.env.SITE_URL
      ? []
      : ["http://localhost:*"],
  database: drizzleAdapter(db, { provider: "sqlite", schema }),
  emailAndPassword: { enabled: true, disableSignUp: true },
  session: { expiresIn: 60 * 60 * 24 * 14, updateAge: 60 * 60 * 24 },
  rateLimit: {
    enabled: true,
    storage: "database",
    customRules: { "/sign-in/email": { window: 300, max: 8 } },
  },
  plugins: [nextCookies()],
});
