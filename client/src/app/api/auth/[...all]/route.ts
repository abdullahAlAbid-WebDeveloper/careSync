import { getAuth } from "@/lib/auth";
import { toNextJsHandler } from "better-auth/next-js";

let handlerCache: ReturnType<typeof toNextJsHandler> | null = null;

async function getHandler() {
  if (!handlerCache) {
    const auth = await getAuth();
    handlerCache = toNextJsHandler(auth);
  }
  return handlerCache;
}

export async function GET(request: Request) {
  const handler = await getHandler();
  return handler.GET(request);
}

export async function POST(request: Request) {
  const handler = await getHandler();
  return handler.POST(request);
}