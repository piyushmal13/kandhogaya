/**
 * iFXTrades OS — Ingestion Structured Logger
 * Location: /ifx-os/engine/logging/index.ts
 */

export interface LogMetadata {
  sourceId?: string;
  httpStatus?: number;
  durationMs?: number;
  itemCount?: number;
  checksum?: string;
  errorCode?: string;
  [key: string]: unknown;
}

const REDACTED_KEYS = new Set([
  'authorization',
  'cookie',
  'token',
  'secret',
  'apikey',
  'password',
  'key'
]);

function sanitize(value: unknown): unknown {
  if (!value || typeof value !== 'object') return value;

  if (Array.isArray(value)) {
    return value.map(sanitize);
  }

  const sanitizedObj: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
    if (REDACTED_KEYS.has(k.toLowerCase())) {
      sanitizedObj[k] = '[REDACTED]';
    } else if (typeof v === 'object' && v !== null) {
      sanitizedObj[k] = sanitize(v);
    } else {
      sanitizedObj[k] = v;
    }
  }
  return sanitizedObj;
}

export const logger = {
  info: (message: string, meta?: LogMetadata): void => {
    const safeMeta = meta ? sanitize(meta) : undefined;
    const timestamp = new Date().toISOString();
    if (process.env.NODE_ENV !== 'test') {
      console.log(`[IFX-OS INFO ${timestamp}] ${message}`, safeMeta ? JSON.stringify(safeMeta) : '');
    }
  },

  warn: (message: string, meta?: LogMetadata): void => {
    const safeMeta = meta ? sanitize(meta) : undefined;
    const timestamp = new Date().toISOString();
    if (process.env.NODE_ENV !== 'test') {
      console.warn(`[IFX-OS WARN ${timestamp}] ${message}`, safeMeta ? JSON.stringify(safeMeta) : '');
    }
  },

  error: (message: string, meta?: LogMetadata): void => {
    const safeMeta = meta ? sanitize(meta) : undefined;
    const timestamp = new Date().toISOString();
    if (process.env.NODE_ENV !== 'test') {
      console.error(`[IFX-OS ERROR ${timestamp}] ${message}`, safeMeta ? JSON.stringify(safeMeta) : '');
    }
  },

  debug: (message: string, meta?: LogMetadata): void => {
    if (process.env.DEBUG || process.env.IFX_DEBUG) {
      const safeMeta = meta ? sanitize(meta) : undefined;
      const timestamp = new Date().toISOString();
      console.debug(`[IFX-OS DEBUG ${timestamp}] ${message}`, safeMeta ? JSON.stringify(safeMeta) : '');
    }
  }
};
