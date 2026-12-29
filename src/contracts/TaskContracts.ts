import {
  V1_ADDITIONAL_METADATA_OPERATORS,
  V1_LOG_LINE_LEVELS,
  V1_LOG_LINE_ORDER_BY_DIRECTIONS,
  V1_RUNNING_FILTERS,
  V1_TASK_STATUSES,
  parseIsoDateTime,
  parseOptionalEnum,
  parseOptionalEnumList,
  parseOptionalInt,
  parseOptionalIsoDateTime,
  parseOptionalMetadataPairs,
  parseOptionalNonEmptyString,
  parseOptionalStringList,
  parseOptionalUuidList,
  type V1AdditionalMetadataOperator,
  type V1LogLineLevel,
  type V1LogLineOrderByDirection,
  type V1RunningFilter,
  type V1TaskStatus,
} from '../values/CommonInputs';
import { err, ok, validationError, type Result, type ValidationError } from '../values/Result';
import { TenantId, Uuid } from '../values/Uuid';
import type { HttpRequestSpec } from './HttpRequestSpec';

export interface GetTaskInput {
  readonly taskId: Uuid;
  readonly attempt?: number;
}

export interface ListTaskEventsInput {
  readonly taskId: Uuid;
  readonly offset?: number;
  readonly limit?: number;
}

export interface ListTaskLogsInput {
  readonly taskId: Uuid;
  readonly limit?: number;
  readonly since?: string;
  readonly until?: string;
  readonly search?: string;
  readonly levels?: ReadonlyArray<V1LogLineLevel>;
  readonly orderByDirection?: V1LogLineOrderByDirection;
  readonly attempt?: number;
}

export interface TaskFilterInput {
  readonly since: string;
  readonly until?: string;
  readonly statuses?: ReadonlyArray<V1TaskStatus>;
  readonly workflowIds?: ReadonlyArray<Uuid>;
  readonly additionalMetadata?: ReadonlyArray<string>;
  readonly additionalMetadataOperator?: V1AdditionalMetadataOperator;
  readonly runningFilter?: V1RunningFilter;
  readonly idempotencyKeys?: ReadonlyArray<string>;
}

export interface TaskBulkActionInput {
  readonly externalIds?: ReadonlyArray<Uuid>;
  readonly filter?: TaskFilterInput;
}

export function parseGetTaskInput(
  raw: Record<string, unknown>,
): Result<GetTaskInput, ValidationError> {
  const taskId = Uuid.parse(raw.taskId, 'taskId');
  if (!taskId.ok) return taskId;

  const attempt = parseOptionalInt(raw.attempt, 'attempt', { min: 1 });
  if (!attempt.ok) return attempt;

  return ok({
    taskId: taskId.value,
    ...(attempt.value !== undefined ? { attempt: attempt.value } : {}),
  });
}

export function buildGetTaskRequest(input: GetTaskInput): HttpRequestSpec {
  const query: Array<readonly [string, string]> = [];
  if (input.attempt !== undefined) {
    query.push(['attempt', String(input.attempt)]);
  }
  return {
    method: 'GET',
    path: `/api/v1/stable/tasks/${input.taskId.toPathSegment()}`,
    ...(query.length > 0 ? { query } : {}),
  };
}

export function parseListTaskEventsInput(
  raw: Record<string, unknown>,
): Result<ListTaskEventsInput, ValidationError> {
  const taskId = Uuid.parse(raw.taskId, 'taskId');
  if (!taskId.ok) return taskId;

  const offset = parseOptionalInt(raw.offset, 'offset', { min: 0 });
  if (!offset.ok) return offset;

  const limit = parseOptionalInt(raw.limit, 'limit', { min: 1 });
  if (!limit.ok) return limit;

  return ok({
    taskId: taskId.value,
    ...(offset.value !== undefined ? { offset: offset.value } : {}),
    ...(limit.value !== undefined ? { limit: limit.value } : {}),
  });
}

export function buildListTaskEventsRequest(input: ListTaskEventsInput): HttpRequestSpec {
  const query: Array<readonly [string, string]> = [];
  if (input.offset !== undefined) query.push(['offset', String(input.offset)]);
  if (input.limit !== undefined) query.push(['limit', String(input.limit)]);

  return {
    method: 'GET',
    path: `/api/v1/stable/tasks/${input.taskId.toPathSegment()}/task-events`,
    ...(query.length > 0 ? { query } : {}),
  };
}

export function parseListTaskLogsInput(
  raw: Record<string, unknown>,
): Result<ListTaskLogsInput, ValidationError> {
  const taskId = Uuid.parse(raw.taskId, 'taskId');
  if (!taskId.ok) return taskId;

  const limit = parseOptionalInt(raw.limit, 'limit', { min: 1 });
  if (!limit.ok) return limit;

  const since = parseOptionalIsoDateTime(raw.since, 'since');
  if (!since.ok) return since;

  const until = parseOptionalIsoDateTime(raw.until, 'until');
  if (!until.ok) return until;

  const search = parseOptionalNonEmptyString(raw.search, 'search');
  if (!search.ok) return search;

  const levels = parseOptionalEnumList(raw.levels, V1_LOG_LINE_LEVELS, 'levels');
  if (!levels.ok) return levels;

  const orderByDirection = parseOptionalEnum(
    raw.orderByDirection,
    V1_LOG_LINE_ORDER_BY_DIRECTIONS,
    'orderByDirection',
  );
  if (!orderByDirection.ok) return orderByDirection;

  const attempt = parseOptionalInt(raw.attempt, 'attempt', { min: 1 });
  if (!attempt.ok) return attempt;

  return ok({
    taskId: taskId.value,
    ...(limit.value !== undefined ? { limit: limit.value } : {}),
    ...(since.value !== undefined ? { since: since.value } : {}),
    ...(until.value !== undefined ? { until: until.value } : {}),
    ...(search.value !== undefined ? { search: search.value } : {}),
    ...(levels.value !== undefined ? { levels: levels.value } : {}),
    ...(orderByDirection.value !== undefined ? { orderByDirection: orderByDirection.value } : {}),
    ...(attempt.value !== undefined ? { attempt: attempt.value } : {}),
  });
}

export function buildListTaskLogsRequest(input: ListTaskLogsInput): HttpRequestSpec {
  const query: Array<readonly [string, string]> = [];
  if (input.limit !== undefined) query.push(['limit', String(input.limit)]);
  if (input.since !== undefined) query.push(['since', input.since]);
  if (input.until !== undefined) query.push(['until', input.until]);
  if (input.search !== undefined) query.push(['search', input.search]);
  if (input.levels) {
    for (const level of input.levels) {
      query.push(['levels', level]);
    }
  }
  if (input.orderByDirection !== undefined) {
    query.push(['order_by_direction', input.orderByDirection]);
  }
  if (input.attempt !== undefined) query.push(['attempt', String(input.attempt)]);

  return {
    method: 'GET',
    path: `/api/v1/stable/tasks/${input.taskId.toPathSegment()}/logs`,
    ...(query.length > 0 ? { query } : {}),
  };
}

function hasAnyFilterField(raw: Record<string, unknown>): boolean {
  const keys = [
    'since',
    'until',
    'statuses',
    'workflowIds',
    'additionalMetadata',
    'additionalMetadataOperator',
    'runningFilter',
    'idempotencyKeys',
  ];
  return keys.some((key) => {
    const val = raw[key];
    if (val === undefined || val === null || val === '') return false;
    if (Array.isArray(val) && val.length === 0) return false;
    return true;
  });
}

export function parseTaskBulkActionInput(
  raw: Record<string, unknown>,
): Result<TaskBulkActionInput, ValidationError> {
  const externalIds = parseOptionalUuidList(raw.externalIds, 'externalIds');
  if (!externalIds.ok) return externalIds;

  const filterRaw =
    typeof raw.filter === 'object' && raw.filter !== null && !Array.isArray(raw.filter)
      ? (raw.filter as Record<string, unknown>)
      : raw;

  let filter: TaskFilterInput | undefined;
  if (hasAnyFilterField(filterRaw)) {
    const since = parseIsoDateTime(filterRaw.since, 'filter.since');
    if (!since.ok) return since;

    const until = parseOptionalIsoDateTime(filterRaw.until, 'filter.until');
    if (!until.ok) return until;

    const statuses = parseOptionalEnumList(filterRaw.statuses, V1_TASK_STATUSES, 'filter.statuses');
    if (!statuses.ok) return statuses;

    const workflowIds = parseOptionalUuidList(filterRaw.workflowIds, 'filter.workflowIds');
    if (!workflowIds.ok) return workflowIds;

    const additionalMetadata = parseOptionalMetadataPairs(
      filterRaw.additionalMetadata,
      'filter.additionalMetadata',
    );
    if (!additionalMetadata.ok) return additionalMetadata;

    const additionalMetadataOperator = parseOptionalEnum(
      filterRaw.additionalMetadataOperator,
      V1_ADDITIONAL_METADATA_OPERATORS,
      'filter.additionalMetadataOperator',
    );
    if (!additionalMetadataOperator.ok) return additionalMetadataOperator;

    const runningFilter = parseOptionalEnum(
      filterRaw.runningFilter,
      V1_RUNNING_FILTERS,
      'filter.runningFilter',
    );
    if (!runningFilter.ok) return runningFilter;

    const idempotencyKeys = parseOptionalStringList(
      filterRaw.idempotencyKeys,
      'filter.idempotencyKeys',
    );
    if (!idempotencyKeys.ok) return idempotencyKeys;

    filter = {
      since: since.value,
      ...(until.value !== undefined ? { until: until.value } : {}),
      ...(statuses.value !== undefined ? { statuses: statuses.value } : {}),
      ...(workflowIds.value !== undefined ? { workflowIds: workflowIds.value } : {}),
      ...(additionalMetadata.value !== undefined
        ? { additionalMetadata: additionalMetadata.value }
        : {}),
      ...(additionalMetadataOperator.value !== undefined
        ? { additionalMetadataOperator: additionalMetadataOperator.value }
        : {}),
      ...(runningFilter.value !== undefined ? { runningFilter: runningFilter.value } : {}),
      ...(idempotencyKeys.value !== undefined ? { idempotencyKeys: idempotencyKeys.value } : {}),
    };
  }

  if (externalIds.value === undefined && filter === undefined) {
    return err(
      validationError(
        'externalIds',
        'Provide at least one task/workflow run external ID or a task filter with since',
      ),
    );
  }

  return ok({
    ...(externalIds.value !== undefined ? { externalIds: externalIds.value } : {}),
    ...(filter !== undefined ? { filter } : {}),
  });
}

function serializeBulkActionBody(input: TaskBulkActionInput): Record<string, unknown> {
  const body: Record<string, unknown> = {};
  if (input.externalIds) {
    body.externalIds = input.externalIds.map((id) => id.toString());
  }
  if (input.filter) {
    const serializedFilter: Record<string, unknown> = {
      since: input.filter.since,
    };
    if (input.filter.until !== undefined) serializedFilter.until = input.filter.until;
    if (input.filter.statuses !== undefined) serializedFilter.statuses = [...input.filter.statuses];
    if (input.filter.workflowIds !== undefined) {
      serializedFilter.workflowIds = input.filter.workflowIds.map((id) => id.toString());
    }
    if (input.filter.additionalMetadata !== undefined) {
      serializedFilter.additionalMetadata = [...input.filter.additionalMetadata];
    }
    if (input.filter.additionalMetadataOperator !== undefined) {
      serializedFilter.additionalMetadataOperator = input.filter.additionalMetadataOperator;
    }
    if (input.filter.runningFilter !== undefined) {
      serializedFilter.runningFilter = input.filter.runningFilter;
    }
    if (input.filter.idempotencyKeys !== undefined) {
      serializedFilter.idempotencyKeys = [...input.filter.idempotencyKeys];
    }
    body.filter = serializedFilter;
  }
  return body;
}

export function buildCancelTasksRequest(
  tenantId: TenantId,
  input: TaskBulkActionInput,
): HttpRequestSpec {
  return {
    method: 'POST',
    path: `/api/v1/stable/tenants/${tenantId.toPathSegment()}/tasks/cancel`,
    body: serializeBulkActionBody(input),
  };
}

export function buildReplayTasksRequest(
  tenantId: TenantId,
  input: TaskBulkActionInput,
): HttpRequestSpec {
  return {
    method: 'POST',
    path: `/api/v1/stable/tenants/${tenantId.toPathSegment()}/tasks/replay`,
    body: serializeBulkActionBody(input),
  };
}
