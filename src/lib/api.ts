import type { ApiErrorShape } from "./types";

const BASE = import.meta.env.VITE_API_URL ?? "/api";

/** True only in the hosted demo build, which has no server behind it. */
export const isDemo = import.meta.env.VITE_DEMO === "true";

let tokenProvider: () => Promise<string | null> = async () => null;

export function setTokenProvider(provider: () => Promise<string | null>) {
  tokenProvider = provider;
}

export class RequestError extends Error {
  readonly status: number;
  readonly code: string;
  readonly fieldErrors: Record<string, string>;

  constructor(status: number, payload: ApiErrorShape | null) {
    super(payload?.error?.message ?? "Something went wrong.");
    this.name = "RequestError";
    this.status = status;
    this.code = payload?.error?.code ?? "unknown";
    this.fieldErrors = Object.fromEntries(
      (payload?.error?.details ?? []).map((d) => [d.path, d.message]),
    );
  }
}

export async function request<T>(
  path: string,
  options: { method?: string; body?: unknown; auth?: boolean } = {},
): Promise<T> {
  if (import.meta.env.VITE_DEMO === "true") {
    const { demoRequest, DemoError } = await import("../demo/backend");
    try {
      return await demoRequest<T>(
        options.method ?? "GET",
        path,
        options.body,
        await tokenProvider(),
      );
    } catch (error) {
      if (error instanceof DemoError) {
        const { code, message, details } = error;
        throw new RequestError(error.status, { error: { code, message, details } });
      }
      throw error;
    }
  }

  const headers: Record<string, string> = { "Content-Type": "application/json" };

  if (options.auth !== false) {
    const token = await tokenProvider();
    if (token) headers.Authorization = `Bearer ${token}`;
  }

  const response = await fetch(`${BASE}${path}`, {
    method: options.method ?? "GET",
    headers,
    body: options.body === undefined ? undefined : JSON.stringify(options.body),
  });

  if (response.status === 204) return undefined as T;

  const text = await response.text();
  const payload = text ? JSON.parse(text) : null;

  if (!response.ok) throw new RequestError(response.status, payload);
  return payload as T;
}

export const api = {
  books: {
    search: (params: URLSearchParams) => request(`/books?${params.toString()}`),
    get: (id: string) => request(`/books/${id}`),
    mine: () => request(`/books/mine`),
    create: (body: unknown) => request(`/books`, { method: "POST", body }),
    update: (id: string, body: unknown) => request(`/books/${id}`, { method: "PATCH", body }),
    unlist: (id: string) => request(`/books/${id}`, { method: "DELETE" }),
  },
  borrows: {
    create: (body: unknown) => request(`/borrows`, { method: "POST", body }),
    mine: () => request(`/borrows/mine`),
    incoming: () => request(`/borrows/incoming`),
    approve: (id: string) => request(`/borrows/${id}/approve`, { method: "POST", body: {} }),
    decline: (id: string) => request(`/borrows/${id}/decline`, { method: "POST", body: {} }),
    cancel: (id: string) => request(`/borrows/${id}/cancel`, { method: "POST", body: {} }),
    markReturned: (id: string) => request(`/borrows/${id}/return`, { method: "POST", body: {} }),
  },
  payments: {
    order: (borrowRequestId: string) =>
      request(`/payments/order`, { method: "POST", body: { borrowRequestId } }),
    verify: (body: unknown) => request(`/payments/verify`, { method: "POST", body }),
    simulate: (borrowRequestId: string) =>
      request(`/payments/simulate`, { method: "POST", body: { borrowRequestId } }),
  },
  profile: {
    sync: (body: unknown) => request(`/auth/sync`, { method: "POST", body }),
  },
};
