/**
 * iFXTrades OS — Deterministic Quantitative Impact Scoring Engine
 * Location: /ifx-os/engine/scoring/scoringEngine.ts
 */

import { ScoringInput, ScoringResult, ScoringWeights } from './types';

export const SCORING_VERSION_V1 = 'v1.0.0';

/**
 * Immutable weights for scoring version v1.0.0.
 * Sum = 0.20 + 0.20 + 0.15 + 0.15 + 0.15 + 0.15 = 1.00
 */
export const WEIGHTS_V1: Readonly<ScoringWeights> = Object.freeze({
  Ws: 0.20, // Source confidence weight
  Wm: 0.20, // Market relevance weight (currency tier)
  Wc: 0.15, // Currency breadth / FX liquidity impact
  Wu: 0.15, // Surprise factor (actual vs forecast deviation)
  Wb: 0.15, // Central bank policy importance
  Wx: 0.15  // Cross-market asset correlation
});

export class DeterministicScoringEngine {
  public readonly version = SCORING_VERSION_V1;
  public readonly weights = WEIGHTS_V1;

  /**
   * Calculate deterministic impact score adhering to Phase 2 contract formula.
   */
  public calculateScore(eventId: string, input: ScoringInput): ScoringResult {
    // 1. Source Confidence (0.00 to 1.00)
    let sourceConfidence = input.source_confidence;
    if (sourceConfidence === undefined) {
      if (input.source_tier === 1) sourceConfidence = 1.00;
      else if (input.source_tier === 2) sourceConfidence = 0.85;
      else if (input.source_tier === 3) sourceConfidence = 0.60;
      else sourceConfidence = 0.70;
    }
    sourceConfidence = clamp01(sourceConfidence);

    // 2. Market Relevance (0.00 to 1.00)
    // USD = 1.00, EUR = 0.95, GBP/JPY = 0.85, AUD/CAD/CHF/NZD = 0.75, Emerging = 0.50
    let marketRelevance = 0.50;
    const cur = (input.primary_currency || 'USD').toUpperCase();
    if (cur === 'USD') marketRelevance = 1.00;
    else if (cur === 'EUR') marketRelevance = 0.95;
    else if (cur === 'GBP' || cur === 'JPY') marketRelevance = 0.85;
    else if (['AUD', 'CAD', 'CHF', 'NZD'].includes(cur)) marketRelevance = 0.75;
    else if (['CNY', 'INR'].includes(cur)) marketRelevance = 0.60;
    marketRelevance = clamp01(marketRelevance);

    // 3. Currency Relevance (0.00 to 1.00)
    // Breadth of impacted currencies
    const currencyCount = (input.currencies && input.currencies.length > 0) ? input.currencies.length : 1;
    let currencyRelevance = 0.50;
    if (currencyCount >= 4) currencyRelevance = 1.00;
    else if (currencyCount === 3) currencyRelevance = 0.85;
    else if (currencyCount === 2) currencyRelevance = 0.70;
    else currencyRelevance = 0.55;
    currencyRelevance = clamp01(currencyRelevance);

    // 4. Surprise Factor (0.00 to 1.00)
    let surpriseFactor = 0.20; // Default baseline surprise
    if (typeof input.actual === 'number' && typeof input.forecast === 'number') {
      const diff = Math.abs(input.actual - input.forecast);
      const denom = Math.abs(input.forecast) > 0 ? Math.abs(input.forecast) : 1;
      const pctDiff = diff / denom;
      if (pctDiff === 0) surpriseFactor = 0.10; // Exactly on consensus
      else if (pctDiff < 0.10) surpriseFactor = 0.40; // Slight deviation
      else if (pctDiff < 0.25) surpriseFactor = 0.70; // Notable surprise
      else surpriseFactor = 1.00; // Major shock
    } else if (input.event_type === 'interest_rate' && typeof input.actual === 'number' && typeof input.previous === 'number') {
      if (input.actual !== input.previous) surpriseFactor = 0.90; // Rate hike or cut
      else surpriseFactor = 0.20; // Rate hold
    }
    surpriseFactor = clamp01(surpriseFactor);

    // 5. Central Bank Factor (0.00 to 1.00)
    let centralBankFactor = 0.20;
    const cat = (input.category || '').toLowerCase();
    const evtType = (input.event_type || '').toLowerCase();
    if (cat === 'central_bank') {
      if (evtType === 'interest_rate' || evtType === 'monetary_policy') centralBankFactor = 1.00;
      else if (evtType === 'central_bank_statement' || evtType === 'central_bank_minutes') centralBankFactor = 0.80;
      else if (evtType === 'central_bank_speech') centralBankFactor = 0.60;
      else centralBankFactor = 0.70;
    } else if (['cpi', 'nfp', 'gdp'].includes(evtType)) {
      centralBankFactor = 0.70; // Direct input to central bank mandates
    }
    centralBankFactor = clamp01(centralBankFactor);

    // 6. Cross-Market Factor (0.00 to 1.00)
    // Multi-asset correlation (equities, bonds, gold, oil)
    const assetCount = (input.assets && input.assets.length > 0) ? input.assets.length : 1;
    let crossMarketFactor = 0.40;
    if (assetCount >= 3) crossMarketFactor = 0.95;
    else if (assetCount === 2) crossMarketFactor = 0.75;
    else crossMarketFactor = 0.50;
    crossMarketFactor = clamp01(crossMarketFactor);

    // Composite Calculation using v1.0.0 weights
    const compositeRaw = (
      this.weights.Ws * sourceConfidence +
      this.weights.Wm * marketRelevance +
      this.weights.Wc * currencyRelevance +
      this.weights.Wu * surpriseFactor +
      this.weights.Wb * centralBankFactor +
      this.weights.Wx * crossMarketFactor
    ) * 10.0;

    // Clamp between 1.0 and 10.0
    const impactScore = Number(Math.min(10.0, Math.max(1.0, compositeRaw)).toFixed(1));

    // Impact Bracket
    let bracket: ScoringResult['bracket'] = 'MODERATE';
    if (impactScore >= 9.0) bracket = 'EXCEPTIONAL';
    else if (impactScore >= 8.0) bracket = 'VERY_HIGH';
    else if (impactScore >= 6.0) bracket = 'HIGH';
    else if (impactScore >= 4.0) bracket = 'MODERATE';
    else bracket = 'LOW';

    const calculationNotes = `Score ${impactScore}/10.0 computed via ${this.version}. Components: [SrcConf: ${sourceConfidence.toFixed(2)}, MktRel: ${marketRelevance.toFixed(2)}, CurrRel: ${currencyRelevance.toFixed(2)}, Surprise: ${surpriseFactor.toFixed(2)}, CBFactor: ${centralBankFactor.toFixed(2)}, CrossMkt: ${crossMarketFactor.toFixed(2)}]`;

    return {
      id: generateDeterministicId(eventId, this.version),
      event_id: eventId,
      impact_score: impactScore,
      source_confidence: Number(sourceConfidence.toFixed(2)),
      market_relevance: Number(marketRelevance.toFixed(2)),
      currency_relevance: Number(currencyRelevance.toFixed(2)),
      surprise_factor: Number(surpriseFactor.toFixed(2)),
      central_bank_factor: Number(centralBankFactor.toFixed(2)),
      cross_market_factor: Number(crossMarketFactor.toFixed(2)),
      scoring_version: this.version,
      calculation_notes: calculationNotes,
      bracket,
      weights_used: this.weights,
      created_at: new Date().toISOString()
    };
  }
}

function clamp01(val: number): number {
  if (isNaN(val)) return 0.00;
  return Math.min(1.0, Math.max(0.0, val));
}

function generateDeterministicId(eventId: string, version: string): string {
  // Use eventId if valid UUID, or create stable identifier
  return eventId;
}

export const deterministicScoringEngine = new DeterministicScoringEngine();
