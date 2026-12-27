import { SignJWT } from "jose";
import { MongoMemoryServer } from "mongodb-memory-server";
import mongoose from "mongoose";

export const TEST_ISSUER = "caresync";
export const TEST_AUDIENCE = "http://localhost:3000";

const jwtSecret = process.env.JWT_SECRET;

if (!jwtSecret) {
  throw new Error("JWT_SECRET is required for tests");
}

const signingKey = new TextEncoder().encode(jwtSecret);

export interface SignTokenOptions {
  expirationTime?: number | string;
  issuer?: string;
  audience?: string;
  role?: string;
  secret?: string;
}

export interface TestContext {
  signToken(subject: string, options?: SignTokenOptions): Promise<string>;
  close(): Promise<void>;
}

export async function startTestContext(): Promise<TestContext> {
  const mongoServer = await MongoMemoryServer.create();
  await mongoose.connect(mongoServer.getUri());

  return {
    signToken(subject, options = {}) {
      const key = options.secret
        ? new TextEncoder().encode(options.secret)
        : signingKey;

      return new SignJWT({ role: options.role ?? "patient" })
        .setProtectedHeader({ alg: "HS256", typ: "JWT" })
        .setSubject(subject)
        .setIssuer(options.issuer ?? TEST_ISSUER)
        .setAudience(options.audience ?? TEST_AUDIENCE)
        .setIssuedAt()
        .setExpirationTime(options.expirationTime ?? "5m")
        .sign(key);
    },
    async close() {
      await mongoose.disconnect();
      await mongoServer.stop();
    },
  };
}
