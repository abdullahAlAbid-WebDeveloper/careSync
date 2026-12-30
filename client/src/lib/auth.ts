import { betterAuth } from "better-auth";
import { z } from "zod";
import { SignJWT } from "jose";
import { MongoClient } from "mongodb";
import { mongodbAdapter } from "@better-auth/mongo-adapter";
import { jwt } from "better-auth/plugins";
import { nextCookies } from "better-auth/next-js";
import { APIError, createAuthMiddleware } from "better-auth/api";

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

// Access tokens are signed by the Better Auth JWT plugin using HS256 and the
// same shared JWT_SECRET that the Express server verifies them with.
const authBaseURL = process.env.BETTER_AUTH_URL;
const jwtAudience = process.env.NEXT_PUBLIC_APP_URL ?? authBaseURL;
const jwtSecretValue = process.env.JWT_SECRET;

if (!authBaseURL) {
  throw new Error("BETTER_AUTH_URL is not defined in your environment variables.");
}

if (!jwtAudience) {
  throw new Error(
    "NEXT_PUBLIC_APP_URL or BETTER_AUTH_URL must be defined in your environment variables.",
  );
}

if (!jwtSecretValue || jwtSecretValue.length < 32) {
  throw new Error(
    "JWT_SECRET must be defined in your environment variables and be at least 32 characters long.",
  );
}

const jwtSecret = new TextEncoder().encode(jwtSecretValue);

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
              validator: {
                input: z.enum(["patient", "doctor"]),
              },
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
        hooks: {
          before: createAuthMiddleware(async (ctx) => {
            if (ctx.path !== "/sign-up/email") {
              return;
            }

            const body = ctx.body as { password?: unknown } | undefined;
            const password = body?.password;

            // Server-side mirror of the client password policy: at least 6
            // characters with one uppercase and one lowercase letter.
            if (
              typeof password !== "string" ||
              password.length < 6 ||
              !/[a-z]/.test(password) ||
              !/[A-Z]/.test(password)
            ) {
              throw new APIError("BAD_REQUEST", {
                message:
                  "Password must be at least 6 characters and include at least one uppercase and one lowercase letter.",
              });
            }
          }),
        },
        plugins: [
          jwt({
            // Required by the plugin when using a custom `jwt.sign` callback.
            // Signing no longer uses JWKS keys, so the remote JWKS URL is only
            // a placeholder and `/api/auth/jwks` is disabled by the plugin.
            jwks: {
              remoteUrl: `${authBaseURL}/api/auth/jwks`,
              keyPairConfig: { alg: "EdDSA" },
            },
            jwt: {
              issuer: "caresync",
              audience: jwtAudience,
              expirationTime: "1h",
              definePayload: ({ user }) => ({
                email: user.email,
                role: user.role,
              }),
              sign: async (payload, header) => {
                const token = new SignJWT(payload).setProtectedHeader({
                  ...header,
                  alg: "HS256",
                  typ: "JWT",
                });

                return await token.sign(jwtSecret);
              },
            },
          }),
          nextCookies(),
        ],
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
