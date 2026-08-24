import { RestDataProvider } from "@svar-ui/gantt-data-provider";
import type { TMethodsConfig } from "@svar-ui/react-gantt";
import type { QueryClient } from "@tanstack/react-query";

/** Root of every mutation key this provider creates. */
export const GANTT_MUTATION_KEY = "gantt";

/**
 * All gantt writes share one scope, so TanStack runs them strictly in the order
 * the user made the changes instead of racing them against each other.
 */
const GANTT_SCOPE = { id: "gantt-sync" };

const pad = (n: number) => String(n).padStart(2, "0");

/**
 * The backend keeps dates as plain "YYYY-MM-DD HH:mm:ss" text and reads them
 * back as local time, so toISOString() would shift every task by the UTC
 * offset. This is the format the stock provider sends.
 */
function formatDate(date: Date): string {
  return (
    `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ` +
    `${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`
  );
}

function serializeDates(value: unknown): unknown {
  if (value instanceof Date) return formatDate(value);
  if (Array.isArray(value)) return value.map(serializeDates);
  if (value && typeof value === "object") {
    return Object.fromEntries(
      Object.entries(value as Record<string, unknown>).map(([key, item]) => [
        key,
        serializeDates(item),
      ])
    );
  }
  return value;
}

/**
 * Keeps everything the stock RestDataProvider does on top of the wire —
 * temp-id mapping, deferring requests that depend on a pending insert, the
 * 500ms update-task debounce, skipProvider filtering, payload shaping — and
 * replaces only the transport, so every write becomes a TanStack mutation.
 *
 * send() is the single seam that makes this possible: every action handler
 * funnels through sendBatch() -> send(), and getData() calls send() directly.
 */
export class QueryRestProvider extends RestDataProvider {
  private readonly queryClient: QueryClient;

  constructor(url: string, queryClient: QueryClient) {
    super(url);
    this.queryClient = queryClient;
  }

  /**
   * The store fires events without awaiting them, so a rejected write would end
   * up as an unhandled rejection. The failure is already recorded on the
   * mutation in the cache, which is what SyncStatus renders, so it stops here.
   */
  async exec(
    name: keyof TMethodsConfig,
    ev: TMethodsConfig[keyof TMethodsConfig]
  ): Promise<TMethodsConfig[keyof TMethodsConfig]> {
    try {
      return await super.exec(name, ev);
    } catch (error) {
      console.error(`[gantt] "${String(name)}" was not saved`, error);
      return ev;
    }
  }

  async send<T>(
    url: string,
    method: string,
    data?: unknown,
    customHeaders?: Record<string, string>
  ): Promise<T> {
    // reads are owned by useQuery, only writes go through the mutation cache
    if (method === "GET") {
      return this.request<T>(url, method, data, customHeaders);
    }

    return this.queryClient
      .getMutationCache()
      .build<T, Error, void, unknown>(this.queryClient, {
        mutationKey: [GANTT_MUTATION_KEY, method, url],
        mutationFn: () => this.request<T>(url, method, data, customHeaders),
        scope: GANTT_SCOPE,
        // a POST that timed out may already have inserted the row, so creates
        // are never replayed; updates and deletes are idempotent
        retry: method === "POST" ? 0 : 2,
        retryDelay: (attempt) => Math.min(1000 * 2 ** attempt, 8000),
      })
      .execute(undefined);
  }

  /**
   * Replaces the stock transport instead of delegating to it: the original
   * does `res.json().catch(console.error)`, so an HTTP 500 resolves to
   * undefined and the failure never reaches the caller.
   */
  private async request<T>(
    url: string,
    method: string,
    data?: unknown,
    customHeaders?: Record<string, string>
  ): Promise<T> {
    const response = await fetch(`${this._url}/${url}`, {
      method,
      headers: { "Content-Type": "application/json", ...customHeaders },
      body: data ? JSON.stringify(serializeDates(data)) : undefined,
    });

    if (!response.ok) {
      throw new Error(`${method} /${url} failed with ${response.status}`);
    }

    return response.json() as Promise<T>;
  }
}
