import { err, ok, validationError, type Result, type ValidationError } from './Result';

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export class Uuid {
  readonly #value: string;

  private constructor(value: string) {
    this.#value = value;
  }

  static parse(raw: unknown, field: string): Result<Uuid, ValidationError> {
    if (typeof raw !== 'string') {
      return err(validationError(field, `${field} must be a UUID string`));
    }
    const trimmed = raw.trim();
    if (trimmed.length !== 36 || !UUID_PATTERN.test(trimmed)) {
      return err(
        validationError(
          field,
          `${field} must be a valid 36-character UUID (xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx)`,
        ),
      );
    }
    return ok(new Uuid(trimmed));
  }

  toString(): string {
    return this.#value;
  }

  toPathSegment(): string {
    return encodeURIComponent(this.#value);
  }
}

export class TenantId {
  readonly #uuid: Uuid;

  private constructor(uuid: Uuid) {
    this.#uuid = uuid;
  }

  static parse(raw: unknown, field = 'tenantId'): Result<TenantId, ValidationError> {
    const parsed = Uuid.parse(raw, field);
    if (!parsed.ok) {
      return parsed;
    }
    return ok(new TenantId(parsed.value));
  }

  toString(): string {
    return this.#uuid.toString();
  }

  toPathSegment(): string {
    return this.#uuid.toPathSegment();
  }
}
