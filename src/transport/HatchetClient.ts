import type { HttpRequestSpec } from '../contracts/HttpRequestSpec';
import type { HatchetConfig } from '../values/HatchetConfig';
import { err, ok, type HatchetError, type Result } from '../values/Result';
import { buildHttpError } from './ErrorEnvelope';

export type FetchLike = (input: string, init?: RequestInit) => Promise<Response>;

export interface HatchetClientOptions {
  readonly fetchImpl?: FetchLike;
  readonly timeoutMs?: number;
}

const DEFAULT_TIMEOUT_MS = 30_000;

export class HatchetClient {
  readonly #config: HatchetConfig;
  readonly #fetchImpl: FetchLike;
  readonly #timeoutMs: number;

  constructor(config: HatchetConfig, options?: HatchetClientOptions) {
    this.#config = config;
    this.#fetchImpl = options?.fetchImpl ?? fetch;
    this.#timeoutMs = options?.timeoutMs ?? DEFAULT_TIMEOUT_MS;
  }

  get tenantId() {
    return this.#config.tenantId;
  }

  redact(text: string): string {
    return this.#config.token.redactFrom(text);
  }

  async testConnection(): Promise<Result<unknown, HatchetError>> {
    return this.send({
      method: 'GET',
      path: `/api/v1/stable/tenants/${this.#config.tenantId.toPathSegment()}/events/keys`,
    });
  }

  async send(spec: HttpRequestSpec): Promise<Result<unknown, HatchetError>> {
    const url = this.#config.baseUrl.resolve(spec.path, spec.query);
    const headers: Record<string, string> = {
      Accept: 'application/json',
      Authorization: this.#config.token.toAuthorizationHeader(),
    };
    const init: RequestInit = {
      method: spec.method,
      headers,
    };

    if (spec.body !== undefined) {
      headers['Content-Type'] = 'application/json';
      init.body = JSON.stringify(spec.body);
    }

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.#timeoutMs);
    init.signal = controller.signal;

    let response: Response;
    try {
      response = await this.#fetchImpl(url, init);
    } catch (caught) {
      const rawMessage = caught instanceof Error ? caught.message : String(caught);
      const isAbort = caught instanceof Error && caught.name === 'AbortError';
      const safeMessage = isAbort
        ? `Hatchet API request timed out after ${this.#timeoutMs}ms`
        : `Hatchet API network error: ${this.#config.token.redactFrom(rawMessage)}`;
      return err({ kind: 'network', message: safeMessage });
    } finally {
      clearTimeout(timer);
    }

    let rawBody: string;
    try {
      rawBody = await response.text();
    } catch (caught) {
      const rawMessage = caught instanceof Error ? caught.message : String(caught);
      return err({
        kind: 'network',
        message: `Failed to read Hatchet API response: ${this.#config.token.redactFrom(rawMessage)}`,
      });
    }

    if (!response.ok) {
      return err(
        buildHttpError(
          response.status,
          response.statusText,
          rawBody,
          response.headers.get('retry-after'),
          this.#config.token,
        ),
      );
    }

    if (rawBody.trim().length === 0) {
      return ok({});
    }

    try {
      return ok(JSON.parse(rawBody) as unknown);
    } catch {
      return err({
        kind: 'parse',
        statusCode: response.status,
        message: `Hatchet API returned invalid JSON (HTTP ${response.status})`,
      });
    }
  }
}
