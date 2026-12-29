import { err, ok, validationError, type Result, type ValidationError } from './Result';

export const DEFAULT_BASE_URL = 'https://cloud.onhatchet.run';

export class BaseUrl {
  readonly #originAndPath: string;

  private constructor(originAndPath: string) {
    this.#originAndPath = originAndPath;
  }

  static parse(raw: unknown, field = 'baseUrl'): Result<BaseUrl, ValidationError> {
    if (typeof raw !== 'string') {
      return err(validationError(field, `${field} must be an http(s) URL string`));
    }
    const trimmed = raw.trim();
    if (trimmed.length === 0) {
      return err(validationError(field, `${field} must not be empty`));
    }

    let parsed: URL;
    try {
      parsed = new URL(trimmed);
    } catch {
      return err(validationError(field, `${field} must be a valid URL`));
    }

    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
      return err(validationError(field, `${field} must use http or https protocol`));
    }
    if (parsed.username !== '' || parsed.password !== '') {
      return err(validationError(field, `${field} must not embed credentials in the URL`));
    }
    if (parsed.search !== '' || parsed.hash !== '') {
      return err(validationError(field, `${field} must not include query parameters or fragments`));
    }

    const normalizedPath = parsed.pathname.replace(/\/+$/, '');
    return ok(new BaseUrl(`${parsed.origin}${normalizedPath}`));
  }

  resolve(path: string, query?: ReadonlyArray<readonly [string, string]>): string {
    const normalizedPath = path.startsWith('/') ? path : `/${path}`;
    const url = new URL(`${this.#originAndPath}${normalizedPath}`);
    if (query) {
      for (const [key, value] of query) {
        url.searchParams.append(key, value);
      }
    }
    return url.toString();
  }

  toString(): string {
    return this.#originAndPath;
  }
}
