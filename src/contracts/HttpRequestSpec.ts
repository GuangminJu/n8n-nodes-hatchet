export type HttpMethod = 'GET' | 'POST';

export interface HttpRequestSpec {
  readonly method: HttpMethod;
  readonly path: string;
  readonly query?: ReadonlyArray<readonly [string, string]>;
  readonly body?: Record<string, unknown>;
}
