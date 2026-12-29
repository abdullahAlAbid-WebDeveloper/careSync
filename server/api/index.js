import app from "../dist/app.js";
import { connectDB } from "../dist/config/db.js";
import { syncDatabaseIndexes } from "../dist/config/indexes.js";

// Vercel serverless functions have no long-running startup hook, so the
// database connection and index sync are lazily established on the first
// request and reused by warm invocations.
let bootstrapPromise = null;

function ensureBootstrapped() {
  if (!bootstrapPromise) {
    bootstrapPromise = (async () => {
      await connectDB();
      await syncDatabaseIndexes();
    })().catch((error) => {
      bootstrapPromise = null;
      throw error;
    });
  }

  return bootstrapPromise;
}

export default async function handler(req, res) {
  try {
    await ensureBootstrapped();
  } catch (error) {
    console.error("CareSync serverless bootstrap failed:", error);

    if (!res.headersSent) {
      res.statusCode = 500;
      res.setHeader("Content-Type", "application/json");
    }

    res.end(
      JSON.stringify({
        success: false,
        message: "Service temporarily unavailable",
      }),
    );
    return;
  }

  return app(req, res);
}
