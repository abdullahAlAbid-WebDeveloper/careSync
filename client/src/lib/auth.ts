import { betterAuth } from "better-auth";
import { z } from "zod";
import { MongoClient } from "mongodb";
import { mongodbAdapter } from "@better-auth/mongo-adapter";
import { jwt } from "better-auth/plugins";
import { nextCookies } from "better-auth/next-js";

// Better Auth's generic return type varies with configuration, so the
// lazily-initialized instance is typed as `any`. All access is via getAuth().
// eslint-disable-next-line @typescript-eslint/no-explicit-any
let authInstance: any = null;
let authInitPromise: Promise<void> | null = null;

// Better Auth stores its users in the dedicated `caresync` database named in
// .env. A hardcoded localhost URI used to fail here (no local mongod), which
// made every Better Auth route return a 500.
const uri = process.env.MONGODB_URI;

if (!uri) {
  throw new Error("MONGODB_URI is not defined in your environment variables.");
}

// The URI carries the database name, so client.db() resolves to `caresync`.
const client = new MongoClient(uri);
const db = client.db();

export async function getAuth() {
  if (authInstance) return authInstance;
  if (!authInitPromise) {
    authInitPromise = (async () => {
      authInstance = betterAuth({
        database: mongodbAdapter(db, {
          client,
        }),
        baseURL: process.env.BETTER_AUTH_URL,
        emailAndPassword: {
          enabled: true,
          minPasswordLength: 6,
          autoSignIn: true,
        },
        socialProviders: {
          google: {
            clientId: process.env.GOOGLE_CLIENT_ID!,
            clientSecret: process.env.GOOGLE_CLIENT_SECRET!,
          },
        },
        // Better Auth 1.7.x reads additional fields from
        // `options.user.additionalFields`. Declaring them at the top level
        // is silently ignored, so role/status never reached the database.
        user: {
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
              validator: {
                input: z
                  .string()
                  .trim()
                  .max(30, "Phone number must be 30 characters or fewer")
                  .optional(),
              },
            },
            bio: {
              type: "string",
              input: true,
              validator: {
                input: z
                  .string()
                  .trim()
                  .max(500, "Bio must be 500 characters or fewer")
                  .optional(),
              },
            },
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
