import {
  V1_ADDITIONAL_METADATA_OPERATORS,
  V1_RUNNING_FILTERS,
  V1_TASK_STATUSES,
  parseIsoDateTime,
  parseJsonObject,
  parseNonEmptyString,
  parseOptionalBoolean,
  parseOptionalEnum,
  parseOptionalEnumList,
  parseOptionalInt,
  parseOptionalIsoDateTime,
  parseOptionalJsonObject,
  parseOptionalMetadataPairs,
  parseOptionalStringList,
  parseOptionalUuidList,
  parseRequiredBoolean,
  type V1AdditionalMetadataOperator,
  type V1RunningFilter,
  type V1TaskStatus,
} from '../values/CommonInputs';
import { ok, type Result, type ValidationError } from '../values/Result';
import { TenantId, Uuid } from '../values/Uuid';
import type { HttpRequestSpec } from './HttpRequestSpec';

export interface ListWorkflowRunsInput {
  readonly since: string;
  readonly onlyTasks: boolean;
  readonly until?: string;
  readonly offset?: number;
  readonly limit?: number;
  readonly statuses?: ReadonlyArray<V1TaskStatus>;
  readonly workflowIds?: ReadonlyArray<Uuid>;
  readonly additionalMetadata?: ReadonlyArray<string>;
  readonly additionalMetadataOperator?: V1AdditionalMetadataOperator;
  readonly workerId?: Uuid;
  readonly parentTaskExternalId?: Uuid;
  readonly triggeringEventExternalId?: Uuid;
  readonly includePayloads?: boolean;
  readonly runningFilter?: V1RunningFilter;
  readonly idempotencyKeys?: ReadonlyArray<string>;
  readonly includeNumPages?: boolean;
}

export interface GetWorkflowRunInput {
  readonly workflowRunId: Uuid;
  readonly includeOrchestratorEvents?: boolean;
}

export interface TriggerWorkflowRunInput {
  readonly workflowName: string;
  readonly input: Record<string, unknown>;
  readonly additionalMetadata?: Record<string, unknown>;
  readonly priority?: number;
  readonly returnOnlyId?: boolean;
}

function parseOptionalUuid(raw: unknown, field: string): Result<Uuid | undefined, ValidationError> {
  if (raw === undefined || raw === null || raw === '') {
    return ok(undefined);
  }
  return Uuid.parse(raw, field);
}

export function parseListWorkflowRunsInput(
  raw: Record<string, unknown>,
): Result<ListWorkflowRunsInput, ValidationError> {
  const since = parseIsoDateTime(raw.since, 'since');
  if (!since.ok) return since;

  const onlyTasks = parseRequiredBoolean(raw.onlyTasks ?? false, 'onlyTasks');
  if (!onlyTasks.ok) return onlyTasks;

  const until = parseOptionalIsoDateTime(raw.until, 'until');
  if (!until.ok) return until;

  const offset = parseOptionalInt(raw.offset, 'offset', { min: 0 });
  if (!offset.ok) return offset;

  const limit = parseOptionalInt(raw.limit, 'limit', { min: 1 });
  if (!limit.ok) return limit;

  const statuses = parseOptionalEnumList(raw.statuses, V1_TASK_STATUSES, 'statuses');
  if (!statuses.ok) return statuses;

  const workflowIds = parseOptionalUuidList(raw.workflowIds, 'workflowIds');
  if (!workflowIds.ok) return workflowIds;

  const additionalMetadata = parseOptionalMetadataPairs(
    raw.additionalMetadata,
    'additionalMetadata',
  );
  if (!additionalMetadata.ok) return additionalMetadata;

  const additionalMetadataOperator = parseOptionalEnum(
    raw.additionalMetadataOperator,
    V1_ADDITIONAL_METADATA_OPERATORS,
    'additionalMetadataOperator',
  );
  if (!additionalMetadataOperator.ok) return additionalMetadataOperator;

  const workerId = parseOptionalUuid(raw.workerId, 'workerId');
  if (!workerId.ok) return workerId;

  const parentTaskExternalId = parseOptionalUuid(
    raw.parentTaskExternalId,
    'parentTaskExternalId',
  );
  if (!parentTaskExternalId.ok) return parentTaskExternalId;

  const triggeringEventExternalId = parseOptionalUuid(
    raw.triggeringEventExternalId,
    'triggeringEventExternalId',
  );
  if (!triggeringEventExternalId.ok) return triggeringEventExternalId;

  const includePayloads = parseOptionalBoolean(raw.includePayloads, 'includePayloads');
  if (!includePayloads.ok) return includePayloads;

  const runningFilter = parseOptionalEnum(
    raw.runningFilter,
    V1_RUNNING_FILTERS,
    'runningFilter',
  );
  if (!runningFilter.ok) return runningFilter;

  const idempotencyKeys = parseOptionalStringList(raw.idempotencyKeys, 'idempotencyKeys');
  if (!idempotencyKeys.ok) return idempotencyKeys;

  const includeNumPages = parseOptionalBoolean(raw.includeNumPages, 'includeNumPages');
  if (!includeNumPages.ok) return includeNumPages;

  return ok({
    since: since.value,
    onlyTasks: onlyTasks.value,
    ...(until.value !== undefined ? { until: until.value } : {}),
    ...(offset.value !== undefined ? { offset: offset.value } : {}),
    ...(limit.value !== undefined ? { limit: limit.value } : {}),
    ...(statuses.value !== undefined ? { statuses: statuses.value } : {}),
    ...(workflowIds.value !== undefined ? { workflowIds: workflowIds.value } : {}),
    ...(additionalMetadata.value !== undefined
      ? { additionalMetadata: additionalMetadata.value }
      : {}),
    ...(additionalMetadataOperator.value !== undefined
      ? { additionalMetadataOperator: additionalMetadataOperator.value }
      : {}),
    ...(workerId.value !== undefined ? { workerId: workerId.value } : {}),
    ...(parentTaskExternalId.value !== undefined
      ? { parentTaskExternalId: parentTaskExternalId.value }
      : {}),
    ...(triggeringEventExternalId.value !== undefined
      ? { triggeringEventExternalId: triggeringEventExternalId.value }
      : {}),
    ...(includePayloads.value !== undefined ? { includePayloads: includePayloads.value } : {}),
    ...(runningFilter.value !== undefined ? { runningFilter: runningFilter.value } : {}),
    ...(idempotencyKeys.value !== undefined ? { idempotencyKeys: idempotencyKeys.value } : {}),
    ...(includeNumPages.value !== undefined ? { includeNumPages: includeNumPages.value } : {}),
  });
}

export function buildListWorkflowRunsRequest(
  tenantId: TenantId,
  input: ListWorkflowRunsInput,
): HttpRequestSpec {
  const query: Array<readonly [string, string]> = [
    ['since', input.since],
    ['only_tasks', String(input.onlyTasks)],
  ];

  if (input.until !== undefined) query.push(['until', input.until]);
  if (input.offset !== undefined) query.push(['offset', String(input.offset)]);
  if (input.limit !== undefined) query.push(['limit', String(input.limit)]);
  if (input.statuses) {
    for (const status of input.statuses) {
      query.push(['statuses', status]);
    }
  }
  if (input.workflowIds) {
    for (const id of input.workflowIds) {
      query.push(['workflow_ids', id.toString()]);
    }
  }
  if (input.additionalMetadata) {
    for (const pair of input.additionalMetadata) {
      query.push(['additional_metadata', pair]);
    }
  }
  if (input.additionalMetadataOperator !== undefined) {
    query.push(['additional_metadata_operator', input.additionalMetadataOperator]);
  }
  if (input.workerId !== undefined) query.push(['worker_id', input.workerId.toString()]);
  if (input.parentTaskExternalId !== undefined) {
    query.push(['parent_task_external_id', input.parentTaskExternalId.toString()]);
  }
  if (input.triggeringEventExternalId !== undefined) {
    query.push(['triggering_event_external_id', input.triggeringEventExternalId.toString()]);
  }
  if (input.includePayloads !== undefined) {
    query.push(['include_payloads', String(input.includePayloads)]);
  }
  if (input.runningFilter !== undefined) query.push(['running_filter', input.runningFilter]);
  if (input.idempotencyKeys) {
    for (const key of input.idempotencyKeys) {
      query.push(['idempotency_keys', key]);
    }
  }
  if (input.includeNumPages !== undefined) {
    query.push(['include_num_pages', String(input.includeNumPages)]);
  }

  return {
    method: 'GET',
    path: `/api/v1/stable/tenants/${tenantId.toPathSegment()}/workflow-runs`,
    query,
  };
}

export function parseGetWorkflowRunInput(
  raw: Record<string, unknown>,
): Result<GetWorkflowRunInput, ValidationError> {
  const workflowRunId = Uuid.parse(raw.workflowRunId, 'workflowRunId');
  if (!workflowRunId.ok) return workflowRunId;

  const includeOrchestratorEvents = parseOptionalBoolean(
    raw.includeOrchestratorEvents,
    'includeOrchestratorEvents',
  );
  if (!includeOrchestratorEvents.ok) return includeOrchestratorEvents;

  return ok({
    workflowRunId: workflowRunId.value,
    ...(includeOrchestratorEvents.value !== undefined
      ? { includeOrchestratorEvents: includeOrchestratorEvents.value }
      : {}),
  });
}

export function buildGetWorkflowRunRequest(input: GetWorkflowRunInput): HttpRequestSpec {
  const query: Array<readonly [string, string]> = [];
  if (input.includeOrchestratorEvents !== undefined) {
    query.push(['includeOrchestratorEvents', String(input.includeOrchestratorEvents)]);
  }
  return {
    method: 'GET',
    path: `/api/v1/stable/workflow-runs/${input.workflowRunId.toPathSegment()}`,
    ...(query.length > 0 ? { query } : {}),
  };
}

export function parseTriggerWorkflowRunInput(
  raw: Record<string, unknown>,
): Result<TriggerWorkflowRunInput, ValidationError> {
  const workflowName = parseNonEmptyString(raw.workflowName, 'workflowName');
  if (!workflowName.ok) return workflowName;

  const input = parseJsonObject(raw.input ?? '{}', 'input');
  if (!input.ok) return input;

  const additionalMetadata = parseOptionalJsonObject(
    raw.additionalMetadata,
    'additionalMetadata',
  );
  if (!additionalMetadata.ok) return additionalMetadata;

  const priority = parseOptionalInt(raw.priority, 'priority', { min: 1, max: 3 });
  if (!priority.ok) return priority;

  const returnOnlyId = parseOptionalBoolean(raw.returnOnlyId, 'returnOnlyId');
  if (!returnOnlyId.ok) return returnOnlyId;

  return ok({
    workflowName: workflowName.value,
    input: input.value,
    ...(additionalMetadata.value !== undefined
      ? { additionalMetadata: additionalMetadata.value }
      : {}),
    ...(priority.value !== undefined ? { priority: priority.value } : {}),
    ...(returnOnlyId.value !== undefined ? { returnOnlyId: returnOnlyId.value } : {}),
  });
}

export function buildTriggerWorkflowRunRequest(
  tenantId: TenantId,
  input: TriggerWorkflowRunInput,
): HttpRequestSpec {
  const body: Record<string, unknown> = {
    workflowName: input.workflowName,
    input: input.input,
  };
  if (input.additionalMetadata !== undefined) {
    body.additionalMetadata = input.additionalMetadata;
  }
  if (input.priority !== undefined) {
    body.priority = input.priority;
  }
  if (input.returnOnlyId !== undefined) {
    body.return_only_id = input.returnOnlyId;
  }
  return {
    method: 'POST',
    path: `/api/v1/stable/tenants/${tenantId.toPathSegment()}/workflow-runs/trigger`,
    body,
  };
}

