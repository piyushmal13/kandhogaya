/**
 * iFXTrades OS — Security & Sanitization Unit Tests
 * Location: /ifx-os/website/__tests__/securitySanitization.test.ts
 */

import { describe, it, expect } from 'vitest';
import { assertNoInternalLeakage } from '../contracts/types';

describe('Security & Sanitization Guardrails (Phase 7 Compliant)', () => {
  it('passes clean website read payloads with zero internal metadata', () => {
    const cleanPayload = {
      headline: 'Fed Holds Rates; Signals Data Dependence',
      impact_score: 92,
      sources: [
        { name: 'Federal Reserve', url: 'https://www.federalreserve.gov' }
      ],
      scenarios: [
        { condition: 'If inflation prints higher', direction: 'HAWKISH' }
      ]
    };

    expect(() => assertNoInternalLeakage(cleanPayload)).not.toThrow();
  });

  it('rejects payloads containing raw AI prompts', () => {
    const dirtyPayload = {
      headline: 'Fed Statement',
      internal_prompt: 'System: You are an expert financial analyst. Please summarize...',
      impact_score: 80
    };

    expect(() => assertNoInternalLeakage(dirtyPayload)).toThrow(/Forbidden internal key "internal_prompt"/);
  });

  it('rejects payloads containing Gemini provider model references', () => {
    const dirtyPayload = {
      headline: 'ECB Rate Decision',
      metadata: {
        gemini_version: 'gemini-2.5-flash-thinking',
        tokens_used: 1200
      }
    };

    expect(() => assertNoInternalLeakage(dirtyPayload)).toThrow(/Forbidden internal key "gemini_version"/);
  });

  it('rejects payloads containing API keys or credential fragments', () => {
    const dirtyPayload = {
      headline: 'US CPI Release',
      config: {
        api_key: 'AIzaSyD-sample-gemini-key',
        endpoint: 'https://generativelanguage.googleapis.com'
      }
    };

    expect(() => assertNoInternalLeakage(dirtyPayload)).toThrow(/Forbidden internal key "api_key"/);
  });

  it('rejects payloads containing service-role database keys', () => {
    const dirtyPayload = {
      data: {
        items: [
          { id: '1', service_role_key: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9' }
        ]
      }
    };

    expect(() => assertNoInternalLeakage(dirtyPayload)).toThrow(/Forbidden internal key "service_role_key"/);
  });

  it('rejects payloads containing quality gate diagnostic logs', () => {
    const dirtyPayload = {
      headline: 'BoJ Yield Curve Control Update',
      quality_gates: {
        passed: true,
        reasoning_score: 0.95
      }
    };

    expect(() => assertNoInternalLeakage(dirtyPayload)).toThrow(/Forbidden internal key "quality_gates"/);
  });
});
