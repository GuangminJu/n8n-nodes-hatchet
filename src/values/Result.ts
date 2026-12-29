export interface Ok<T> {
  readonly ok: true;
  readonly value: T;
}

export interface Err<E> {
  readonly ok: false;
  readonly error: E;
}

export type Result<T, E> = Ok<T> | Err<E>;

export function ok<T>(value: T): Ok<T> {
  return { ok: true, value };
}

export function err<E>(error: E): Err<E> {
  return { ok: false, error };
}

export interface ValidationError {
  readonly kind: 'validation';
  readonly field: string;
  readonly message: string;
}

export interface HatchetApiErrorDetail {
  readonly code?: number;
  readonly field?: string;
  readonly description: string;
  readonly docsLink?: string;
}

export interface HttpError {
  readonly kind: 'http';
  readonly statusCode: number;
  readonly message: string;
  readonly retryAfterSeconds?: number;
  readonly apiErrors?: ReadonlyArray<HatchetApiErrorDetail>;
}

export interface NetworkError {
  readonly kind: 'network';
  readonly message: string;
}

export interface ParseError {
  readonly kind: 'parse';
  readonly statusCode: number;
  readonly message: string;
}

export type HatchetError = ValidationError | HttpError | NetworkError | ParseError;

export function validationError(field: string, message: string): ValidationError {
  return { kind: 'validation', field, message };
}
