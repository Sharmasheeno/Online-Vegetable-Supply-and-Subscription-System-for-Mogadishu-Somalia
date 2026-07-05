import { getToken } from "./session";

export const API_BASE_URL =
  import.meta.env.VITE_API_URL?.replace(/\/$/, "") ?? "http://localhost:5000/api/v1";

type ApiErrorPayload = {
  error?: string | { message?: string };
  message?: string;
};

export async function apiRequest<T>(path: string, init?: RequestInit): Promise<T> {
  const token = getToken();
  const headers = new Headers(init?.headers);
  headers.set("Content-Type", "application/json");

  if (token) {
    headers.set("Authorization", `Bearer ${token}`);
  }

  const response = await fetch(`${API_BASE_URL}${path}`, {
    ...init,
    headers,
  });

  const text = await response.text();
  const payload = text ? (JSON.parse(text) as unknown) : {};

  if (!response.ok) {
    const errorPayload = payload as ApiErrorPayload;
    const errorMessage =
      typeof errorPayload === "object" && errorPayload !== null
        ? typeof errorPayload.error === "string"
          ? errorPayload.error
          : errorPayload.error?.message ?? errorPayload.message ?? "Request failed"
        : "Request failed";

    throw new Error(errorMessage);
  }

  return payload as T;
}

export function getRealtimeStreamUrl() {
  const token = getToken();
  if (!token) {
    return null;
  }

  return `${API_BASE_URL}/realtime/stream?token=${encodeURIComponent(token)}`;
}
