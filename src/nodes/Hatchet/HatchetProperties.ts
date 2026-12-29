import type { INodeProperties } from 'n8n-workflow';

const TASK_STATUS_OPTIONS = [
  { name: 'Queued', value: 'QUEUED' },
  { name: 'Running', value: 'RUNNING' },
  { name: 'Completed', value: 'COMPLETED' },
  { name: 'Cancelled', value: 'CANCELLED' },
  { name: 'Failed', value: 'FAILED' },
];

const RUNNING_FILTER_OPTIONS = [
  { name: 'All', value: 'ALL' },
  { name: 'On Worker', value: 'ON_WORKER' },
  { name: 'Evicted', value: 'EVICTED' },
];

const METADATA_OPERATOR_OPTIONS = [
  { name: 'OR', value: 'OR' },
  { name: 'AND', value: 'AND' },
];

const LOG_LEVEL_OPTIONS = [
  { name: 'Debug', value: 'DEBUG' },
  { name: 'Info', value: 'INFO' },
  { name: 'Warn', value: 'WARN' },
  { name: 'Error', value: 'ERROR' },
];

export const HATCHET_NODE_PROPERTIES: INodeProperties[] = [
  {
    displayName: 'Resource',
    name: 'resource',
    type: 'options',
    noDataExpression: true,
    options: [
      { name: 'Workflow Run', value: 'workflowRun' },
      { name: 'Task', value: 'task' },
      { name: 'Event', value: 'event' },
    ],
    default: 'workflowRun',
  },

  // --- Workflow Run Operations ---
  {
    displayName: 'Operation',
    name: 'operation',
    type: 'options',
    noDataExpression: true,
    displayOptions: { show: { resource: ['workflowRun'] } },
    options: [
      {
        name: 'List',
        value: 'list',
        action: 'List workflow runs',
        description: 'List workflow runs for the tenant',
      },
      {
        name: 'Get',
        value: 'get',
        action: 'Get a workflow run',
        description: 'Get details for a workflow run by ID',
      },
      {
        name: 'Trigger',
        value: 'trigger',
        action: 'Trigger a workflow run',
        description: 'Trigger a new workflow run by workflow name',
      },
    ],
    default: 'list',
  },

  // --- Task Operations ---
  {
    displayName: 'Operation',
    name: 'operation',
    type: 'options',
    noDataExpression: true,
    displayOptions: { show: { resource: ['task'] } },
    options: [
      {
        name: 'Get',
        value: 'get',
        action: 'Get a task',
        description: 'Get a task summary by external ID',
      },
      {
        name: 'List Events',
        value: 'events',
        action: 'List task events',
        description: 'List lifecycle events for a task',
      },
      {
        name: 'List Logs',
        value: 'logs',
        action: 'List task logs',
        description: 'List log lines emitted by a task',
      },
      {
        name: 'Cancel',
        value: 'cancel',
        action: 'Cancel tasks',
        description: 'Cancel tasks by external IDs or filter',
      },
      {
        name: 'Replay',
        value: 'replay',
        action: 'Replay tasks',
        description: 'Replay tasks by external IDs or filter',
      },
    ],
    default: 'get',
  },

  // --- Event Operations ---
  {
    displayName: 'Operation',
    name: 'operation',
    type: 'options',
    noDataExpression: true,
    displayOptions: { show: { resource: ['event'] } },
    options: [
      {
        name: 'Push',
        value: 'push',
        action: 'Push an event',
        description: 'Push an event to trigger matching Hatchet workflows',
      },
    ],
    default: 'push',
  },

  // --- Workflow Run: List ---
  {
    displayName: 'Since',
    name: 'since',
    type: 'string',
    required: true,
    default: '',
    placeholder: '2026-01-01T00:00:00Z',
    description: 'Earliest ISO-8601/RFC3339 timestamp to include',
    displayOptions: { show: { resource: ['workflowRun'], operation: ['list'] } },
  },
  {
    displayName: 'Only Tasks',
    name: 'onlyTasks',
    type: 'boolean',
    default: false,
    description: 'Whether to return only tasks instead of DAG workflow runs',
    displayOptions: { show: { resource: ['workflowRun'], operation: ['list'] } },
  },
  {
    displayName: 'Additional Fields',
    name: 'additionalFields',
    type: 'collection',
    placeholder: 'Add Field',
    default: {},
    displayOptions: { show: { resource: ['workflowRun'], operation: ['list'] } },
    options: [
      {
        displayName: 'Additional Metadata',
        name: 'additionalMetadata',
        type: 'string',
        default: '',
        placeholder: 'env:prod,team:payments',
        description: 'Comma-separated key:value metadata filters',
      },
      {
        displayName: 'Additional Metadata Operator',
        name: 'additionalMetadataOperator',
        type: 'options',
        options: METADATA_OPERATOR_OPTIONS,
        default: 'OR',
      },
      {
        displayName: 'Idempotency Keys',
        name: 'idempotencyKeys',
        type: 'string',
        default: '',
        description: 'Comma-separated idempotency keys to match',
      },
      {
        displayName: 'Include Num Pages',
        name: 'includeNumPages',
        type: 'boolean',
        default: true,
      },
      {
        displayName: 'Include Payloads',
        name: 'includePayloads',
        type: 'boolean',
        default: true,
      },
      {
        displayName: 'Limit',
        name: 'limit',
        type: 'number',
        typeOptions: { minValue: 1 },
        default: 50,
      },
      {
        displayName: 'Offset',
        name: 'offset',
        type: 'number',
        typeOptions: { minValue: 0 },
        default: 0,
      },
      {
        displayName: 'Parent Task External ID',
        name: 'parentTaskExternalId',
        type: 'string',
        default: '',
      },
      {
        displayName: 'Running Filter',
        name: 'runningFilter',
        type: 'options',
        options: RUNNING_FILTER_OPTIONS,
        default: 'ALL',
      },
      {
        displayName: 'Statuses',
        name: 'statuses',
        type: 'multiOptions',
        options: TASK_STATUS_OPTIONS,
        default: [],
      },
      {
        displayName: 'Triggering Event External ID',
        name: 'triggeringEventExternalId',
        type: 'string',
        default: '',
      },
      {
        displayName: 'Until',
        name: 'until',
        type: 'string',
        default: '',
        placeholder: '2026-01-02T00:00:00Z',
      },
      {
        displayName: 'Worker ID',
        name: 'workerId',
        type: 'string',
        default: '',
      },
      {
        displayName: 'Workflow IDs',
        name: 'workflowIds',
        type: 'string',
        default: '',
        description: 'Comma-separated workflow UUIDs',
      },
    ],
  },

  // --- Workflow Run: Get ---
  {
    displayName: 'Workflow Run ID',
    name: 'workflowRunId',
    type: 'string',
    required: true,
    default: '',
    placeholder: 'bb214807-246e-43a5-a25d-41761d1cff9e',
    displayOptions: { show: { resource: ['workflowRun'], operation: ['get'] } },
  },
  {
    displayName: 'Additional Fields',
    name: 'additionalFields',
    type: 'collection',
    placeholder: 'Add Field',
    default: {},
    displayOptions: { show: { resource: ['workflowRun'], operation: ['get'] } },
    options: [
      {
        displayName: 'Include Orchestrator Events',
        name: 'includeOrchestratorEvents',
        type: 'boolean',
        default: false,
      },
    ],
  },

  // --- Workflow Run: Trigger ---
  {
    displayName: 'Workflow Name',
    name: 'workflowName',
    type: 'string',
    required: true,
    default: '',
    placeholder: 'order-fulfillment',
    displayOptions: { show: { resource: ['workflowRun'], operation: ['trigger'] } },
  },
  {
    displayName: 'Input (JSON)',
    name: 'input',
    type: 'json',
    required: true,
    default: '{}',
    description: 'JSON object passed as workflow run input',
    displayOptions: { show: { resource: ['workflowRun'], operation: ['trigger'] } },
  },
  {
    displayName: 'Additional Fields',
    name: 'additionalFields',
    type: 'collection',
    placeholder: 'Add Field',
    default: {},
    displayOptions: { show: { resource: ['workflowRun'], operation: ['trigger'] } },
    options: [
      {
        displayName: 'Additional Metadata (JSON)',
        name: 'additionalMetadata',
        type: 'json',
        default: '{}',
      },
      {
        displayName: 'Priority',
        name: 'priority',
        type: 'number',
        typeOptions: { minValue: 1, maxValue: 3 },
        default: 1,
      },
      {
        displayName: 'Return Only ID',
        name: 'returnOnlyId',
        type: 'boolean',
        default: false,
      },
    ],
  },

  // --- Task: Get / Events / Logs ---
  {
    displayName: 'Task ID',
    name: 'taskId',
    type: 'string',
    required: true,
    default: '',
    placeholder: 'bb214807-246e-43a5-a25d-41761d1cff9e',
    displayOptions: { show: { resource: ['task'], operation: ['get', 'events', 'logs'] } },
  },
  {
    displayName: 'Additional Fields',
    name: 'additionalFields',
    type: 'collection',
    placeholder: 'Add Field',
    default: {},
    displayOptions: { show: { resource: ['task'], operation: ['get'] } },
    options: [
      {
        displayName: 'Attempt',
        name: 'attempt',
        type: 'number',
        typeOptions: { minValue: 1 },
        default: 1,
      },
    ],
  },
  {
    displayName: 'Additional Fields',
    name: 'additionalFields',
    type: 'collection',
    placeholder: 'Add Field',
    default: {},
    displayOptions: { show: { resource: ['task'], operation: ['events'] } },
    options: [
      {
        displayName: 'Limit',
        name: 'limit',
        type: 'number',
        typeOptions: { minValue: 1 },
        default: 50,
      },
      {
        displayName: 'Offset',
        name: 'offset',
        type: 'number',
        typeOptions: { minValue: 0 },
        default: 0,
      },
    ],
  },
  {
    displayName: 'Additional Fields',
    name: 'additionalFields',
    type: 'collection',
    placeholder: 'Add Field',
    default: {},
    displayOptions: { show: { resource: ['task'], operation: ['logs'] } },
    options: [
      {
        displayName: 'Attempt',
        name: 'attempt',
        type: 'number',
        typeOptions: { minValue: 1 },
        default: 1,
      },
      {
        displayName: 'Levels',
        name: 'levels',
        type: 'multiOptions',
        options: LOG_LEVEL_OPTIONS,
        default: [],
      },
      {
        displayName: 'Limit',
        name: 'limit',
        type: 'number',
        typeOptions: { minValue: 1 },
        default: 100,
      },
      {
        displayName: 'Order By Direction',
        name: 'orderByDirection',
        type: 'options',
        options: [
          { name: 'Ascending', value: 'ASC' },
          { name: 'Descending', value: 'DESC' },
        ],
        default: 'DESC',
      },
      {
        displayName: 'Search',
        name: 'search',
        type: 'string',
        default: '',
      },
      {
        displayName: 'Since',
        name: 'since',
        type: 'string',
        default: '',
        placeholder: '2026-01-01T00:00:00Z',
      },
      {
        displayName: 'Until',
        name: 'until',
        type: 'string',
        default: '',
        placeholder: '2026-01-02T00:00:00Z',
      },
    ],
  },

  // --- Task: Cancel / Replay ---
  {
    displayName: 'External IDs',
    name: 'externalIds',
    type: 'string',
    default: '',
    placeholder: 'bb214807-246e-43a5-a25d-41761d1cff9e',
    description: 'Comma-separated task or workflow run external UUIDs',
    displayOptions: { show: { resource: ['task'], operation: ['cancel', 'replay'] } },
  },
  {
    displayName: 'Filter',
    name: 'filter',
    type: 'collection',
    placeholder: 'Add Filter Field',
    default: {},
    description: 'Optional bulk filter (requires Since when any filter field is set)',
    displayOptions: { show: { resource: ['task'], operation: ['cancel', 'replay'] } },
    options: [
      {
        displayName: 'Additional Metadata',
        name: 'additionalMetadata',
        type: 'string',
        default: '',
        placeholder: 'env:prod,team:payments',
      },
      {
        displayName: 'Additional Metadata Operator',
        name: 'additionalMetadataOperator',
        type: 'options',
        options: METADATA_OPERATOR_OPTIONS,
        default: 'OR',
      },
      {
        displayName: 'Idempotency Keys',
        name: 'idempotencyKeys',
        type: 'string',
        default: '',
      },
      {
        displayName: 'Running Filter',
        name: 'runningFilter',
        type: 'options',
        options: RUNNING_FILTER_OPTIONS,
        default: 'ALL',
      },
      {
        displayName: 'Since',
        name: 'since',
        type: 'string',
        default: '',
        placeholder: '2026-01-01T00:00:00Z',
      },
      {
        displayName: 'Statuses',
        name: 'statuses',
        type: 'multiOptions',
        options: TASK_STATUS_OPTIONS,
        default: [],
      },
      {
        displayName: 'Until',
        name: 'until',
        type: 'string',
        default: '',
        placeholder: '2026-01-02T00:00:00Z',
      },
      {
        displayName: 'Workflow IDs',
        name: 'workflowIds',
        type: 'string',
        default: '',
      },
    ],
  },

  // --- Event: Push ---
  {
    displayName: 'Event Key',
    name: 'eventKey',
    type: 'string',
    required: true,
    default: '',
    placeholder: 'order:created',
    description: 'Event key used by Hatchet workflows to match triggers',
    displayOptions: { show: { resource: ['event'], operation: ['push'] } },
  },
  {
    displayName: 'Data (JSON)',
    name: 'eventData',
    type: 'json',
    required: true,
    default: '{}',
    description: 'JSON object payload sent with the event',
    displayOptions: { show: { resource: ['event'], operation: ['push'] } },
  },
  {
    displayName: 'Additional Fields',
    name: 'additionalFields',
    type: 'collection',
    placeholder: 'Add Field',
    default: {},
    displayOptions: { show: { resource: ['event'], operation: ['push'] } },
    options: [
      {
        displayName: 'Additional Metadata (JSON)',
        name: 'additionalMetadata',
        type: 'json',
        default: '{}',
      },
      {
        displayName: 'Priority',
        name: 'priority',
        type: 'number',
        typeOptions: { minValue: 1, maxValue: 3 },
        default: 1,
      },
      {
        displayName: 'Scope',
        name: 'scope',
        type: 'string',
        default: '',
        description: 'Optional event scope used for Hatchet event filtering',
      },
    ],
  },
];
