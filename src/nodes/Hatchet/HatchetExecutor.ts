import { buildPushEventRequest, parsePushEventInput } from '../../contracts/EventContracts';
import type { HttpRequestSpec } from '../../contracts/HttpRequestSpec';
import {
  buildCancelTasksRequest,
  buildGetTaskRequest,
  buildListTaskEventsRequest,
  buildListTaskLogsRequest,
  buildReplayTasksRequest,
  parseGetTaskInput,
  parseListTaskEventsInput,
  parseListTaskLogsInput,
  parseTaskBulkActionInput,
} from '../../contracts/TaskContracts';
import {
  buildGetWorkflowRunRequest,
  buildListWorkflowRunsRequest,
  buildTriggerWorkflowRunRequest,
  parseGetWorkflowRunInput,
  parseListWorkflowRunsInput,
  parseTriggerWorkflowRunInput,
} from '../../contracts/WorkflowRunContracts';
import type { HatchetClient } from '../../transport/HatchetClient';
import {
  err,
  ok,
  validationError,
  type HatchetError,
  type Result,
  type ValidationError,
} from '../../values/Result';
import type { TenantId } from '../../values/Uuid';

export type HatchetResource = 'workflowRun' | 'task' | 'event';
export type WorkflowRunOperation = 'list' | 'get' | 'trigger';
export type TaskOperation = 'get' | 'events' | 'logs' | 'cancel' | 'replay';
export type EventOperation = 'push';

const VALID_RESOURCES: ReadonlyArray<HatchetResource> = ['workflowRun', 'task', 'event'];
const VALID_WORKFLOW_RUN_OPS: ReadonlyArray<WorkflowRunOperation> = ['list', 'get', 'trigger'];
const VALID_TASK_OPS: ReadonlyArray<TaskOperation> = ['get', 'events', 'logs', 'cancel', 'replay'];
const VALID_EVENT_OPS: ReadonlyArray<EventOperation> = ['push'];

function assertNever(value: never): never {
  throw new Error(`Unhandled Hatchet dispatch branch: ${String(value)}`);
}

function buildWorkflowRunSpec(
  tenantId: TenantId,
  operation: WorkflowRunOperation,
  params: Record<string, unknown>,
): Result<HttpRequestSpec, ValidationError> {
  switch (operation) {
    case 'list': {
      const parsed = parseListWorkflowRunsInput(params);
      return parsed.ok ? ok(buildListWorkflowRunsRequest(tenantId, parsed.value)) : parsed;
    }
    case 'get': {
      const parsed = parseGetWorkflowRunInput(params);
      return parsed.ok ? ok(buildGetWorkflowRunRequest(parsed.value)) : parsed;
    }
    case 'trigger': {
      const parsed = parseTriggerWorkflowRunInput(params);
      return parsed.ok ? ok(buildTriggerWorkflowRunRequest(tenantId, parsed.value)) : parsed;
    }
    default:
      return assertNever(operation);
  }
}

function buildTaskSpec(
  tenantId: TenantId,
  operation: TaskOperation,
  params: Record<string, unknown>,
): Result<HttpRequestSpec, ValidationError> {
  switch (operation) {
    case 'get': {
      const parsed = parseGetTaskInput(params);
      return parsed.ok ? ok(buildGetTaskRequest(parsed.value)) : parsed;
    }
    case 'events': {
      const parsed = parseListTaskEventsInput(params);
      return parsed.ok ? ok(buildListTaskEventsRequest(parsed.value)) : parsed;
    }
    case 'logs': {
      const parsed = parseListTaskLogsInput(params);
      return parsed.ok ? ok(buildListTaskLogsRequest(parsed.value)) : parsed;
    }
    case 'cancel': {
      const parsed = parseTaskBulkActionInput(params);
      return parsed.ok ? ok(buildCancelTasksRequest(tenantId, parsed.value)) : parsed;
    }
    case 'replay': {
      const parsed = parseTaskBulkActionInput(params);
      return parsed.ok ? ok(buildReplayTasksRequest(tenantId, parsed.value)) : parsed;
    }
    default:
      return assertNever(operation);
  }
}

function buildEventSpec(
  tenantId: TenantId,
  operation: EventOperation,
  params: Record<string, unknown>,
): Result<HttpRequestSpec, ValidationError> {
  switch (operation) {
    case 'push': {
      const parsed = parsePushEventInput(params);
      return parsed.ok ? ok(buildPushEventRequest(tenantId, parsed.value)) : parsed;
    }
    default:
      return assertNever(operation);
  }
}

export function buildHatchetRequest(
  tenantId: TenantId,
  rawResource: unknown,
  rawOperation: unknown,
  params: Record<string, unknown>,
): Result<HttpRequestSpec, ValidationError> {
  if (typeof rawResource !== 'string' || !VALID_RESOURCES.includes(rawResource as HatchetResource)) {
    return err(
      validationError('resource', `resource must be one of: ${VALID_RESOURCES.join(', ')}`),
    );
  }
  const resource = rawResource as HatchetResource;

  switch (resource) {
    case 'workflowRun': {
      if (
        typeof rawOperation !== 'string' ||
        !VALID_WORKFLOW_RUN_OPS.includes(rawOperation as WorkflowRunOperation)
      ) {
        return err(
          validationError(
            'operation',
            `workflowRun operation must be one of: ${VALID_WORKFLOW_RUN_OPS.join(', ')}`,
          ),
        );
      }
      return buildWorkflowRunSpec(tenantId, rawOperation as WorkflowRunOperation, params);
    }
    case 'task': {
      if (
        typeof rawOperation !== 'string' ||
        !VALID_TASK_OPS.includes(rawOperation as TaskOperation)
      ) {
        return err(
          validationError(
            'operation',
            `task operation must be one of: ${VALID_TASK_OPS.join(', ')}`,
          ),
        );
      }
      return buildTaskSpec(tenantId, rawOperation as TaskOperation, params);
    }
    case 'event': {
      if (
        typeof rawOperation !== 'string' ||
        !VALID_EVENT_OPS.includes(rawOperation as EventOperation)
      ) {
        return err(
          validationError(
            'operation',
            `event operation must be one of: ${VALID_EVENT_OPS.join(', ')}`,
          ),
        );
      }
      return buildEventSpec(tenantId, rawOperation as EventOperation, params);
    }
    default:
      return assertNever(resource);
  }
}

export async function executeHatchetOperation(
  client: HatchetClient,
  rawResource: unknown,
  rawOperation: unknown,
  params: Record<string, unknown>,
): Promise<Result<unknown, HatchetError>> {
  const spec = buildHatchetRequest(client.tenantId, rawResource, rawOperation, params);
  if (!spec.ok) {
    return spec;
  }
  return client.send(spec.value);
}

export function formatSafeErrorPayload(error: HatchetError): Record<string, unknown> {
  switch (error.kind) {
    case 'validation':
      return {
        error: error.message,
        kind: error.kind,
        field: error.field,
      };
    case 'http':
      return {
        error: error.message,
        kind: error.kind,
        statusCode: error.statusCode,
        ...(error.retryAfterSeconds !== undefined
          ? { retryAfterSeconds: error.retryAfterSeconds }
          : {}),
        ...(error.apiErrors !== undefined ? { apiErrors: error.apiErrors } : {}),
      };
    case 'network':
      return {
        error: error.message,
        kind: error.kind,
      };
    case 'parse':
      return {
        error: error.message,
        kind: error.kind,
        statusCode: error.statusCode,
      };
    default:
      return assertNever(error);
  }
}
