import { createServer, type IncomingMessage, type Server, type ServerResponse } from 'node:http';

export interface RecordedRequest {
  readonly method: string;
  readonly pathname: string;
  readonly queryEntries: ReadonlyArray<readonly [string, string]>;
  readonly authorization: string | undefined;
  readonly contentType: string | undefined;
  readonly body: unknown;
}

export type ForcedResponseMode =
  | { readonly kind: 'normal' }
  | { readonly kind: 'httpError'; readonly status: number; readonly body: unknown; readonly retryAfter?: string }
  | { readonly kind: 'rawText'; readonly status: number; readonly body: string }
  | { readonly kind: 'delay'; readonly delayMs: number };

export interface MockHatchetServer {
  readonly baseUrl: string;
  readonly requests: RecordedRequest[];
  setMode(mode: ForcedResponseMode): void;
  reset(): void;
  close(): Promise<void>;
}

function readBody(req: IncomingMessage): Promise<string> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    req.on('data', (chunk: Buffer) => chunks.push(chunk));
    req.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')));
    req.on('error', reject);
  });
}

function sendJson(
  res: ServerResponse,
  status: number,
  payload: unknown,
  headers?: Record<string, string>,
): void {
  res.writeHead(status, {
    'Content-Type': 'application/json',
    ...headers,
  });
  res.end(JSON.stringify(payload));
}

export async function startMockHatchetServer(
  expectedToken: string,
  expectedTenantId: string,
): Promise<MockHatchetServer> {
  const requests: RecordedRequest[] = [];
  let mode: ForcedResponseMode = { kind: 'normal' };

  const server: Server = createServer(async (req, res) => {
    const url = new URL(req.url ?? '/', 'http://127.0.0.1');
    const rawBody = await readBody(req);
    let parsedBody: unknown = undefined;
    if (rawBody.length > 0) {
      try {
        parsedBody = JSON.parse(rawBody) as unknown;
      } catch {
        parsedBody = rawBody;
      }
    }

    requests.push({
      method: req.method ?? 'GET',
      pathname: url.pathname,
      queryEntries: Array.from(url.searchParams.entries()),
      authorization: req.headers.authorization,
      contentType: req.headers['content-type'],
      body: parsedBody,
    });

    if (mode.kind === 'delay') {
      const waitMs = mode.delayMs;
      await new Promise((resolve) => setTimeout(resolve, waitMs));
      if (res.writableEnded) return;
    }

    if (mode.kind === 'rawText') {
      res.writeHead(mode.status, { 'Content-Type': 'text/plain' });
      res.end(mode.body);
      return;
    }

    if (mode.kind === 'httpError') {
      const extraHeaders = mode.retryAfter ? { 'Retry-After': mode.retryAfter } : undefined;
      sendJson(res, mode.status, mode.body, extraHeaders);
      return;
    }

    if (req.headers.authorization !== `Bearer ${expectedToken}`) {
      sendJson(res, 403, {
        errors: [
          {
            code: 1403,
            description: 'Forbidden: invalid or missing bearer token',
            docs_link: 'https://docs.hatchet.run/home/authentication',
          },
        ],
      });
      return;
    }

    const { method } = req;
    const path = url.pathname;

    if (method === 'GET' && path === `/api/v1/stable/tenants/${expectedTenantId}/events/keys`) {
      sendJson(res, 200, {
        pagination: { current_page: 1, next_page: 1, num_pages: 1 },
        rows: ['order:created', 'invoice:paid'],
      });
      return;
    }

    if (method === 'GET' && path === `/api/v1/stable/tenants/${expectedTenantId}/workflow-runs`) {
      if (!url.searchParams.has('since') || !url.searchParams.has('only_tasks')) {
        sendJson(res, 400, {
          errors: [{ code: 1400, field: 'since', description: 'since and only_tasks are required' }],
        });
        return;
      }
      sendJson(res, 200, {
        pagination: { current_page: 1, next_page: 1, num_pages: 1 },
        rows: [
          {
            metadata: {
              id: '11111111-1111-4111-8111-111111111111',
              createdAt: '2026-01-01T10:00:00Z',
              updatedAt: '2026-01-01T10:01:00Z',
            },
            displayName: 'order-fulfillment-1',
            status: 'FAILED',
            taskExternalId: '22222222-2222-4222-8222-222222222222',
            workflowRunExternalId: '11111111-1111-4111-8111-111111111111',
            tenantId: expectedTenantId,
            type: 'DAG',
            input: { orderId: 'ord_1001' },
            output: {},
          },
        ],
      });
      return;
    }

    if (method === 'GET' && path.startsWith('/api/v1/stable/workflow-runs/')) {
      const runId = path.slice('/api/v1/stable/workflow-runs/'.length);
      sendJson(res, 200, {
        run: {
          metadata: {
            id: runId,
            createdAt: '2026-01-01T10:00:00Z',
            updatedAt: '2026-01-01T10:01:00Z',
          },
          status: 'COMPLETED',
          tenantId: expectedTenantId,
          displayName: 'order-fulfillment-1',
          workflowId: '33333333-3333-4333-8333-333333333333',
          input: { orderId: 'ord_1001' },
          output: { shipped: true },
        },
        taskEvents: [],
        shape: [],
        tasks: [],
      });
      return;
    }

    if (
      method === 'POST' &&
      path === `/api/v1/stable/tenants/${expectedTenantId}/workflow-runs/trigger`
    ) {
      const payload = parsedBody as Record<string, unknown>;
      sendJson(res, 200, {
        run: {
          metadata: {
            id: '44444444-4444-4444-8444-444444444444',
            createdAt: '2026-01-01T10:05:00Z',
            updatedAt: '2026-01-01T10:05:00Z',
          },
          status: 'QUEUED',
          tenantId: expectedTenantId,
          displayName: String(payload.workflowName ?? 'triggered'),
          workflowId: '33333333-3333-4333-8333-333333333333',
          input: payload.input ?? {},
          output: {},
        },
        taskEvents: [],
        shape: [],
        tasks: [],
      });
      return;
    }

    if (method === 'GET' && path.match(/^\/api\/v1\/stable\/tasks\/[^/]+$/)) {
      const taskId = path.slice('/api/v1/stable/tasks/'.length);
      sendJson(res, 200, {
        metadata: {
          id: taskId,
          createdAt: '2026-01-01T10:00:00Z',
          updatedAt: '2026-01-01T10:01:00Z',
        },
        taskExternalId: taskId,
        displayName: 'charge-card',
        status: 'COMPLETED',
        attempt: Number(url.searchParams.get('attempt') ?? '1'),
        tenantId: expectedTenantId,
        type: 'TASK',
        input: { orderId: 'ord_1001' },
        output: { charged: true },
      });
      return;
    }

    if (method === 'GET' && path.match(/^\/api\/v1\/stable\/tasks\/[^/]+\/task-events$/)) {
      const taskId = path.split('/')[5];
      sendJson(res, 200, {
        pagination: { current_page: 1, next_page: 1, num_pages: 1 },
        rows: [
          {
            id: 1,
            taskId,
            timestamp: '2026-01-01T10:00:05Z',
            eventType: 'STARTED',
            message: 'Task started on worker',
          },
        ],
      });
      return;
    }

    if (method === 'GET' && path.match(/^\/api\/v1\/stable\/tasks\/[^/]+\/logs$/)) {
      const taskId = path.split('/')[5];
      sendJson(res, 200, {
        pagination: { current_page: 1, next_page: 1, num_pages: 1 },
        rows: [
          {
            createdAt: '2026-01-01T10:00:10Z',
            message: 'Payment gateway timed out',
            metadata: { provider: 'stripe' },
            taskExternalId: taskId,
            level: 'ERROR',
            attempt: 1,
          },
        ],
      });
      return;
    }

    if (method === 'POST' && path === `/api/v1/stable/tenants/${expectedTenantId}/tasks/cancel`) {
      const payload = parsedBody as Record<string, unknown>;
      const ids = Array.isArray(payload.externalIds) ? payload.externalIds : [];
      sendJson(res, 200, {
        ids,
        ...(payload.filter ? { bulkActionRunExternalId: '55555555-5555-4555-8555-555555555555' } : {}),
      });
      return;
    }

    if (method === 'POST' && path === `/api/v1/stable/tenants/${expectedTenantId}/tasks/replay`) {
      const payload = parsedBody as Record<string, unknown>;
      const ids = Array.isArray(payload.externalIds) ? payload.externalIds : [];
      sendJson(res, 200, {
        ids,
        ...(payload.filter ? { bulkActionRunExternalId: '66666666-6666-4666-8666-666666666666' } : {}),
      });
      return;
    }

    if (method === 'POST' && path === `/api/v1/tenants/${expectedTenantId}/events`) {
      const payload = parsedBody as Record<string, unknown>;
      sendJson(res, 200, {
        metadata: {
          id: '77777777-7777-4777-8777-777777777777',
          createdAt: '2026-01-01T10:10:00Z',
          updatedAt: '2026-01-01T10:10:00Z',
        },
        key: payload.key,
        tenantId: expectedTenantId,
        additionalMetadata: payload.additionalMetadata ?? {},
      });
      return;
    }

    sendJson(res, 404, {
      errors: [{ code: 1404, description: `Route not found: ${method} ${path}` }],
    });
  });

  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', () => resolve()));
  const address = server.address();
  if (!address || typeof address === 'string') {
    throw new Error('Mock server failed to bind ephemeral port');
  }

  return {
    baseUrl: `http://127.0.0.1:${address.port}`,
    requests,
    setMode(next: ForcedResponseMode) {
      mode = next;
    },
    reset() {
      requests.length = 0;
      mode = { kind: 'normal' };
    },
    close() {
      return new Promise<void>((resolve, reject) => {
        server.close((err) => (err ? reject(err) : resolve()));
      });
    },
  };
}
