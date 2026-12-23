import { createServer, type Server } from "node:http";
import express from "express";
import { exportJWK, generateKeyPair, SignJWT } from "jose";
import { MongoMemoryServer } from "mongodb-memory-server";
import mongoose from "mongoose";
import request from "supertest";
import {
  afterAll,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
} from "vitest";
import app from "../src/app.js";
import { errorHandler } from "../src/middlewares/errorHandler.js";
import {
  requireAuth,
  requireRole,
} from "../src/modules/auth/auth.middleware.js";
import { UserModel } from "../src/modules/users/user.model.js";

const JWKS_PORT = 4011;
const TEST_ISSUER = "http://localhost:3000";
const TEST_AUDIENCE = "http://localhost:3000";

let jwksServer: Server;
let mongoServer: MongoMemoryServer;
let privateKey: Awaited<ReturnType<typeof generateKeyPair>>["privateKey"];

const roleApp = express();
roleApp.get(
  "/operator-only",
  requireAuth,
  requireRole("operator"),
  (_req, res) => {
    res.status(200).json({
      success: true,
      data: { allowed: true },
      message: "Operator access granted",
    });
  },
);
roleApp.use(errorHandler);

function signToken(
  subject: string,
  options: {
    expirationTime?: number | string;
    issuer?: string;
    audience?: string;
    role?: string;
  } = {},
): Promise<string> {
  return new SignJWT({ role: options.role ?? "patient" })
    .setProtectedHeader({ alg: "EdDSA", kid: "test-key", typ: "JWT" })
    .setSubject(subject)
    .setIssuer(options.issuer ?? TEST_ISSUER)
    .setAudience(options.audience ?? TEST_AUDIENCE)
    .setIssuedAt()
    .setExpirationTime(options.expirationTime ?? "5m")
    .sign(privateKey);
}

async function createUser(
  overrides: {
    role?: "patient" | "operator" | "admin";
    status?: "active" | "suspended";
    name?: string;
  } = {},
) {
  const suffix = new mongoose.Types.ObjectId().toString();

  return UserModel.create({
    name: overrides.name ?? "Ayesha Rahman",
    email: `user-${suffix}@caresync.test`,
    role: overrides.role ?? "patient",
    status: overrides.status ?? "active",
  });
}

beforeAll(async () => {
  const keyPair = await generateKeyPair("EdDSA", {
    crv: "Ed25519",
    extractable: true,
  });
  privateKey = keyPair.privateKey;

  const publicJwk = {
    ...(await exportJWK(keyPair.publicKey)),
    kid: "test-key",
    alg: "EdDSA",
    use: "sig",
  };

  jwksServer = createServer((req, res) => {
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

  mongoServer = await MongoMemoryServer.create();
  await mongoose.connect(mongoServer.getUri());
});

afterAll(async () => {
  await mongoose.disconnect();
  await mongoServer.stop();
  await new Promise<void>((resolve) => jwksServer.close(() => resolve()));
});

beforeEach(async () => {
  await UserModel.deleteMany({});
});

describe("GET /api/me authentication", () => {
  it("returns 401 when no token is provided", async () => {
    const response = await request(app).get("/api/me");

    expect(response.status).toBe(401);
    expect(response.body).toMatchObject({
      success: false,
      message: "Authentication required",
    });
  });

  it("returns 401 for a malformed token", async () => {
    const response = await request(app)
      .get("/api/me")
      .set("Authorization", "Bearer not-a-valid-jwt");

    expect(response.status).toBe(401);
    expect(response.body).toMatchObject({
      success: false,
      message: "Invalid or expired token",
    });
  });

  it("returns 401 for an expired token", async () => {
    const user = await createUser();
    const token = await signToken(user.id, {
      expirationTime: Math.floor(Date.now() / 1000) - 60,
    });

    const response = await request(app)
      .get("/api/me")
      .set("Authorization", `Bearer ${token}`);

    expect(response.status).toBe(401);
    expect(response.body).toMatchObject({
      success: false,
      message: "Invalid or expired token",
    });
  });

  it("returns 401 for a token with the wrong issuer", async () => {
    const user = await createUser();
    const token = await signToken(user.id, {
      issuer: "http://wrong-issuer.test",
    });

    const response = await request(app)
      .get("/api/me")
      .set("Authorization", `Bearer ${token}`);

    expect(response.status).toBe(401);
  });

  it("returns 401 for a token with the wrong audience", async () => {
    const user = await createUser();
    const token = await signToken(user.id, {
      audience: "http://wrong-audience.test",
    });

    const response = await request(app)
      .get("/api/me")
      .set("Authorization", `Bearer ${token}`);

    expect(response.status).toBe(401);
  });

  it("returns the current user for a valid token", async () => {
    const user = await createUser({ name: "Dr. Ayesha Rahman" });
    const token = await signToken(user.id);

    const response = await request(app)
      .get("/api/me")
      .set("Authorization", `Bearer ${token}`);

    expect(response.status).toBe(200);
    expect(response.body).toMatchObject({
      success: true,
      data: {
        id: user.id,
        name: "Dr. Ayesha Rahman",
        email: user.email,
        role: "patient",
        status: "active",
      },
      message: "Current user retrieved",
    });
  });

  it("rejects a suspended user even with a valid token", async () => {
    const user = await createUser();
    const token = await signToken(user.id);
    await UserModel.updateOne(
      { _id: user._id },
      { $set: { status: "suspended" } },
    );

    const response = await request(app)
      .get("/api/me")
      .set("Authorization", `Bearer ${token}`);

    expect(response.status).toBe(403);
    expect(response.body).toMatchObject({
      success: false,
      message: "Account is suspended",
    });
  });
});

describe("requireRole", () => {
  it("returns 403 when the user has the wrong role", async () => {
    const user = await createUser({ role: "patient" });
    const token = await signToken(user.id, { role: "admin" });

    const response = await request(roleApp)
      .get("/operator-only")
      .set("Authorization", `Bearer ${token}`);

    expect(response.status).toBe(403);
    expect(response.body).toMatchObject({
      success: false,
      message: "Forbidden: insufficient role",
    });
  });

  it("uses the role from the database so role changes apply immediately", async () => {
    const user = await createUser({ role: "patient" });
    const token = await signToken(user.id, { role: "patient" });
    await UserModel.updateOne(
      { _id: user._id },
      { $set: { role: "operator" } },
    );

    const response = await request(roleApp)
      .get("/operator-only")
      .set("Authorization", `Bearer ${token}`);

    expect(response.status).toBe(200);
    expect(response.body).toMatchObject({
      success: true,
      data: { allowed: true },
    });
  });
});
