import type { HatchetApiErrorDetail, HttpError } from '../values/Result';
import type { SecretToken } from '../values/SecretToken';

function parseRetryAfter(rawHeader: string | null): number | undefined {
  if (!rawHeader) return undefined;
  const trimmed = rawHeader.trim();
  if (!/^\d+$/.test(trimmed)) return undefined;
  const parsed = Number.parseInt(trimmed, 10);
  return Number.isSafeInteger(parsed) && parsed > 0 ? parsed : undefined;
}

function parseApiErrors(
  parsedBody: unknown,
  token: SecretToken,
): ReadonlyArray<HatchetApiErrorDetail> | undefined {
  if (typeof parsedBody !== 'object' || parsedBody === null || Array.isArray(parsedBody)) {
    return undefined;
  }
  const candidate = (parsedBody as Record<string, unknown>).errors;
  if (!Array.isArray(candidate) || candidate.length === 0) {
    return undefined;
  }

  const details: HatchetApiErrorDetail[] = [];
  for (const item of candidate) {
    if (typeof item !== 'object' || item === null || Array.isArray(item)) {
      continue;
    }
    const record = item as Record<string, unknown>;
    if (typeof record.description !== 'string' || record.description.trim().length === 0) {
      continue;
    }
    details.push({
      description: token.redactFrom(record.description.trim()),
      ...(typeof record.code === 'number' && Number.isInteger(record.code)
        ? { code: record.code }
        : {}),
      ...(typeof record.field === 'string' && record.field.trim().length > 0
        ? { field: token.redactFrom(record.field.trim()) }
        : {}),
      ...(typeof record.docs_link === 'string' && record.docs_link.trim().length > 0
        ? { docsLink: token.redactFrom(record.docs_link.trim()) }
        : {}),
    });
  }

  return details.length > 0 ? details : undefined;
}

export function buildHttpError(
  statusCode: number,
  statusText: string,
  rawBody: string,
  retryAfterHeader: string | null,
  token: SecretToken,
): HttpError {
  const retryAfterSeconds = parseRetryAfter(retryAfterHeader);
  let parsedBody: unknown;
  try {
    parsedBody = rawBody.trim().length > 0 ? (JSON.parse(rawBody) as unknown) : undefined;
  } catch {
    parsedBody = undefined;
  }

  const apiErrors = parseApiErrors(parsedBody, token);
  let summary: string;

  if (apiErrors && apiErrors.length > 0) {
    const formatted = apiErrors
      .map((item) => {
        const prefix = item.field ? `[${item.field}] ` : '';
        const codeSuffix = item.code !== undefined ? ` (code ${item.code})` : '';
        return `${prefix}${item.description}${codeSuffix}`;
      })
      .join('; ');
    summary = `Hatchet API error (HTTP ${statusCode}): ${formatted}`;
  } else {
    const sanitizedText = token.redactFrom(rawBody.trim()).slice(0, 300);
    const fallbackReason = sanitizedText.length > 0 ? sanitizedText : statusText || 'Request failed';
    summary = `Hatchet API error (HTTP ${statusCode}): ${fallbackReason}`;
  }

  if (retryAfterSeconds !== undefined) {
    summary = `${summary} (retry after ${retryAfterSeconds}s)`;
  }

  return {
    kind: 'http',
    statusCode,
    message: token.redactFrom(summary),
    ...(retryAfterSeconds !== undefined ? { retryAfterSeconds } : {}),
    ...(apiErrors !== undefined ? { apiErrors } : {}),
  };
}
