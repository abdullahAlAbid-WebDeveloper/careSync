import { API_ROUTES } from "@/lib/api-routes";

export const API_URL = (
  process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000"
).replace(/\/$/, "");

export interface ApiEnvelope<T> {
  success: boolean;
  data?: T;
  message?: string;
}

export interface UserProfile {
  name: string;
  email: string;
  phone: string;
  bio: string;
}

export function getApiErrorMessage(
  error: unknown,
  fallback = "Something went wrong. Please try again.",
): string {
  return error instanceof Error && error.message ? error.message : fallback;
}

async function fetchAccessToken(): Promise<string> {
  const response = await fetch("/api/auth/token", { cache: "no-store" });
  const body = (await response
    .json()
    .catch(() => null)) as { token?: string } | null;

  if (!response.ok || !body?.token) {
    throw new Error(
      "Your session could not be verified. Please sign in again.",
    );
  }

  return body.token;
}

export async function apiFetch<T>(
  path: string,
  init: RequestInit = {},
): Promise<T> {
  const token = await fetchAccessToken();
  const headers = new Headers(init.headers);
  headers.set("Authorization", `Bearer ${token}`);

  if (init.body && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }

  let response: Response;

  try {
    response = await fetch(`${API_URL}${path}`, { ...init, headers });
  } catch {
    throw new Error(
      "We could not reach the CareSync API. Make sure the server is running and try again.",
    );
  }

  const body = (await response
    .json()
    .catch(() => null)) as Partial<ApiEnvelope<T>> | null;

  if (!response.ok || !body || body.success !== true) {
    throw new Error(body?.message || `Request failed (${response.status})`);
  }

  return body.data as T;
}

function normalizeProfile(
  data: Partial<UserProfile> | null | undefined,
): UserProfile {
  return {
    name: data?.name ?? "",
    email: data?.email ?? "",
    phone: data?.phone ?? "",
    bio: data?.bio ?? "",
  };
}

export async function fetchMyProfile(): Promise<UserProfile> {
  const data = await apiFetch<Partial<UserProfile> | undefined>(API_ROUTES.me);
  return normalizeProfile(data);
}

export async function updateMyProfile(input: {
  name: string;
  phone: string;
  bio: string;
}): Promise<UserProfile> {
  const data = await apiFetch<Partial<UserProfile> | undefined>(API_ROUTES.me, {
    method: "PATCH",
    body: JSON.stringify(input),
  });

  if (!data) {
    throw new Error("The server did not return the updated profile.");
  }

  return normalizeProfile(data);
}
