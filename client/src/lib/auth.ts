import { betterAuth } from "better-auth";
import { MongoClient } from "mongodb";
import { mongodbAdapter } from "@better-auth/mongo-adapter";
import { jwt } from "better-auth/plugins";
import { nextCookies } from "better-auth/next-js";
import clientPromise from "@/lib/mongodb";

// Better Auth's generic return type varies with configuration, so the
// lazily-initialized instance is typed as `any`. All access is via getAuth().
// eslint-disable-next-line @typescript-eslint/no-explicit-any
let authInstance: any = null;
let authInitPromise: Promise<void> | null = null;

export async function getAuth() {
  if (authInstance) return authInstance;
  if (!authInitPromise) {
    authInitPromise = (async () => {
      authInstance = betterAuth({
        database: mongodbAdapter(
          await clientPromise.then((c: MongoClient) => c.db())
        ),
        baseURL: process.env.BETTER_AUTH_URL,
        trustedOrigins: [
          process.env.BETTER_AUTH_URL!,
          process.env.NEXT_PUBLIC_APP_URL!,
        ],
        emailAndPassword: {
          enabled: true,
          minPasswordLength: 6,
          autoSignIn: true,
          requireEmailVerification: false,
        },
        socialProviders: {
          google: {
            clientId: process.env.GOOGLE_CLIENT_ID!,
            clientSecret: process.env.GOOGLE_CLIENT_SECRET!,
          },
        },
        additionalFields: {
          role: {
            type: "string",
            defaultValue: "patient",
            input: true,
          },
          status: {
            type: "string",
            defaultValue: "active",
            input: false,
          },
          phone: {
            type: "string",
            input: true,
          },
          bio: {
            type: "string",
            input: true,
          },
        },
        plugins: [jwt(), nextCookies()],
        session: {
          expiresIn: 60 * 60 * 24 * 7,
          updateAge: 60 * 60 * 24,
        },
      });
    })();
  }
  await authInitPromise;
  return authInstance;
}