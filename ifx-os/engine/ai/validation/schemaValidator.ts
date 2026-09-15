/**
 * iFXTrades OS — Schema Validation Layer
 * Location: /ifx-os/engine/ai/validation/schemaValidator.ts
 * 
 * Validates raw AI model outputs against strict Zod research schema.
 */

import { RawModelResearchPayload, zRawModelResearchPayload } from '../../../contracts/intelligence';

export interface SchemaValidationResult {
  valid: boolean;
  data?: RawModelResearchPayload;
  errors: string[];
}

export function validateResearchSchema(payload: unknown): SchemaValidationResult {
  if (!payload || typeof payload !== 'object') {
    return {
      valid: false,
      errors: ['AI_SCHEMA_ERROR: Payload is null or not an object.']
    };
  }

  const result = zRawModelResearchPayload.safeParse(payload);
  if (!result.success) {
    const issues = result.error.issues || (result.error as any).errors || [];
    const formattedErrors = issues.map((err: any) => {
      const path = err.path && Array.isArray(err.path) ? err.path.join('.') : '';
      return `AI_SCHEMA_ERROR at "${path}": ${err.message}`;
    });
    return {
      valid: false,
      errors: formattedErrors
    };
  }

  return {
    valid: true,
    data: result.data,
    errors: []
  };
}
