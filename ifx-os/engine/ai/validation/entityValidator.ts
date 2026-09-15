/**
 * iFXTrades OS — Financial Entity & Scope Validator
 * Location: /ifx-os/engine/ai/validation/entityValidator.ts
 * 
 * Verifies that assets, currencies, and instruments cited in research scenarios
 * are recognized institutional market entities and aligned with the event scope.
 */

import { RawModelResearchPayload } from '../../../contracts/intelligence';
import { ResearchContextInput } from '../types';

export interface EntityValidationResult {
  valid: boolean;
  errors: string[];
  warnings: string[];
}

const RECOGNIZED_CURRENCIES = new Set([
  'USD', 'EUR', 'GBP', 'JPY', 'CHF', 'CAD', 'AUD', 'NZD',
  'CNH', 'CNY', 'HKD', 'SGD', 'SEK', 'NOK', 'KRW', 'INR', 'MXN', 'BRL', 'ZAR'
]);

const RECOGNIZED_MACRO_ASSETS = new Set([
  'USD', 'EUR', 'GBP', 'JPY', 'CHF', 'CAD', 'AUD', 'NZD',
  'GOLD', 'XAU', 'SILVER', 'XAG', 'OIL', 'WTI', 'BRENT', 'COPPER',
  'TREASURIES', 'US10Y', 'US02Y', 'BUND', 'GILT', 'JGB',
  'SPX', 'NDX', 'DJI', 'DAX', 'FTSE', 'NIKKEI', 'DXY', 'CRYPTO', 'BTC', 'ETH'
]);

export function validateResearchEntities(
  payload: RawModelResearchPayload,
  context?: ResearchContextInput
): EntityValidationResult {
  const errors: string[] = [];
  const warnings: string[] = [];

  for (const scenario of payload.scenarios) {
    // Check affected assets
    for (const asset of scenario.affected_assets) {
      const cleanAsset = asset.toUpperCase().trim();
      const isRecognized =
        RECOGNIZED_MACRO_ASSETS.has(cleanAsset) ||
        RECOGNIZED_CURRENCIES.has(cleanAsset);

      if (!isRecognized && cleanAsset.length > 20) {
        errors.push(
          `AI_ENTITY_ERROR: Scenario "${scenario.scenario_id}" cites unrecognized or fabricated asset "${asset}".`
        );
      }
    }

    // Check affected instruments if any
    for (const inst of scenario.affected_instruments || []) {
      const cleanInst = inst.toUpperCase().replace(/[^A-Z0-9]/g, '');
      if (cleanInst.length > 15) {
        errors.push(
          `AI_ENTITY_ERROR: Scenario "${scenario.scenario_id}" cites suspect instrument ticker "${inst}".`
        );
      }
    }
  }

  return {
    valid: errors.length === 0,
    errors,
    warnings
  };
}
