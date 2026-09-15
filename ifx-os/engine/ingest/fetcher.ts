/**
 * iFXTrades OS — Secure Generic HTTP Fetcher
 * Location: /ifx-os/engine/ingest/fetcher.ts
 */

import { generateChecksum } from './checksum';
import { FetchOptions, FetchResult } from './types';
import { IngestionError } from '../errors';
import { logger } from '../logging';

const DEFAULT_USER_AGENT = 'iFXTrades-Intelligence-Engine/1.0 (+https://ifxtrades.com/bot; research@ifxtrades.com)';
const DEFAULT_TIMEOUT_MS = 10000;
const DEFAULT_MAX_PAYLOAD_BYTES = 5 * 1024 * 1024; // 5 MB
const DEFAULT_MAX_RETRIES = 2;
const DEFAULT_BASE_BACKOFF_MS = 1000;

// SSRF Prohibited Hostname Patterns
const PROHIBITED_HOST_PATTERNS = [
  /^localhost$/i,
  /^127\.\d+\.\d+\.\d+$/,
  /^0\.0\.0\.0$/,
  /^10\.\d+\.\d+\.\d+$/,
  /^172\.(1[6-9]|2\d|3[01])\.\d+\.\d+$/,
  /^192\.168\.\d+\.\d+$/,
  /^169\.254\.\d+\.\d+$/, // Link-local / Cloud Metadata
  /^\[::1\]$/
];

/**
 * Validates a target URL against SSRF and protocol abuse rules.
 */
export function validateTargetUrl(rawUrl: string): URL {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl);
  } catch {
    throw new IngestionError({
      code: 'SOURCE_CONFIGURATION_ERROR',
      message: `Malformed URL provided: ${rawUrl}`,
      sourceId: 'unknown',
      severity: 'high'
    });
  }

  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    throw new IngestionError({
      code: 'SSRF_ATTEMPT_DETECTED',
      message: `Prohibited protocol "${parsed.protocol}" in URL: ${rawUrl}`,
      sourceId: 'unknown',
      severity: 'critical'
    });
  }

  const hostname = parsed.hostname.toLowerCase();
  for (const pattern of PROHIBITED_HOST_PATTERNS) {
    if (pattern.test(hostname)) {
      throw new IngestionError({
        code: 'SSRF_ATTEMPT_DETECTED',
        message: `Blocked SSRF target host "${hostname}" in URL: ${rawUrl}`,
        sourceId: 'unknown',
        severity: 'critical'
      });
    }
  }

  return parsed;
}

/**
 * Executes a resilient, conditional HTTP request for a registered source feed.
 */
export async function fetchSource(
  sourceId: string,
  url: string,
  options: FetchOptions = {}
): Promise<FetchResult> {
  const targetUrl = validateTargetUrl(url);
  const timeoutMs = options.timeoutMs ?? DEFAULT_TIMEOUT_MS;
  const maxPayloadBytes = options.maxPayloadBytes ?? DEFAULT_MAX_PAYLOAD_BYTES;
  const maxRetries = options.maxRetries ?? DEFAULT_MAX_RETRIES;
  const baseBackoffMs = options.baseBackoffMs ?? DEFAULT_BASE_BACKOFF_MS;

  let attempt = 0;
  let lastError: unknown = null;

  while (attempt <= maxRetries) {
    const startTime = Date.now();
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);

    const headers: Record<string, string> = {
      'User-Agent': DEFAULT_USER_AGENT,
      'Accept': 'application/rss+xml, application/xml, text/xml, application/atom+xml, */*;q=0.8',
      ...options.customHeaders
    };

    if (options.etag) {
      headers['If-None-Match'] = options.etag;
    }
    if (options.lastModified) {
      headers['If-Modified-Since'] = options.lastModified;
    }

    try {
      logger.debug(`Fetching ${sourceId} from ${targetUrl.href}`, { sourceId, attempt });
      const response = await fetch(targetUrl.href, {
        method: 'GET',
        headers,
        signal: controller.signal,
        redirect: 'follow'
      });
      clearTimeout(timer);

      const durationMs = Date.now() - startTime;
      const statusCode = response.status;
      const discoveredAt = new Date().toISOString();

      // 1. Handle 304 Not Modified
      if (statusCode === 304) {
        logger.info(`Source ${sourceId} returned 304 Not Modified`, { sourceId, statusCode, durationMs });
        return {
          sourceId,
          url: targetUrl.href,
          statusCode: 304,
          notModified: true,
          contentType: response.headers.get('content-type'),
          etag: response.headers.get('etag') || options.etag,
          lastModified: response.headers.get('last-modified') || options.lastModified,
          rawText: '',
          checksum: '',
          durationMs,
          discoveredAt
        };
      }

      // 2. Handle Rate Limiting (HTTP 429)
      if (statusCode === 429) {
        const retryAfterHeader = response.headers.get('retry-after');
        let retryAfterSeconds = 60;
        if (retryAfterHeader) {
          const parsedSeconds = parseInt(retryAfterHeader, 10);
          if (!isNaN(parsedSeconds)) {
            retryAfterSeconds = parsedSeconds;
          }
        }

        throw new IngestionError({
          code: 'SOURCE_RATE_LIMITED',
          message: `Source ${sourceId} returned HTTP 429 Rate Limited. Retry-After: ${retryAfterSeconds}s`,
          sourceId,
          statusCode: 429,
          retryable: true,
          retryAfterSeconds,
          severity: 'medium'
        });
      }

      // 3. Handle Server Errors (HTTP 5xx)
      if (statusCode >= 500) {
        throw new IngestionError({
          code: 'SOURCE_HTTP_ERROR',
          message: `Source ${sourceId} returned server error HTTP ${statusCode}`,
          sourceId,
          statusCode,
          retryable: true,
          severity: 'high'
        });
      }

      // 4. Handle Client Errors (HTTP 4xx except 429)
      if (statusCode >= 400 && statusCode < 500) {
        throw new IngestionError({
          code: 'SOURCE_HTTP_ERROR',
          message: `Source ${sourceId} returned client error HTTP ${statusCode}`,
          sourceId,
          statusCode,
          retryable: false,
          severity: 'high'
        });
      }

      // 5. Response Payload Size Protection
      const contentLengthHeader = response.headers.get('content-length');
      if (contentLengthHeader && parseInt(contentLengthHeader, 10) > maxPayloadBytes) {
        throw new IngestionError({
          code: 'SOURCE_TOO_LARGE',
          message: `Content-Length ${contentLengthHeader} exceeds maximum limit of ${maxPayloadBytes} bytes for source ${sourceId}`,
          sourceId,
          statusCode,
          retryable: false,
          severity: 'high'
        });
      }

      const rawText = await response.text();
      if (Buffer.byteLength(rawText, 'utf8') > maxPayloadBytes) {
        throw new IngestionError({
          code: 'SOURCE_TOO_LARGE',
          message: `Transferred body size exceeds maximum limit of ${maxPayloadBytes} bytes for source ${sourceId}`,
          sourceId,
          statusCode,
          retryable: false,
          severity: 'high'
        });
      }

      const checksum = generateChecksum(rawText);
      const etag = response.headers.get('etag');
      const lastModified = response.headers.get('last-modified');
      const contentType = response.headers.get('content-type');

      logger.info(`Successfully fetched ${sourceId} (${rawText.length} bytes in ${durationMs}ms)`, {
        sourceId,
        statusCode,
        checksum: checksum.slice(0, 8),
        durationMs
      });

      return {
        sourceId,
        url: targetUrl.href,
        statusCode,
        notModified: false,
        contentType,
        etag,
        lastModified,
        rawText,
        checksum,
        durationMs,
        discoveredAt
      };
    } catch (err: any) {
      clearTimeout(timer);
      lastError = err;

      const isAbort = err.name === 'AbortError' || err.message?.includes('aborted');
      const retryable = isAbort || (err instanceof IngestionError && err.retryable);

      if (attempt < maxRetries && retryable) {
        attempt++;
        const backoffDelay = baseBackoffMs * Math.pow(2, attempt - 1) + Math.floor(Math.random() * 200);
        logger.warn(`Fetch failed for ${sourceId} (attempt ${attempt}/${maxRetries}): ${err.message}. Retrying in ${backoffDelay}ms...`, {
          sourceId,
          attempt
        });
        await new Promise(r => setTimeout(r, backoffDelay));
        continue;
      }

      if (isAbort) {
        throw new IngestionError({
          code: 'SOURCE_TIMEOUT',
          message: `Request to source ${sourceId} timed out after ${timeoutMs}ms`,
          sourceId,
          retryable: true,
          severity: 'high',
          cause: err
        });
      }

      if (err instanceof IngestionError) {
        throw err;
      }

      throw new IngestionError({
        code: 'SOURCE_UNAVAILABLE',
        message: `Network error reaching source ${sourceId}: ${err.message}`,
        sourceId,
        retryable: true,
        severity: 'high',
        cause: err
      });
    }
  }

  throw lastError;
}
