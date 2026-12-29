import { err, ok, validationError, type Result, type ValidationError } from './Result';

const REDACTED = '[REDACTED]';
const HEADER_INJECTION_PATTERN = /[\r\n\0]/;
const WHITESPACE_PATTERN = /\s/;

export class SecretToken {
  readonly #value: string;

  private constructor(value: string) {
    this.#value = value;
  }

  static parse(raw: unknown, field = 'apiToken'): Result<SecretToken, ValidationError> {
    if (typeof raw !== 'string') {
      return err(validationError(field, `${field} must be a non-empty string`));
    }
    if (HEADER_INJECTION_PATTERN.test(raw)) {
      return err(validationError(field, `${field} must not contain control or newline characters`));
    }
    const trimmed = raw.trim();
    if (trimmed.length === 0) {
      return err(validationError(field, `${field} must not be empty`));
    }
    if (WHITESPACE_PATTERN.test(trimmed)) {
      return err(
        validationError(
          field,
          `${field} must be a raw Bearer token without embedded whitespace`,
        ),
      );
    }
    return ok(new SecretToken(trimmed));
  }

  toAuthorizationHeader(): string {
    return `Bearer ${this.#value}`;
  }

  redactFrom(text: string): string {
    if (text.length === 0) {
      return text;
    }
    let sanitized = text.split(this.#value).join(REDACTED);
    const encoded = encodeURIComponent(this.#value);
    if (encoded !== this.#value) {
      sanitized = sanitized.split(encoded).join(REDACTED);
    }
    return sanitized;
  }

  toString(): string {
    return REDACTED;
  }

  toJSON(): string {
    return REDACTED;
  }

  valueOf(): string {
    return REDACTED;
  }

  [Symbol.for('nodejs.util.inspect.custom')](): string {
    return `SecretToken(${REDACTED})`;
  }
}
