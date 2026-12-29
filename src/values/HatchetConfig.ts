import { BaseUrl, DEFAULT_BASE_URL } from './BaseUrl';
import { err, ok, validationError, type Result, type ValidationError } from './Result';
import { SecretToken } from './SecretToken';
import { TenantId } from './Uuid';

export interface HatchetConfig {
  readonly baseUrl: BaseUrl;
  readonly tenantId: TenantId;
  readonly token: SecretToken;
}

export function parseHatchetConfig(raw: unknown): Result<HatchetConfig, ValidationError> {
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) {
    return err(validationError('credentials', 'Hatchet API credentials are missing or invalid'));
  }

  const record = raw as Record<string, unknown>;
  const token = SecretToken.parse(record.apiToken, 'apiToken');
  if (!token.ok) {
    return token;
  }

  const tenantId = TenantId.parse(record.tenantId, 'tenantId');
  if (!tenantId.ok) {
    return tenantId;
  }

  const rawBaseUrl =
    record.baseUrl === undefined || record.baseUrl === '' ? DEFAULT_BASE_URL : record.baseUrl;
  const baseUrl = BaseUrl.parse(rawBaseUrl, 'baseUrl');
  if (!baseUrl.ok) {
    return baseUrl;
  }

  return ok({
    baseUrl: baseUrl.value,
    tenantId: tenantId.value,
    token: token.value,
  });
}
