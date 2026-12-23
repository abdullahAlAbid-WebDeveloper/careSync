import { createRemoteJWKSet, jwtVerify } from "jose";
import { env } from "../../config/env.js";
import { AppError } from "../../utils/AppError.js";

const remoteJwks = createRemoteJWKSet(new URL(env.JWKS_URL));

export async function verifyAccessToken(token: string): Promise<string> {
  try {
    const { payload } = await jwtVerify(token, remoteJwks, {
      issuer: env.AUTH_ISSUER,
      audience: env.CLIENT_URL,
    });

    if (typeof payload.sub !== "string" || payload.sub.length === 0) {
      throw new AppError("Invalid or expired token", 401);
    }

    if (typeof payload.exp !== "number") {
      throw new AppError("Invalid or expired token", 401);
    }

    return payload.sub;
  } catch (error) {
    if (error instanceof AppError) {
      throw error;
    }
    throw new AppError("Invalid or expired token", 401);
  }
}
