import {
  NodeConnectionTypes,
  NodeOperationError,
  type IDataObject,
  type IExecuteFunctions,
  type INodeExecutionData,
  type INodeType,
  type INodeTypeDescription,
} from 'n8n-workflow';
import { HatchetClient } from '../../transport/HatchetClient';
import { parseHatchetConfig } from '../../values/HatchetConfig';
import { executeHatchetOperation, formatSafeErrorPayload } from './HatchetExecutor';
import { HATCHET_NODE_PROPERTIES } from './HatchetProperties';

function asDataObject(value: unknown): IDataObject {
  if (typeof value === 'object' && value !== null && !Array.isArray(value)) {
    return value as IDataObject;
  }
  return { data: value as IDataObject };
}

function collectOperationParams(
  context: IExecuteFunctions,
  itemIndex: number,
  resource: string,
  operation: string,
): Record<string, unknown> {
  if (resource === 'workflowRun' && operation === 'list') {
    const additional = context.getNodeParameter('additionalFields', itemIndex, {}) as Record<
      string,
      unknown
    >;
    return {
      ...additional,
      since: context.getNodeParameter('since', itemIndex),
      onlyTasks: context.getNodeParameter('onlyTasks', itemIndex, false),
    };
  }

  if (resource === 'workflowRun' && operation === 'get') {
    const additional = context.getNodeParameter('additionalFields', itemIndex, {}) as Record<
      string,
      unknown
    >;
    return {
      ...additional,
      workflowRunId: context.getNodeParameter('workflowRunId', itemIndex),
    };
  }

  if (resource === 'workflowRun' && operation === 'trigger') {
    const additional = context.getNodeParameter('additionalFields', itemIndex, {}) as Record<
      string,
      unknown
    >;
    return {
      ...additional,
      workflowName: context.getNodeParameter('workflowName', itemIndex),
      input: context.getNodeParameter('input', itemIndex, '{}'),
    };
  }

  if (resource === 'task' && (operation === 'get' || operation === 'events' || operation === 'logs')) {
    const additional = context.getNodeParameter('additionalFields', itemIndex, {}) as Record<
      string,
      unknown
    >;
    return {
      ...additional,
      taskId: context.getNodeParameter('taskId', itemIndex),
    };
  }

  if (resource === 'task' && (operation === 'cancel' || operation === 'replay')) {
    return {
      externalIds: context.getNodeParameter('externalIds', itemIndex, ''),
      filter: context.getNodeParameter('filter', itemIndex, {}),
    };
  }

  if (resource === 'event' && operation === 'push') {
    const additional = context.getNodeParameter('additionalFields', itemIndex, {}) as Record<
      string,
      unknown
    >;
    return {
      ...additional,
      key: context.getNodeParameter('eventKey', itemIndex),
      data: context.getNodeParameter('eventData', itemIndex, '{}'),
    };
  }

  return {};
}

export class Hatchet implements INodeType {
  description: INodeTypeDescription = {
    displayName: 'Hatchet',
    name: 'hatchet',
    icon: 'file:hatchet.svg',
    group: ['transform'],
    version: 1,
    subtitle: '={{$parameter["resource"] + ": " + $parameter["operation"]}}',
    description: 'Interact with Hatchet v1 workflow runs, tasks, and events',
    defaults: {
      name: 'Hatchet',
    },
    inputs: [NodeConnectionTypes.Main],
    outputs: [NodeConnectionTypes.Main],
    usableAsTool: true,
    credentials: [
      {
        name: 'hatchetApi',
        required: true,
      },
    ],
    properties: HATCHET_NODE_PROPERTIES,
  };

  async execute(this: IExecuteFunctions): Promise<INodeExecutionData[][]> {
    const rawCredentials = await this.getCredentials('hatchetApi');
    const parsedConfig = parseHatchetConfig(rawCredentials);
    if (!parsedConfig.ok) {
      throw new NodeOperationError(this.getNode(), parsedConfig.error.message);
    }

    const client = new HatchetClient(parsedConfig.value);
    const items = this.getInputData();
    const results: INodeExecutionData[] = [];

    for (let itemIndex = 0; itemIndex < items.length; itemIndex += 1) {
      const resource = String(this.getNodeParameter('resource', itemIndex));
      const operation = String(this.getNodeParameter('operation', itemIndex));
      const params = collectOperationParams(this, itemIndex, resource, operation);

      const outcome = await executeHatchetOperation(client, resource, operation, params);
      if (outcome.ok) {
        results.push({
          json: asDataObject(outcome.value),
          pairedItem: { item: itemIndex },
        });
        continue;
      }

      if (this.continueOnFail()) {
        results.push({
          json: formatSafeErrorPayload(outcome.error) as IDataObject,
          pairedItem: { item: itemIndex },
        });
        continue;
      }

      throw new NodeOperationError(this.getNode(), client.redact(outcome.error.message), {
        itemIndex,
      });
    }

    return [results];
  }
}
