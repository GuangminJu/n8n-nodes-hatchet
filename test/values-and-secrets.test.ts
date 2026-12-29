import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { inspect } from 'node:util';
import { parsePushEventInput } from '../src/contracts/EventContracts';
import { parseTaskBulkActionInput } from '../src/contracts/TaskContracts';
import { parseListWorkflowRunsInput } from '../src/contracts/WorkflowRunContracts';
import { BaseUrl, DEFAULT_BASE_URL } from '../src/values/BaseUrl';
import { parseHatchetConfig } from '../src/values/HatchetConfig';
import { SecretToken } from '../src/values/SecretToken';
import { TenantId, Uuid } from '../src/values/Uuid';

const VALID_UUID = 'bb214807-246e-43a5-a25d-41761d1cff9e';
const TEST_SECRET = 'hatchet_live_secret_token_9f8e7d6c5b4a';

describe('SecretToken opaque boundary', () => {
  it('never leaks raw secret through stringification, JSON, inspect, or property enumeration', () => {
    const parsed = SecretToken.parse(TEST_SECRET);
    assert.equal(parsed.ok, true);
    if (!parsed.ok) return;

    const token = parsed.value;
    assert.equal(token.toAuthorizationHeader(), `Bearer ${TEST_SECRET}`);
    assert.equal(String(token), '[REDACTED]');
    assert.equal(token.toString(), '[REDACTED]');
    assert.equal(JSON.stringify({ token }), '{"token":"[REDACTED]"}');
    assert.equal(inspect(token), 'SecretToken([REDACTED])');
    assert.equal(Object.keys(token).length, 0);
    assert.equal(Object.getOwnPropertyNames(token).length, 0);
    assert.equal(JSON.stringify(token).includes(TEST_SECRET), false);
    assert.equal(inspect(token, { showHidden: true, depth: 5 }).includes(TEST_SECRET), false);
  });

  it('rejects empty, whitespace, and header-injection tokens without echoing input', () => {
    const cases: ReadonlyArray<unknown> = [
      '',
      '   ',
      123,
      `Bearer ${TEST_SECRET}`,
      `${TEST_SECRET}\r\nX-Injected: 1`,
      `${TEST_SECRET}\nEvil: header`,
      `${TEST_SECRET}\0null`,
    ];

    for (const bad of cases) {
      const result = SecretToken.parse(bad);
      assert.equal(result.ok, false);
      if (!result.ok) {
        assert.equal(result.error.kind, 'validation');
        assert.equal(result.error.field, 'apiToken');
        assert.equal(result.error.message.includes(TEST_SECRET), false);
      }
    }
  });

  it('redacts raw and URL-encoded occurrences of the secret from arbitrary text', () => {
    const trickySecret = 'hct_tok+abc/def=123';
    const parsed = SecretToken.parse(trickySecret);
    assert.equal(parsed.ok, true);
    if (!parsed.ok) return;

    const encoded = encodeURIComponent(trickySecret);
    const leaked = `Authorization failed for ${trickySecret} (url=${encoded})`;
    const redacted = parsed.value.redactFrom(leaked);
    assert.equal(redacted.includes(trickySecret), false);
    assert.equal(redacted.includes(encoded), false);
    assert.equal(redacted, 'Authorization failed for [REDACTED] (url=[REDACTED])');
  });
});

describe('Domain values and boundary parsing', () => {
  it('validates strict 36-character UUIDs and rejects path traversal', () => {
    const okUuid = Uuid.parse(VALID_UUID, 'taskId');
    assert.equal(okUuid.ok, true);

    for (const bad of ['', 'not-a-uuid', '../admin', `${VALID_UUID}/extra`]) {
      const res = Uuid.parse(bad, 'taskId');
      assert.equal(res.ok, false);
    }

    const okTenant = TenantId.parse(VALID_UUID);
    assert.equal(okTenant.ok, true);
  });

  it('validates BaseUrl and strips trailing slashes while rejecting unsafe URLs', () => {
    const okUrl = BaseUrl.parse('https://cloud.onhatchet.run///');
    assert.equal(okUrl.ok, true);
    if (okUrl.ok) {
      assert.equal(okUrl.value.toString(), DEFAULT_BASE_URL);
      assert.equal(
        okUrl.value.resolve('/api/v1/stable/tasks/abc', [
          ['levels', 'ERROR'],
          ['levels', 'WARN'],
        ]),
        'https://cloud.onhatchet.run/api/v1/stable/tasks/abc?levels=ERROR&levels=WARN',
      );
    }

    for (const bad of [
      '',
      'ftp://cloud.onhatchet.run',
      'https://user:pass@cloud.onhatchet.run',
      'https://cloud.onhatchet.run?debug=1',
      'https://cloud.onhatchet.run#frag',
    ]) {
      assert.equal(BaseUrl.parse(bad).ok, false);
    }
  });

  it('defaults baseUrl in parseHatchetConfig and validates all fields once', () => {
    const parsed = parseHatchetConfig({
      apiToken: TEST_SECRET,
      tenantId: VALID_UUID,
      baseUrl: '',
    });
    assert.equal(parsed.ok, true);
    if (parsed.ok) {
      assert.equal(parsed.value.baseUrl.toString(), DEFAULT_BASE_URL);
      assert.equal(parsed.value.tenantId.toString(), VALID_UUID);
    }
  });

  it('rejects invalid contract inputs with named fields', () => {
    const badList = parseListWorkflowRunsInput({ since: 'yesterday', onlyTasks: false });
    assert.equal(badList.ok, false);
    if (!badList.ok) assert.equal(badList.error.field, 'since');

    const badMeta = parseListWorkflowRunsInput({
      since: '2026-01-01T00:00:00Z',
      onlyTasks: false,
      additionalMetadata: 'missing-colon',
    });
    assert.equal(badMeta.ok, false);
    if (!badMeta.ok) assert.equal(badMeta.error.field, 'additionalMetadata');

    const emptyBulk = parseTaskBulkActionInput({});
    assert.equal(emptyBulk.ok, false);

    const filterNoSince = parseTaskBulkActionInput({ filter: { statuses: ['FAILED'] } });
    assert.equal(filterNoSince.ok, false);
    if (!filterNoSince.ok) assert.equal(filterNoSince.error.field, 'filter.since');

    const badEvent = parsePushEventInput({ key: 'order:created', data: '[1,2,3]' });
    assert.equal(badEvent.ok, false);
    if (!badEvent.ok) assert.equal(badEvent.error.field, 'data');
  });
});
