import { createServer, type Server } from "node:http";
import { exportJWK, generateKeyPair, SignJWT } from "jose";
import { MongoMemoryServer } from "mongodb-memory-server";
import mongoose from "mongoose";

export const TEST_ISSUER = "http://localhost:3000";
export const TEST_AUDIENCE = "http://localhost:3000";
const JWKS_PORT = 4011;

export interface SignTokenOptions {
  expirationTime?: number | string;
  issuer?: string;
  audience?: string;
  role?: string;
}

export interface TestContext {
  signToken(subject: string, options?: SignTokenOptions): Promise<string>;
  close(): Promise<void>;
}

export async function startTestContext(): Promise<TestContext> {
  const keyPair = await generateKeyPair("EdDSA", {
    crv: "Ed25519",
    extractable: true,
  });

  const publicJwk = {
    ...(await exportJWK(keyPair.publicKey)),
    kid: "test-key",
    alg: "EdDSA",
    use: "sig",
  };

  const jwksServer: Server = createServer((req, res) => {
    if (req.method === "GET" && req.url === "/jwks") {
      res.writeHead(200, { "content-type": "application/json" });
      res.end(JSON.stringify({ keys: [publicJwk] }));
      return;
    }

    res.writeHead(404, { "content-type": "application/json" });
    res.end(JSON.stringify({ error: "not_found" }));
  });

  await new Promise<void>((resolve, reject) => {
    jwksServer.once("error", reject);
    jwksServer.listen(JWKS_PORT, "127.0.0.1", () => resolve());
  });

  const mongoServer = await MongoMemoryServer.create();
  await mongoose.connect(mongoServer.getUri());

  return {
    signToken(subject, options = {}) {
      return new SignJWT({ role: options.role ?? "patient" })
        .setProtectedHeader({ alg: "EdDSA", kid: "test-key", typ: "JWT" })
        .setSubject(subject)
        .setIssuer(options.issuer ?? TEST_ISSUER)
        .setAudience(options.audience ?? TEST_AUDIENCE)
        .setIssuedAt()
        .setExpirationTime(options.expirationTime ?? "5m")
        .sign(keyPair.privateKey);
    },
    async close() {
      await mongoose.disconnect();
      await mongoServer.stop();
      await new Promise<void>((resolve) => jwksServer.close(() => resolve()));
    },
  };
}
