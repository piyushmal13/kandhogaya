/**
 * iFXTrades OS — Ingestion Error Taxonomy
 * Location: /ifx-os/engine/errors/index.ts
 */

export type IngestionErrorCode =
  | 'SOURCE_UNAVAILABLE'
  | 'SOURCE_TIMEOUT'
  | 'SOURCE_RATE_LIMITED'
  | 'SOURCE_HTTP_ERROR'
  | 'SOURCE_INVALID_CONTENT'
  | 'SOURCE_PARSE_ERROR'
  | 'SOURCE_TOO_LARGE'
  | 'SOURCE_CONFIGURATION_ERROR'
  | 'DUPLICATE_SOURCE_PAYLOAD'
  | 'INVALID_ITEM'
  | 'SSRF_ATTEMPT_DETECTED';

export type ErrorSeverity = 'low' | 'medium' | 'high' | 'critical';

export interface IngestionErrorOptions {
  code: IngestionErrorCode;
  message: string;
  sourceId: string;
  statusCode?: number;
  retryable?: boolean;
  retryAfterSeconds?: number;
  severity?: ErrorSeverity;
  cause?: unknown;
}

export class IngestionError extends Error {
  public readonly code: IngestionErrorCode;
  public readonly sourceId: string;
  public readonly statusCode?: number;
  public readonly retryable: boolean;
  public readonly retryAfterSeconds?: number;
  public readonly severity: ErrorSeverity;

  constructor(options: IngestionErrorOptions) {
    super(options.message);
    this.name = 'IngestionError';
    this.code = options.code;
    this.sourceId = options.sourceId;
    this.statusCode = options.statusCode;
    this.retryable = options.retryable ?? false;
    this.retryAfterSeconds = options.retryAfterSeconds;
    this.severity = options.severity ?? 'medium';

    if (options.cause) {
      this.cause = options.cause;
    }

    Object.setPrototypeOf(this, IngestionError.prototype);
  }
}
