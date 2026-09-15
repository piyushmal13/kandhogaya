/**
 * iFXTrades OS — Deterministic Event Classifier
 * Location: /ifx-os/engine/classify/classifier.ts
 */

import { EventType, EventCategory } from '../../contracts/events';
import {
  ClassificationInput,
  ClassificationResult,
  ClassificationEvidence
} from './types';
import {
  SUPPORTED_CURRENCIES,
  COUNTRY_TO_CURRENCY,
  CENTRAL_BANKS,
  ASSET_CLASSES,
  INSTRUMENT_PATTERNS,
  INDICATOR_RULES,
  IndicatorRule
} from './dictionaries';

export class DeterministicClassifier {
  /**
   * Classify an incoming normalized intake item deterministically.
   */
  public classify(input: ClassificationInput): ClassificationResult {
    const evidence: ClassificationEvidence[] = [];
    const headline = input.headline || '';
    const rawExcerpt = input.raw_excerpt || '';
    const sourceName = input.source_name || '';
    const fullText = `${headline} ${rawExcerpt}`.toLowerCase();
    const headlineLower = headline.toLowerCase();

    // 1. Detect Central Banks
    let detectedCentralBank: (typeof CENTRAL_BANKS)[0] | undefined;
    for (const cb of CENTRAL_BANKS) {
      for (const alias of cb.aliases) {
        if (headlineLower.includes(alias) || sourceName.toLowerCase().includes(alias)) {
          detectedCentralBank = cb;
          evidence.push({
            rule: 'central_bank_detection',
            matchedTerm: alias,
            field: headlineLower.includes(alias) ? 'headline' : 'source_name',
            weight: 0.95
          });
          break;
        }
      }
      if (detectedCentralBank) break;
    }

    // 2. Detect Event Type & Category
    let detectedType: EventType = 'general_macro';
    let detectedCategory: EventCategory = 'macro';
    let highestPriority = -1;

    // Check hint first if provided
    if (input.event_type_hint) {
      const hint = input.event_type_hint.toLowerCase();
      for (const rule of INDICATOR_RULES) {
        if (rule.type.toLowerCase() === hint) {
          detectedType = rule.type;
          detectedCategory = rule.category;
          highestPriority = rule.priority;
          evidence.push({
            rule: 'intake_event_type_hint',
            matchedTerm: hint,
            field: 'hints',
            weight: 0.8
          });
          break;
        }
      }
    }

    // Check headline first (higher significance)
    for (const rule of INDICATOR_RULES) {
      for (const pat of rule.patterns) {
        if (pat.test(headline)) {
          if (rule.priority > highestPriority) {
            detectedType = rule.type;
            detectedCategory = rule.category;
            highestPriority = rule.priority;
            evidence.push({
              rule: `indicator_rule_${rule.type}`,
              matchedTerm: pat.source,
              field: 'headline',
              weight: 0.9
            });
          }
          break;
        }
      }
    }

    // Fall back to excerpt if still default
    if (highestPriority < 0 && rawExcerpt) {
      for (const rule of INDICATOR_RULES) {
        for (const pat of rule.patterns) {
          if (pat.test(rawExcerpt)) {
            if (rule.priority > highestPriority) {
              detectedType = rule.type;
              detectedCategory = rule.category;
              highestPriority = rule.priority;
              evidence.push({
                rule: `indicator_rule_${rule.type}_excerpt`,
                matchedTerm: pat.source,
                field: 'raw_excerpt',
                weight: 0.7
              });
            }
            break;
          }
        }
      }
    }

    // If a central bank was explicitly detected, ensure category is 'central_bank' where appropriate
    if (detectedCentralBank && (detectedType === 'interest_rate' || detectedType === 'central_bank_speech' || detectedType === 'central_bank_statement' || detectedType === 'central_bank_minutes')) {
      detectedCategory = 'central_bank';
    }

    // 3. Detect Country & Direct vs Related Currencies
    const directCurrencies = new Set<string>();
    const relatedCurrencies = new Set<string>();
    let primaryCountry: string | undefined;

    // If central bank matched, its country/currency is unconditionally primary and direct
    if (detectedCentralBank) {
      primaryCountry = detectedCentralBank.country;
      directCurrencies.add(detectedCentralBank.currency);
    }

    // Evaluate Country Hints
    if (input.country_hints && input.country_hints.length > 0) {
      for (const ch of input.country_hints) {
        const upper = ch.toUpperCase();
        if (COUNTRY_TO_CURRENCY[upper]) {
          if (!primaryCountry) primaryCountry = upper;
          directCurrencies.add(COUNTRY_TO_CURRENCY[upper].currency);
          evidence.push({
            rule: 'country_hint_mapping',
            matchedTerm: ch,
            field: 'hints',
            weight: 0.85
          });
        }
      }
    }

    // Evaluate Currency Hints
    if (input.currency_hints && input.currency_hints.length > 0) {
      for (const cur of input.currency_hints) {
        const upper = cur.toUpperCase();
        if (SUPPORTED_CURRENCIES[upper]) {
          if (directCurrencies.size === 0) {
            directCurrencies.add(upper);
          } else if (!directCurrencies.has(upper)) {
            relatedCurrencies.add(upper);
          }
        }
      }
    }

    // Scan Text for Currencies
    for (const [currCode, aliases] of Object.entries(SUPPORTED_CURRENCIES)) {
      for (const alias of aliases) {
        const regex = new RegExp(`\\b${alias}\\b`, 'i');
        if (regex.test(headline)) {
          evidence.push({
            rule: 'currency_headline_match',
            matchedTerm: alias,
            field: 'headline',
            weight: 0.85
          });
          if (directCurrencies.size === 0) {
            directCurrencies.add(currCode);
          } else if (!directCurrencies.has(currCode)) {
            relatedCurrencies.add(currCode);
          }
          break;
        } else if (regex.test(rawExcerpt)) {
          if (!directCurrencies.has(currCode) && !relatedCurrencies.has(currCode)) {
            relatedCurrencies.add(currCode);
            evidence.push({
              rule: 'currency_excerpt_match',
              matchedTerm: alias,
              field: 'raw_excerpt',
              weight: 0.6
            });
          }
          break;
        }
      }
    }

    // Map primary currency and primary country fallback
    const directArray = Array.from(directCurrencies);
    const relatedArray = Array.from(relatedCurrencies).filter(c => !directCurrencies.has(c));
    const allCurrencies = [...directArray, ...relatedArray];
    const primaryCurrency = directArray[0] || allCurrencies[0];

    if (!primaryCountry && primaryCurrency) {
      for (const [cCode, mapping] of Object.entries(COUNTRY_TO_CURRENCY)) {
        if (mapping.currency === primaryCurrency) {
          primaryCountry = cCode;
          break;
        }
      }
    }

    // 4. Asset Class Detection
    const detectedAssets = new Set<string>();
    for (const [assetName, keywords] of Object.entries(ASSET_CLASSES)) {
      for (const kw of keywords) {
        const reg = new RegExp(`\\b${kw}\\b`, 'i');
        if (reg.test(headline)) {
          detectedAssets.add(assetName);
          evidence.push({
            rule: 'asset_headline_match',
            matchedTerm: kw,
            field: 'headline',
            weight: 0.8
          });
          break;
        } else if (reg.test(rawExcerpt)) {
          detectedAssets.add(assetName);
          evidence.push({
            rule: 'asset_excerpt_match',
            matchedTerm: kw,
            field: 'raw_excerpt',
            weight: 0.6
          });
          break;
        }
      }
    }

    if (input.asset_hints && input.asset_hints.length > 0) {
      for (const ah of input.asset_hints) {
        detectedAssets.add(ah.toLowerCase());
      }
    }

    // If macroeconomic interest rate or central bank, add fixed_income and forex if not present
    if (detectedCategory === 'central_bank' || detectedType === 'interest_rate' || detectedType === 'cpi') {
      detectedAssets.add('forex');
      detectedAssets.add('fixed_income');
    }

    const assetsArray = Array.from(detectedAssets);
    const primaryAsset = assetsArray[0] || (detectedCategory === 'forex' ? 'forex' : 'macro');

    // 5. Instrument Detection (STRICT EVIDENCE-BASED)
    // Never assume a pair like EURUSD exists merely because EUR and USD appear independently.
    const detectedInstruments = new Set<string>();
    for (const inst of INSTRUMENT_PATTERNS) {
      for (const pat of inst.patterns) {
        if (pat.test(headline)) {
          detectedInstruments.add(inst.pair);
          evidence.push({
            rule: 'instrument_headline_match',
            matchedTerm: pat.source,
            field: 'headline',
            weight: 0.95
          });
          break;
        } else if (pat.test(rawExcerpt)) {
          detectedInstruments.add(inst.pair);
          evidence.push({
            rule: 'instrument_excerpt_match',
            matchedTerm: pat.source,
            field: 'raw_excerpt',
            weight: 0.8
          });
          break;
        }
      }
    }

    const instrumentsArray = Array.from(detectedInstruments);
    const primaryInstrument = instrumentsArray[0];

    // 6. Deterministic Confidence Score
    let confidence = 0.50;
    if (detectedCentralBank) confidence += 0.20;
    if (highestPriority > 80) confidence += 0.15;
    if (directArray.length > 0) confidence += 0.10;
    if (instrumentsArray.length > 0) confidence += 0.05;
    confidence = Math.min(1.0, Math.max(0.50, Number(confidence.toFixed(2))));

    const explanation = `Classified as ${detectedType} (${detectedCategory}) with primary currency ${primaryCurrency || 'N/A'}. Detected ${evidence.length} deterministic evidence cues.`;

    return {
      event_type: detectedType,
      category: detectedCategory,
      country: primaryCountry,
      currency: primaryCurrency,
      currencies: allCurrencies,
      direct_currencies: directArray,
      related_currencies: relatedArray,
      asset: primaryAsset,
      assets: assetsArray,
      instrument: primaryInstrument,
      instruments: instrumentsArray,
      confidence,
      evidence,
      explanation
    };
  }
}

export const deterministicClassifier = new DeterministicClassifier();
