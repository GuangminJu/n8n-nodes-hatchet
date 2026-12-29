import {
  parseJsonObject,
  parseNonEmptyString,
  parseOptionalInt,
  parseOptionalJsonObject,
  parseOptionalNonEmptyString,
} from '../values/CommonInputs';
import { ok, type Result, type ValidationError } from '../values/Result';
import { TenantId } from '../values/Uuid';
import type { HttpRequestSpec } from './HttpRequestSpec';

export interface PushEventInput {
  readonly key: string;
  readonly data: Record<string, unknown>;
  readonly additionalMetadata?: Record<string, unknown>;
  readonly priority?: number;
  readonly scope?: string;
}

export function parsePushEventInput(
  raw: Record<string, unknown>,
): Result<PushEventInput, ValidationError> {
  const key = parseNonEmptyString(raw.key, 'key');
  if (!key.ok) return key;

  const data = parseJsonObject(raw.data ?? '{}', 'data');
  if (!data.ok) return data;

  const additionalMetadata = parseOptionalJsonObject(
    raw.additionalMetadata,
    'additionalMetadata',
  );
  if (!additionalMetadata.ok) return additionalMetadata;

  const priority = parseOptionalInt(raw.priority, 'priority', { min: 1, max: 3 });
  if (!priority.ok) return priority;

  const scope = parseOptionalNonEmptyString(raw.scope, 'scope');
  if (!scope.ok) return scope;

  return ok({
    key: key.value,
    data: data.value,
    ...(additionalMetadata.value !== undefined
      ? { additionalMetadata: additionalMetadata.value }
      : {}),
    ...(priority.value !== undefined ? { priority: priority.value } : {}),
    ...(scope.value !== undefined ? { scope: scope.value } : {}),
  });
}

export function buildPushEventRequest(
  tenantId: TenantId,
  input: PushEventInput,
): HttpRequestSpec {
  const body: Record<string, unknown> = {
    key: input.key,
    data: input.data,
  };
  if (input.additionalMetadata !== undefined) {
    body.additionalMetadata = input.additionalMetadata;
  }
  if (input.priority !== undefined) {
    body.priority = input.priority;
  }
  if (input.scope !== undefined) {
    body.scope = input.scope;
  }

  // Hatchet OpenAPI defines event ingestion (operationId: event:create) at /api/v1/tenants/{tenant}/events.
  return {
    method: 'POST',
    path: `/api/v1/tenants/${tenantId.toPathSegment()}/events`,
    body,
  };
}
