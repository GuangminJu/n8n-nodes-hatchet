# n8n-nodes-hatchet

Community [n8n](https://n8n.io) node for [Hatchet](https://hatchet.run) v1 (workflow runs, tasks, and events), built in strict TypeScript with zero external runtime dependencies and `usableAsTool: true` for n8n AI Agent workflows.

Because it ships with no runtime dependencies (only `peerDependencies: { "n8n-workflow": "*" }` and native Node `fetch`), the package meets n8n Cloud's dependency requirement for verified community nodes.

## Operations

| Resource | Operation | Hatchet v1 Endpoint | Notes |
| --- | --- | --- | --- |
| **Workflow Runs** | List | `GET /api/v1/stable/tenants/{tenant}/workflow-runs` | Required `since` and `only_tasks`; filters by status, workflow IDs, metadata |
| **Workflow Runs** | Get | `GET /api/v1/stable/workflow-runs/{v1-workflow-run}` | Optional `includeOrchestratorEvents` |
| **Workflow Runs** | Trigger | `POST /api/v1/stable/tenants/{tenant}/workflow-runs/trigger` | Workflow name, JSON `input`, optional `additionalMetadata`, priority |
| **Tasks** | Get | `GET /api/v1/stable/tasks/{task}` | Optional `attempt` |
| **Tasks** | Events | `GET /api/v1/stable/tasks/{task}/task-events` | Optional `offset`, `limit` |
| **Tasks** | Logs | `GET /api/v1/stable/tasks/{task}/logs` | Filter by `since`, `until`, `search`, `levels`, `attempt`, `limit`, direction |
| **Tasks** | Cancel | `POST /api/v1/stable/tenants/{tenant}/tasks/cancel` | Cancel by task external IDs or filter |
| **Tasks** | Replay | `POST /api/v1/stable/tenants/{tenant}/tasks/replay` | Replay failed/completed tasks by external IDs or filter |
| **Events** | Push | `POST /api/v1/tenants/{tenant}/events` | Push event `key`, JSON `payload`, optional `additionalMetadata` |

Supports multi-item execution, `continueOnFail`, `APIErrors` + `Retry-After` parsing, and strict boundary validation before requests leave n8n.

## Credentials (`HatchetApi`)

- **API Token**: Hatchet tenant API token sent as `Authorization: Bearer <token>` (password-masked in n8n).
- **Tenant ID**: Hatchet tenant UUID.
- **Base URL**: Defaults to `https://cloud.onhatchet.run` (configurable for self-hosted Hatchet instances).

The credential test calls `GET /api/v1/stable/tenants/{tenant}/events/keys`.

## Secret Handling

`SecretToken` stores the token in a private `#value` field, returns `[REDACTED]` from `toString()`, `toJSON()`, and `util.inspect`, rejects CR/LF header injection, and scrubs raw and URL-encoded token occurrences from HTTP error bodies, `NodeOperationError`, and `continueOnFail` item payloads.

## Example Workflow

`examples/hatchet-workflow-triage.json` is an importable n8n workflow that pushes an event, lists failed workflow runs, fetches task logs, and replays failed tasks.

## Build & Test

Requires Node.js `>=20.15.0`.

```bash
npm install
npm run typecheck
npm run build
npm test
```

`npm test` compiles the package and runs 16 `node:test` specs against a local mock HTTP server built from Hatchet's upstream OpenAPI v1 YAML (covering all 9 operations, `APIErrors` / `Retry-After`, hostile token-echo redaction, and example workflow validation).

## Local Install in Self-Hosted n8n

```bash
npm run build
npm pack
# Install the generated tarball into your n8n custom nodes directory (e.g. ~/.n8n/custom)
```

## License

MIT
