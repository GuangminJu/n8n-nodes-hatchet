import assert from 'node:assert/strict';
import { after, before, beforeEach, describe, it } from 'node:test';
import type { IExecuteFunctions, INode, INodeExecutionData } from 'n8n-workflow';
import { HatchetApi } from '../src/credentials/HatchetApi.credentials';
import { Hatchet } from '../src/nodes/Hatchet/Hatchet.node';
import { HatchetClient } from '../src/transport/HatchetClient';
import { DEFAULT_BASE_URL } from '../src/values/BaseUrl';
import { parseHatchetConfig } from '../src/values/HatchetConfig';
import { startMockHatchetServer, type MockHatchetServer } from './mock-server';

const SECRET_TOKEN = 'hatchet_super_secret_jwt_9988776655';
const TENANT_ID = 'bb214807-246e-43a5-a25d-41761d1cff9e';
const WORKFLOW_RUN_ID = '11111111-1111-4111-8111-111111111111';
const TASK_ID = '22222222-2222-4222-8222-222222222222';
const WORKFLOW_ID = '33333333-3333-4333-8333-333333333333';

function createMockExecuteContext(options: {
  readonly credentials: Record<string, unknown>;
  readonly itemParams: ReadonlyArray<Record<string, unknown>>;
  readonly continueOnFail?: boolean;
}): IExecuteFunctions {
  const fakeNode: INode = {
    id: 'hatchet-node-test',
    name: 'Hatchet',
    type: 'n8n-nodes-hatchet.hatchet',
    typeVersion: 1,
    position: [0, 0],
    parameters: {},
  };

  const items: INodeExecutionData[] = options.itemParams.map((_, index) => ({
    json: { index },
  }));

  return {
    getNode: () => fakeNode,
    getInputData: () => items,
    getCredentials: async (name: string) => {
      assert.equal(name, 'hatchetApi');
      return options.credentials;
    },
    getNodeParameter: (name: string, itemIndex: number, fallback?: unknown) => {
      const record = options.itemParams[itemIndex];
      if (!record || !(name in record)) {
        return fallback;
      }
      return record[name];
    },
    continueOnFail: () => options.continueOnFail ?? false,
  } as unknown as IExecuteFunctions;
}

describe('Hatchet n8n node and credentials against mock Hatchet v1 server', () => {
  let server: MockHatchetServer;
  const node = new Hatchet();

  before(async () => {
    server = await startMockHatchetServer(SECRET_TOKEN, TENANT_ID);
  });

  after(async () => {
    await server.close();
  });

  beforeEach(() => {
    server.reset();
  });

  it('defines HatchetApi credentials with verified cloud default and tenant test route', async () => {
    const creds = new HatchetApi();
    assert.equal(creds.name, 'hatchetApi');
    assert.equal(creds.authenticate.properties.headers?.Authorization, '=Bearer {{$credentials.apiToken}}');
    assert.equal(
      creds.test.request.url,
      '=/api/v1/stable/tenants/{{$credentials.tenantId}}/events/keys',
    );
    const baseUrlProp = creds.properties.find((prop) => prop.name === 'baseUrl');
    assert.equal(baseUrlProp?.default, DEFAULT_BASE_URL);

    const parsed = parseHatchetConfig({
      apiToken: SECRET_TOKEN,
      tenantId: TENANT_ID,
      baseUrl: server.baseUrl,
    });
    assert.equal(parsed.ok, true);
    if (!parsed.ok) return;

    const client = new HatchetClient(parsed.value);
    const res = await client.testConnection();
    assert.equal(res.ok, true);
    assert.equal(server.requests.length, 1);
    assert.equal(server.requests[0]?.pathname, `/api/v1/stable/tenants/${TENANT_ID}/events/keys`);
    assert.equal(server.requests[0]?.authorization, `Bearer ${SECRET_TOKEN}`);
  });

  it('executes Workflow Runs list, get, and trigger with exact OpenAPI paths and parameters', async () => {
    const ctx = createMockExecuteContext({
      credentials: { apiToken: SECRET_TOKEN, tenantId: TENANT_ID, baseUrl: server.baseUrl },
      itemParams: [
        {
          resource: 'workflowRun',
          operation: 'list',
          since: '2026-01-01T00:00:00Z',
          onlyTasks: false,
          additionalFields: {
            until: '2026-01-02T00:00:00Z',
            statuses: ['FAILED', 'RUNNING'],
            workflowIds: WORKFLOW_ID,
            additionalMetadata: 'env:prod,team:core',
            additionalMetadataOperator: 'AND',
            runningFilter: 'ON_WORKER',
            includePayloads: true,
            includeNumPages: false,
            limit: 25,
            offset: 5,
          },
        },
        {
          resource: 'workflowRun',
          operation: 'get',
          workflowRunId: WORKFLOW_RUN_ID,
          additionalFields: { includeOrchestratorEvents: true },
        },
        {
          resource: 'workflowRun',
          operation: 'trigger',
          workflowName: 'order-fulfillment',
          input: '{"orderId":"ord_1001"}',
          additionalFields: {
            additionalMetadata: '{"source":"n8n"}',
            priority: 2,
            returnOnlyId: true,
          },
        },
      ],
    });

    const [output] = await node.execute.call(ctx);
    assert.equal(output?.length, 3);
    assert.equal(server.requests.length, 3);

    const listReq = server.requests[0]!;
    assert.equal(listReq.method, 'GET');
    assert.equal(listReq.pathname, `/api/v1/stable/tenants/${TENANT_ID}/workflow-runs`);
    assert.equal(listReq.authorization, `Bearer ${SECRET_TOKEN}`);
    assert.deepEqual(listReq.queryEntries, [
      ['since', '2026-01-01T00:00:00Z'],
      ['only_tasks', 'false'],
      ['until', '2026-01-02T00:00:00Z'],
      ['offset', '5'],
      ['limit', '25'],
      ['statuses', 'FAILED'],
      ['statuses', 'RUNNING'],
      ['workflow_ids', WORKFLOW_ID],
      ['additional_metadata', 'env:prod'],
      ['additional_metadata', 'team:core'],
      ['additional_metadata_operator', 'AND'],
      ['include_payloads', 'true'],
      ['running_filter', 'ON_WORKER'],
      ['include_num_pages', 'false'],
    ]);

    const getReq = server.requests[1]!;
    assert.equal(getReq.method, 'GET');
    assert.equal(getReq.pathname, `/api/v1/stable/workflow-runs/${WORKFLOW_RUN_ID}`);
    assert.deepEqual(getReq.queryEntries, [['includeOrchestratorEvents', 'true']]);

    const triggerReq = server.requests[2]!;
    assert.equal(triggerReq.method, 'POST');
    assert.equal(triggerReq.pathname, `/api/v1/stable/tenants/${TENANT_ID}/workflow-runs/trigger`);
    assert.deepEqual(triggerReq.body, {
      workflowName: 'order-fulfillment',
      input: { orderId: 'ord_1001' },
      additionalMetadata: { source: 'n8n' },
      priority: 2,
      return_only_id: true,
    });
  });

  it('executes Tasks get, events, logs, cancel, and replay (by IDs and by filter)', async () => {
    const ctx = createMockExecuteContext({
      credentials: { apiToken: SECRET_TOKEN, tenantId: TENANT_ID, baseUrl: server.baseUrl },
      itemParams: [
        {
          resource: 'task',
          operation: 'get',
          taskId: TASK_ID,
          additionalFields: { attempt: 2 },
        },
        {
          resource: 'task',
          operation: 'events',
          taskId: TASK_ID,
          additionalFields: { offset: 0, limit: 20 },
        },
        {
          resource: 'task',
          operation: 'logs',
          taskId: TASK_ID,
          additionalFields: {
            limit: 50,
            since: '2026-01-01T00:00:00Z',
            until: '2026-01-01T12:00:00Z',
            search: 'stripe',
            levels: ['ERROR', 'WARN'],
            orderByDirection: 'DESC',
            attempt: 1,
          },
        },
        {
          resource: 'task',
          operation: 'cancel',
          externalIds: TASK_ID,
          filter: {},
        },
        {
          resource: 'task',
          operation: 'replay',
          externalIds: '',
          filter: {
            since: '2026-01-01T00:00:00Z',
            statuses: ['FAILED'],
            workflowIds: WORKFLOW_ID,
            additionalMetadata: 'env:prod',
            additionalMetadataOperator: 'OR',
            runningFilter: 'ALL',
          },
        },
      ],
    });

    const [output] = await node.execute.call(ctx);
    assert.equal(output?.length, 5);
    assert.equal(server.requests.length, 5);

    assert.equal(server.requests[0]?.pathname, `/api/v1/stable/tasks/${TASK_ID}`);
    assert.deepEqual(server.requests[0]?.queryEntries, [['attempt', '2']]);

    assert.equal(server.requests[1]?.pathname, `/api/v1/stable/tasks/${TASK_ID}/task-events`);
    assert.deepEqual(server.requests[1]?.queryEntries, [
      ['offset', '0'],
      ['limit', '20'],
    ]);

    assert.equal(server.requests[2]?.pathname, `/api/v1/stable/tasks/${TASK_ID}/logs`);
    assert.deepEqual(server.requests[2]?.queryEntries, [
      ['limit', '50'],
      ['since', '2026-01-01T00:00:00Z'],
      ['until', '2026-01-01T12:00:00Z'],
      ['search', 'stripe'],
      ['levels', 'ERROR'],
      ['levels', 'WARN'],
      ['order_by_direction', 'DESC'],
      ['attempt', '1'],
    ]);

    assert.equal(server.requests[3]?.pathname, `/api/v1/stable/tenants/${TENANT_ID}/tasks/cancel`);
    assert.deepEqual(server.requests[3]?.body, { externalIds: [TASK_ID] });

    assert.equal(server.requests[4]?.pathname, `/api/v1/stable/tenants/${TENANT_ID}/tasks/replay`);
    assert.deepEqual(server.requests[4]?.body, {
      filter: {
        since: '2026-01-01T00:00:00Z',
        statuses: ['FAILED'],
        workflowIds: [WORKFLOW_ID],
        additionalMetadata: ['env:prod'],
        additionalMetadataOperator: 'OR',
        runningFilter: 'ALL',
      },
    });
  });

  it('executes Event push against POST /api/v1/tenants/{tenant}/events', async () => {
    const ctx = createMockExecuteContext({
      credentials: { apiToken: SECRET_TOKEN, tenantId: TENANT_ID, baseUrl: server.baseUrl },
      itemParams: [
        {
          resource: 'event',
          operation: 'push',
          eventKey: 'order:created',
          eventData: '{"orderId":"ord_1001","total":4900}',
          additionalFields: {
            additionalMetadata: '{"source":"n8n"}',
            priority: 3,
            scope: 'orders',
          },
        },
      ],
    });

    const [output] = await node.execute.call(ctx);
    assert.equal(output?.length, 1);
    assert.equal(output?.[0]?.json.key, 'order:created');
    assert.deepEqual(output?.[0]?.pairedItem, { item: 0 });

    const req = server.requests[0]!;
    assert.equal(req.method, 'POST');
    assert.equal(req.pathname, `/api/v1/tenants/${TENANT_ID}/events`);
    assert.equal(req.authorization, `Bearer ${SECRET_TOKEN}`);
    assert.deepEqual(req.body, {
      key: 'order:created',
      data: { orderId: 'ord_1001', total: 4900 },
      additionalMetadata: { source: 'n8n' },
      priority: 3,
      scope: 'orders',
    });
  });

  it('parses Hatchet APIErrors and 429 Retry-After without leaking secrets (throw and continueOnFail)', async () => {
    server.setMode({
      kind: 'httpError',
      status: 429,
      retryAfter: '12',
      body: {
        errors: [
          {
            code: 1429,
            field: 'tenant',
            description: `Rate limit exceeded for token ${SECRET_TOKEN}`,
            docs_link: 'https://docs.hatchet.run/limits',
          },
        ],
      },
    });

    const throwCtx = createMockExecuteContext({
      credentials: { apiToken: SECRET_TOKEN, tenantId: TENANT_ID, baseUrl: server.baseUrl },
      itemParams: [{ resource: 'task', operation: 'get', taskId: TASK_ID, additionalFields: {} }],
      continueOnFail: false,
    });

    await assert.rejects(
      () => node.execute.call(throwCtx),
      (caught: unknown) => {
        const message = caught instanceof Error ? caught.message : String(caught);
        assert.equal(message.includes('HTTP 429'), true);
        assert.equal(message.includes('retry after 12s'), true);
        assert.equal(message.includes('[REDACTED]'), true);
        assert.equal(message.includes(SECRET_TOKEN), false);
        return true;
      },
    );

    const continueCtx = createMockExecuteContext({
      credentials: { apiToken: SECRET_TOKEN, tenantId: TENANT_ID, baseUrl: server.baseUrl },
      itemParams: [{ resource: 'task', operation: 'get', taskId: TASK_ID, additionalFields: {} }],
      continueOnFail: true,
    });

    const [output] = await node.execute.call(continueCtx);
    assert.equal(output?.length, 1);
    const serialized = JSON.stringify(output?.[0]?.json);
    assert.equal(serialized.includes(SECRET_TOKEN), false);
    assert.equal(serialized.includes('[REDACTED]'), true);
    assert.equal(output?.[0]?.json.statusCode, 429);
    assert.equal(output?.[0]?.json.retryAfterSeconds, 12);
  });

  it('handles 403 unauthorized, invalid JSON 200, and timeout safely without leaking secrets', async () => {
    const wrongCredsCtx = createMockExecuteContext({
      credentials: {
        apiToken: 'wrong_secret_token_do_not_leak',
        tenantId: TENANT_ID,
        baseUrl: server.baseUrl,
      },
      itemParams: [{ resource: 'task', operation: 'get', taskId: TASK_ID, additionalFields: {} }],
      continueOnFail: true,
    });

    const [unauthOut] = await node.execute.call(wrongCredsCtx);
    assert.equal(unauthOut?.[0]?.json.statusCode, 403);
    assert.equal(JSON.stringify(unauthOut).includes('wrong_secret_token_do_not_leak'), false);

    server.setMode({ kind: 'rawText', status: 200, body: '<html>not json</html>' });
    const badJsonCtx = createMockExecuteContext({
      credentials: { apiToken: SECRET_TOKEN, tenantId: TENANT_ID, baseUrl: server.baseUrl },
      itemParams: [{ resource: 'task', operation: 'get', taskId: TASK_ID, additionalFields: {} }],
      continueOnFail: true,
    });
    const [badJsonOut] = await node.execute.call(badJsonCtx);
    assert.equal(badJsonOut?.[0]?.json.kind, 'parse');
    assert.equal(badJsonOut?.[0]?.json.statusCode, 200);

    server.setMode({ kind: 'delay', delayMs: 250 });
    const parsedConfig = parseHatchetConfig({
      apiToken: SECRET_TOKEN,
      tenantId: TENANT_ID,
      baseUrl: server.baseUrl,
    });
    assert.equal(parsedConfig.ok, true);
    if (!parsedConfig.ok) return;

    const fastTimeoutClient = new HatchetClient(parsedConfig.value, { timeoutMs: 40 });
    const timeoutRes = await fastTimeoutClient.testConnection();
    assert.equal(timeoutRes.ok, false);
    if (!timeoutRes.ok) {
      assert.equal(timeoutRes.error.kind, 'network');
      assert.equal(timeoutRes.error.message.includes('timed out'), true);
      assert.equal(timeoutRes.error.message.includes(SECRET_TOKEN), false);
    }
  });

  it('parses 400 and 404 Hatchet APIErrors and rejects malformed credentials without leaking secrets', async () => {
    server.setMode({
      kind: 'httpError',
      status: 400,
      body: {
        errors: [
          { code: 1400, field: 'workflowName', description: 'workflowName does not exist' },
        ],
      },
    });
    const badReqCtx = createMockExecuteContext({
      credentials: { apiToken: SECRET_TOKEN, tenantId: TENANT_ID, baseUrl: server.baseUrl },
      itemParams: [
        {
          resource: 'workflowRun',
          operation: 'trigger',
          workflowName: 'missing-wf',
          input: '{}',
          additionalFields: {},
        },
      ],
      continueOnFail: true,
    });
    const [badReqOut] = await node.execute.call(badReqCtx);
    assert.equal(badReqOut?.[0]?.json.statusCode, 400);
    assert.equal(String(badReqOut?.[0]?.json.error).includes('[workflowName]'), true);

    server.setMode({
      kind: 'httpError',
      status: 404,
      body: {
        errors: [{ code: 1404, description: 'task not found' }],
      },
    });
    const notFoundCtx = createMockExecuteContext({
      credentials: { apiToken: SECRET_TOKEN, tenantId: TENANT_ID, baseUrl: server.baseUrl },
      itemParams: [{ resource: 'task', operation: 'get', taskId: TASK_ID, additionalFields: {} }],
      continueOnFail: true,
    });
    const [notFoundOut] = await node.execute.call(notFoundCtx);
    assert.equal(notFoundOut?.[0]?.json.statusCode, 404);
    assert.equal(String(notFoundOut?.[0]?.json.error).includes('task not found'), true);

    const leakedAttempt = 'secret_with_crlf_xyz123\r\nX-Evil: 1';
    const invalidCredCtx = createMockExecuteContext({
      credentials: { apiToken: leakedAttempt, tenantId: TENANT_ID, baseUrl: server.baseUrl },
      itemParams: [{ resource: 'task', operation: 'get', taskId: TASK_ID, additionalFields: {} }],
      continueOnFail: false,
    });
    await assert.rejects(
      () => node.execute.call(invalidCredCtx),
      (caught: unknown) => {
        const message = caught instanceof Error ? caught.message : String(caught);
        assert.equal(message.includes('apiToken'), true);
        assert.equal(message.includes('secret_with_crlf_xyz123'), false);
        return true;
      },
    );
  });
});
