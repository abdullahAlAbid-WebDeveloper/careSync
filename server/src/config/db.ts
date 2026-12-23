import mongoose from "mongoose";
import { env } from "./env.js";

type MongooseCache = {
  conn: typeof mongoose | null;
  promise: Promise<typeof mongoose> | null;
};

const globalForMongoose = globalThis as typeof globalThis & {
  __caresyncMongooseCache?: MongooseCache;
};

const cache: MongooseCache = globalForMongoose.__caresyncMongooseCache ?? {
  conn: null,
  promise: null,
};

globalForMongoose.__caresyncMongooseCache = cache;

export async function connectDB(): Promise<typeof mongoose> {
  if (cache.conn) {
    return cache.conn;
  }

  if (!cache.promise) {
    cache.promise = mongoose
      .connect(env.MONGODB_URI, { serverSelectionTimeoutMS: 10_000 })
      .then((instance) => {
        console.info("MongoDB connected");
        return instance;
      });
  }

  try {
    cache.conn = await cache.promise;
    return cache.conn;
  } catch (error) {
    cache.promise = null;
    cache.conn = null;
    throw error;
  }
}

export async function disconnectDB(): Promise<void> {
  if (cache.conn) {
    await mongoose.disconnect();
    cache.conn = null;
    cache.promise = null;
  }
}
