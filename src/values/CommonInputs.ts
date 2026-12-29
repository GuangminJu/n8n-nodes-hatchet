import { err, ok, validationError, type Result, type ValidationError } from './Result';
import { Uuid } from './Uuid';

export const V1_TASK_STATUSES = [
  'QUEUED',
  'RUNNING',
  'COMPLETED',
  'CANCELLED',
  'FAILED',
] as const;
export type V1TaskStatus = (typeof V1_TASK_STATUSES)[number];

export const V1_RUNNING_FILTERS = ['ALL', 'EVICTED', 'ON_WORKER'] as const;
export type V1RunningFilter = (typeof V1_RUNNING_FILTERS)[number];

export const V1_ADDITIONAL_METADATA_OPERATORS = ['OR', 'AND'] as const;
export type V1AdditionalMetadataOperator = (typeof V1_ADDITIONAL_METADATA_OPERATORS)[number];

export const V1_LOG_LINE_LEVELS = ['DEBUG', 'INFO', 'WARN', 'ERROR'] as const;
export type V1LogLineLevel = (typeof V1_LOG_LINE_LEVELS)[number];

export const V1_LOG_LINE_ORDER_BY_DIRECTIONS = ['ASC', 'DESC'] as const;
export type V1LogLineOrderByDirection = (typeof V1_LOG_LINE_ORDER_BY_DIRECTIONS)[number];

const ISO_DATETIME_PATTERN =
  /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,9})?(?:Z|[+-]\d{2}:\d{2})$/;

export function parseNonEmptyString(raw: unknown, field: string): Result<string, ValidationError> {
  if (typeof raw !== 'string') {
    return err(validationError(field, `${field} must be a string`));
  }
  const trimmed = raw.trim();
  if (trimmed.length === 0) {
    return err(validationError(field, `${field} must not be empty`));
  }
  return ok(trimmed);
}

export function parseOptionalNonEmptyString(
  raw: unknown,
  field: string,
): Result<string | undefined, ValidationError> {
  if (raw === undefined || raw === null || raw === '') {
    return ok(undefined);
  }
  return parseNonEmptyString(raw, field);
}

export function parseIsoDateTime(raw: unknown, field: string): Result<string, ValidationError> {
  if (typeof raw !== 'string') {
    return err(validationError(field, `${field} must be an ISO-8601 date-time string`));
  }
  const trimmed = raw.trim();
  if (!ISO_DATETIME_PATTERN.test(trimmed) || Number.isNaN(Date.parse(trimmed))) {
    return err(
      validationError(
        field,
        `${field} must be a valid RFC3339/ISO-8601 date-time string (e.g. 2026-01-01T00:00:00Z)`,
      ),
    );
  }
  return ok(trimmed);
}

export function parseOptionalIsoDateTime(
  raw: unknown,
  field: string,
): Result<string | undefined, ValidationError> {
  if (raw === undefined || raw === null || raw === '') {
    return ok(undefined);
  }
  return parseIsoDateTime(raw, field);
}

export function parseRequiredBoolean(raw: unknown, field: string): Result<boolean, ValidationError> {
  if (typeof raw !== 'boolean') {
    return err(validationError(field, `${field} must be a boolean`));
  }
  return ok(raw);
}

export function parseOptionalBoolean(
  raw: unknown,
  field: string,
): Result<boolean | undefined, ValidationError> {
  if (raw === undefined || raw === null || raw === '') {
    return ok(undefined);
  }
  if (typeof raw !== 'boolean') {
    return err(validationError(field, `${field} must be a boolean`));
  }
  return ok(raw);
}

export function parseOptionalInt(
  raw: unknown,
  field: string,
  bounds: { readonly min: number; readonly max?: number },
): Result<number | undefined, ValidationError> {
  if (raw === undefined || raw === null || raw === '') {
    return ok(undefined);
  }
  if (typeof raw !== 'number' || !Number.isInteger(raw)) {
    return err(validationError(field, `${field} must be an integer`));
  }
  if (raw < bounds.min) {
    return err(validationError(field, `${field} must be >= ${bounds.min}`));
  }
  if (bounds.max !== undefined && raw > bounds.max) {
    return err(validationError(field, `${field} must be <= ${bounds.max}`));
  }
  return ok(raw);
}

export function parseJsonObject(
  raw: unknown,
  field: string,
): Result<Record<string, unknown>, ValidationError> {
  let candidate: unknown = raw;
  if (typeof raw === 'string') {
    const trimmed = raw.trim();
    if (trimmed.length === 0) {
      return err(validationError(field, `${field} must be a JSON object`));
    }
    try {
      candidate = JSON.parse(trimmed) as unknown;
    } catch {
      return err(validationError(field, `${field} must be valid JSON`));
    }
  }
  if (typeof candidate !== 'object' || candidate === null || Array.isArray(candidate)) {
    return err(validationError(field, `${field} must be a JSON object`));
  }
  return ok(candidate as Record<string, unknown>);
}

export function parseOptionalJsonObject(
  raw: unknown,
  field: string,
): Result<Record<string, unknown> | undefined, ValidationError> {
  if (raw === undefined || raw === null || raw === '') {
    return ok(undefined);
  }
  if (typeof raw === 'string' && raw.trim() === '') {
    return ok(undefined);
  }
  return parseJsonObject(raw, field);
}

function splitDelimitedInput(raw: unknown, field: string): Result<string[], ValidationError> {
  if (raw === undefined || raw === null || raw === '') {
    return ok([]);
  }
  if (typeof raw === 'string') {
    const parts = raw
      .split(/[\n,]/)
      .map((entry) => entry.trim())
      .filter((entry) => entry.length > 0);
    return ok(parts);
  }
  if (Array.isArray(raw)) {
    const parts: string[] = [];
    for (const item of raw) {
      if (typeof item !== 'string') {
        return err(validationError(field, `${field} items must be strings`));
      }
      const trimmed = item.trim();
      if (trimmed.length > 0) {
        parts.push(trimmed);
      }
    }
    return ok(parts);
  }
  return err(validationError(field, `${field} must be a string list or comma-separated string`));
}

export function parseOptionalUuidList(
  raw: unknown,
  field: string,
): Result<ReadonlyArray<Uuid> | undefined, ValidationError> {
  const split = splitDelimitedInput(raw, field);
  if (!split.ok) {
    return split;
  }
  if (split.value.length === 0) {
    return ok(undefined);
  }
  const uuids: Uuid[] = [];
  for (const item of split.value) {
    const parsed = Uuid.parse(item, field);
    if (!parsed.ok) {
      return parsed;
    }
    uuids.push(parsed.value);
  }
  return ok(uuids);
}

export function parseOptionalMetadataPairs(
  raw: unknown,
  field: string,
): Result<ReadonlyArray<string> | undefined, ValidationError> {
  const split = splitDelimitedInput(raw, field);
  if (!split.ok) {
    return split;
  }
  if (split.value.length === 0) {
    return ok(undefined);
  }
  for (const entry of split.value) {
    const separator = entry.indexOf(':');
    if (separator <= 0 || separator === entry.length - 1) {
      return err(
        validationError(
          field,
          `${field} entries must use non-empty key:value pairs (got "${entry}")`,
        ),
      );
    }
  }
  return ok(split.value);
}

export function parseOptionalStringList(
  raw: unknown,
  field: string,
): Result<ReadonlyArray<string> | undefined, ValidationError> {
  const split = splitDelimitedInput(raw, field);
  if (!split.ok) {
    return split;
  }
  if (split.value.length === 0) {
    return ok(undefined);
  }
  return ok(split.value);
}

export function parseOptionalEnum<T extends string>(
  raw: unknown,
  allowed: ReadonlyArray<T>,
  field: string,
): Result<T | undefined, ValidationError> {
  if (raw === undefined || raw === null || raw === '') {
    return ok(undefined);
  }
  if (typeof raw !== 'string' || !allowed.includes(raw as T)) {
    return err(validationError(field, `${field} must be one of: ${allowed.join(', ')}`));
  }
  return ok(raw as T);
}

export function parseOptionalEnumList<T extends string>(
  raw: unknown,
  allowed: ReadonlyArray<T>,
  field: string,
): Result<ReadonlyArray<T> | undefined, ValidationError> {
  const split = splitDelimitedInput(raw, field);
  if (!split.ok) {
    return split;
  }
  if (split.value.length === 0) {
    return ok(undefined);
  }
  const values: T[] = [];
  for (const item of split.value) {
    if (!allowed.includes(item as T)) {
      return err(validationError(field, `${field} values must be one of: ${allowed.join(', ')}`));
    }
    values.push(item as T);
  }
  return ok(values);
}
