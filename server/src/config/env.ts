import dotenv from "dotenv";
import { z } from "zod";

dotenv.config({ quiet: true });

const portSchema = z.preprocess(
  (value) => {
    if (typeof value === "string" && value.trim() !== "") {
      return Number(value);
    }
    return value;
  },
  z
    .number({ error: "PORT is required and must be a number" })
    .int("PORT must be an integer")
    .min(1, "PORT must be at least 1")
    .max(65535, "PORT must be at most 65535"),
);

const requiredUrl = (name: string) =>
  z.url({ error: `${name} must be a valid URL` }).min(1, `${name} is required`);

const envSchema = z.object({
  NODE_ENV: z
    .enum(["development", "test", "production"], {
      error: "NODE_ENV must be development, test or production",
    })
    .default("development"),
  PORT: portSchema,
  MONGODB_URI: z
    .string({ error: "MONGODB_URI is required" })
    .min(1, "MONGODB_URI is required")
    .regex(
      /^mongodb(\+srv)?:\/\//,
      "MONGODB_URI must start with mongodb:// or mongodb+srv://",
    ),
  CLIENT_URL: requiredUrl("CLIENT_URL"),
  AUTH_ISSUER: requiredUrl("AUTH_ISSUER"),
  JWKS_URL: requiredUrl("JWKS_URL"),
  JWT_SECRET: z
    .string({ error: "JWT_SECRET is required" })
    .min(1, "JWT_SECRET is required"),
});

const parsedEnv = envSchema.safeParse(process.env);

if (!parsedEnv.success) {
  const details = parsedEnv.error.issues
    .map((issue) => `- ${issue.path.join(".") || "env"}: ${issue.message}`)
    .join("\n");
  console.error(`Invalid environment configuration:\n${details}`);
  process.exit(1);
}

export const env = parsedEnv.data;
export type Env = typeof env;
