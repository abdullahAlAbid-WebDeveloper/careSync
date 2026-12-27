import type { Server } from "node:http";
import app from "./app.js";
import { connectDB, disconnectDB } from "./config/db.js";
import { env } from "./config/env.js";
import { syncDatabaseIndexes } from "./config/indexes.js";

const startServer = async (): Promise<void> => {
  try {
    await connectDB();
    await syncDatabaseIndexes();

    const server: Server = app.listen(env.PORT, () => {
      console.info(
        `CareSync API listening on http://localhost:${env.PORT} (${env.NODE_ENV})`,
      );
    });

    const shutdown = (signal: NodeJS.Signals): void => {
      console.info(`${signal} received, shutting down`);
      server.close(() => {
        void disconnectDB().finally(() => process.exit(0));
      });
    };

    process.on("SIGINT", () => shutdown("SIGINT"));
    process.on("SIGTERM", () => shutdown("SIGTERM"));
  } catch (error) {
    console.error("Failed to start CareSync API:", error);
    process.exit(1);
  }
};

void startServer();
