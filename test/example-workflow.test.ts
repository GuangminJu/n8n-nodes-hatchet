import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, it } from 'node:test';
import { Hatchet } from '../src/nodes/Hatchet/Hatchet.node';
import { buildHatchetRequest } from '../src/nodes/Hatchet/HatchetExecutor';
import { TenantId } from '../src/values/Uuid';

interface WorkflowNodeJson {
  readonly id: string;
  readonly name: string;
  readonly type: string;
  readonly typeVersion: number;
  readonly position: [number, number];
  readonly parameters: Record<string, unknown>;
  readonly credentials?: Record<string, { readonly id: string; readonly name: string }>;
}

interface WorkflowConnectionTarget {
  readonly node: string;
  readonly type: string;
  readonly index: number;
}

interface WorkflowJson {
  readonly name: string;
  readonly active: boolean;
  readonly nodes: WorkflowNodeJson[];
  readonly connections: Record<string, { readonly main?: WorkflowConnectionTarget[][] }>;
  readonly settings: Record<string, unknown>;
  readonly versionId: string;
}

describe('Example n8n workflow JSON', () => {
  const workflowPath = resolve(process.cwd(), 'examples', 'hatchet-workflow-triage.json');
  const rawText = readFileSync(workflowPath, 'utf8');
  const workflow = JSON.parse(rawText) as WorkflowJson;

  it('has valid importable n8n workflow structure and intact connections', () => {
    assert.equal(typeof workflow.name, 'string');
    assert.equal(workflow.active, false);
    assert.equal(Array.isArray(workflow.nodes), true);
    assert.ok(workflow.nodes.length >= 4);

    const nodeNames = new Set(workflow.nodes.map((node) => node.name));
    assert.equal(nodeNames.size, workflow.nodes.length);

    for (const [sourceName, outputs] of Object.entries(workflow.connections)) {
      assert.equal(nodeNames.has(sourceName), true, `Unknown connection source: ${sourceName}`);
      for (const branch of outputs.main ?? []) {
        for (const target of branch) {
          assert.equal(nodeNames.has(target.node), true, `Unknown connection target: ${target.node}`);
        }
      }
    }
  });

  it('references valid Hatchet node types, credentials, resources, and operations with zero secrets', () => {
    assert.equal(rawText.includes('Bearer '), false);
    assert.equal(rawText.includes('eyJ'), false);

    const hatchetNode = new Hatchet();
    const resourceProp = hatchetNode.description.properties.find((prop) => prop.name === 'resource');
    assert.ok(resourceProp && 'options' in resourceProp && Array.isArray(resourceProp.options));
    const validResources = new Set(
      resourceProp.options.map((opt) => ('value' in opt ? String(opt.value) : '')),
    );

    const hatchetNodes = workflow.nodes.filter((item) => item.type === 'n8n-nodes-hatchet.hatchet');
    assert.ok(hatchetNodes.length >= 4);

    for (const item of hatchetNodes) {
      assert.equal(item.typeVersion, 1);
      assert.ok(item.credentials?.hatchetApi, `Missing hatchetApi credential on ${item.name}`);
      const resource = String(item.parameters.resource);
      assert.equal(validResources.has(resource), true, `Invalid resource ${resource}`);
    }

    const pushNode = hatchetNodes.find(
      (item) => item.parameters.resource === 'event' && item.parameters.operation === 'push',
    );
    assert.ok(pushNode);

    const tenant = TenantId.parse('bb214807-246e-43a5-a25d-41761d1cff9e');
    assert.equal(tenant.ok, true);
    if (!tenant.ok) return;

    const additional = (pushNode.parameters.additionalFields ?? {}) as Record<string, unknown>;
    const req = buildHatchetRequest(tenant.value, 'event', 'push', {
      ...additional,
      key: pushNode.parameters.eventKey,
      data: pushNode.parameters.eventData,
    });
    assert.equal(req.ok, true);
    if (req.ok) {
      assert.equal(req.value.method, 'POST');
      assert.equal(req.value.path, '/api/v1/tenants/bb214807-246e-43a5-a25d-41761d1cff9e/events');
    }
  });
});
