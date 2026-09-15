/**
 * iFXTrades OS — Deterministic Economic Fact Extractor
 * Location: /ifx-os/engine/economics/extractor.ts
 */

import {
  EconomicExtractionInput,
  EconomicExtractionResult,
  ExtractedEconomicFact
} from './types';

export class DeterministicEconomicExtractor {
  /**
   * Parse numerical data points and extract macroeconomic release figures.
   */
  public extract(input: EconomicExtractionInput): EconomicExtractionResult {
    const headline = input.headline || '';
    const rawExcerpt = input.raw_excerpt || '';
    const textToScan = `${headline}. ${rawExcerpt}`;
    const timestamp = input.published_at || new Date().toISOString();

    const facts: ExtractedEconomicFact[] = [];
    const notes: string[] = [];

    let detectedActual: number | string | undefined;
    let detectedForecast: number | string | undefined;
    let detectedPrevious: number | string | undefined;
    let detectedRevisedPrevious: number | string | undefined;
    let detectedUnit: string | undefined;
    let primaryMetric: string | undefined;

    // --- 1. Identify Revision Language First ---
    // Example: "prior revised to 159k from 142k" or "revised up to 3.2% from 3.0%"
    const revisionRegex1 = /\brevised\s+(?:up|down)?\s*to\s*([+-]?\d+(?:\.\d+)?)\s*(%|k|M|B|points)?\s*from\s*([+-]?\d+(?:\.\d+)?)\s*(%|k|M|B|points)?/i;
    const revisionRegex2 = /\brevised\s+(?:up|down)?\s*from\s*([+-]?\d+(?:\.\d+)?)\s*(%|k|M|B|points)?\s*to\s*([+-]?\d+(?:\.\d+)?)\s*(%|k|M|B|points)?/i;

    const revMatch1 = revisionRegex1.exec(textToScan);
    if (revMatch1) {
      detectedRevisedPrevious = parseFloat(revMatch1[1]);
      detectedPrevious = parseFloat(revMatch1[3]);
      detectedUnit = revMatch1[2] || revMatch1[4] || detectedUnit;
      notes.push(`Extracted revision: previous ${detectedPrevious}, revised to ${detectedRevisedPrevious}`);
    } else {
      const revMatch2 = revisionRegex2.exec(textToScan);
      if (revMatch2) {
        detectedPrevious = parseFloat(revMatch2[1]);
        detectedRevisedPrevious = parseFloat(revMatch2[3]);
        detectedUnit = revMatch2[2] || revMatch2[4] || detectedUnit;
        notes.push(`Extracted revision: previous ${detectedPrevious}, revised to ${detectedRevisedPrevious}`);
      }
    }

    // --- 2. Check for Explicit Wire Release Patterns (Actual vs Forecast / Prior) ---
    // Pattern A: "Actual 3.1% vs 3.0% forecast, prior 2.9%" or "Actual: 254K vs 150K expected"
    const explicitActualRegex = /\b(?:actual|reported)[\s:]+([+-]?\d+(?:\.\d+)?)\s*(%|k|M|B|points)?/i;
    const explicitForecastRegex = /\b(?:forecast|expected|consensus|est\.?|exp\.?|vs)[\s:]+([+-]?\d+(?:\.\d+)?)\s*(%|k|M|B|points)?/i;
    const explicitPriorRegex = /\b(?:previous|prior)[\s:]+([+-]?\d+(?:\.\d+)?)\s*(%|k|M|B|points)?/i;

    const actMatch = explicitActualRegex.exec(textToScan);
    if (actMatch) {
      detectedActual = parseFloat(actMatch[1]);
      if (actMatch[2]) detectedUnit = actMatch[2];
      notes.push(`Found explicit actual tag: ${detectedActual}${detectedUnit || ''}`);
    }

    const fcastMatch = explicitForecastRegex.exec(textToScan);
    if (fcastMatch) {
      detectedForecast = parseFloat(fcastMatch[1]);
      if (fcastMatch[2] && !detectedUnit) detectedUnit = fcastMatch[2];
      notes.push(`Found explicit forecast tag: ${detectedForecast}${fcastMatch[2] || ''}`);
    }

    const priorMatch = explicitPriorRegex.exec(textToScan);
    if (priorMatch && detectedPrevious === undefined) {
      detectedPrevious = parseFloat(priorMatch[1]);
      if (priorMatch[2] && !detectedUnit) detectedUnit = priorMatch[2];
      notes.push(`Found explicit prior tag: ${detectedPrevious}${priorMatch[2] || ''}`);
    }

    // Pattern B: Structured parenthetical print: "came in at 3.2% (expected 3.0%, prior 2.9%)"
    if (detectedActual === undefined) {
      const parentheticalPrint = /(?:came in at|rose by|fell by|printed at|hit|increased by|slowed to)\s+([+-]?\d+(?:\.\d+)?)\s*(%|k|M|B|points)?\s*\((?:exp(?:ected)?\.?|forecast)[\s:]*([+-]?\d+(?:\.\d+)?)\s*(%|k|M|B|points)?(?:[,\s]+(?:prior|prev)[\s:]*([+-]?\d+(?:\.\d+)?)\s*(%|k|M|B|points)?)?\)/i;
      const parenMatch = parentheticalPrint.exec(textToScan);
      if (parenMatch) {
        detectedActual = parseFloat(parenMatch[1]);
        detectedUnit = parenMatch[2] || detectedUnit;
        if (parenMatch[3]) detectedForecast = parseFloat(parenMatch[3]);
        if (parenMatch[5] && detectedPrevious === undefined) detectedPrevious = parseFloat(parenMatch[5]);
        notes.push('Extracted parenthetical print format');
      }
    }

    // Pattern C: Inline "X% [YoY] vs Y% expected"
    if (detectedActual === undefined) {
      const inlineVsPattern = /([+-]?\d+(?:\.\d+)?)\s*(%|k|M|B|points)?\s*(?:YoY|MoM|y\/y|m\/m|annualized|[a-zA-Z/]+)?\s+(?:vs\.?|versus)\s+([+-]?\d+(?:\.\d+)?)\s*(%|k|M|B|points)?\s*(?:exp(?:ected)?|forecast|consensus)/i;
      const vsMatch = inlineVsPattern.exec(textToScan);
      if (vsMatch) {
        detectedActual = parseFloat(vsMatch[1]);
        detectedUnit = vsMatch[2] || vsMatch[4] || detectedUnit;
        if (detectedForecast === undefined) {
          detectedForecast = parseFloat(vsMatch[3]);
        }
        notes.push('Extracted inline vs comparison format');
      }
    }

    // Pattern D: Central bank rate level: "holds policy rate at 5.25%-5.50%" or "maintains rate at 5.50%"
    if (detectedActual === undefined) {
      const rateRangePattern = /\b(?:holds?|maintains?|sets?|rates?\s+at)\s+(?:policy\s+rate\s+at\s+)?([+-]?\d+(?:\.\d+)?)(?:%-|\s*to\s*|\s*-\s*)([+-]?\d+(?:\.\d+)?)\s*(%)/i;
      const rateSinglePattern = /\b(?:holds?|maintains?|sets?|rates?\s+at)\s+(?:policy\s+rate\s+at\s+)?([+-]?\d+(?:\.\d+)?)\s*(%)/i;

      const rateRangeMatch = rateRangePattern.exec(textToScan);
      if (rateRangeMatch) {
        // Upper bound represents the benchmark ceiling
        detectedActual = parseFloat(rateRangeMatch[2]);
        detectedPrevious = parseFloat(rateRangeRangePrevious(rateRangeMatch[2], textToScan) ?? rateRangeMatch[2]);
        detectedUnit = '%';
        primaryMetric = 'Policy Rate (Upper Bound)';
        notes.push(`Extracted central bank policy rate range upper bound: ${detectedActual}%`);
      } else {
        const rateSingleMatch = rateSinglePattern.exec(textToScan);
        if (rateSingleMatch) {
          detectedActual = parseFloat(rateSingleMatch[1]);
          detectedUnit = '%';
          primaryMetric = 'Policy Rate';
          notes.push(`Extracted single rate policy: ${detectedActual}%`);
        }
      }
    }

    // --- 3. Safety Guard Against Ambiguous Prose ---
    // If a number appears inside purely speculative commentary like "markets expect 3.1%" or "traders price in 25bps",
    // do NOT treat it as an official release print!
    const isPureCommentary = /\b(?:markets\s+expect|analysts\s+speculate|traders\s+anticipate|likely\s+to\s+see|projected\s+to\s+be)\b/i.test(textToScan);
    if (isPureCommentary && !actMatch && detectedActual !== undefined) {
      // Check if actual was incorrectly extracted from pure speculation
      const speculativeNumberMatch = /\b(?:markets\s+expect|analysts\s+speculate|anticipate)\s+[^.]+?([+-]?\d+(?:\.\d+)?)\s*(%)/i.exec(textToScan);
      if (speculativeNumberMatch && parseFloat(speculativeNumberMatch[1]) === detectedActual) {
        notes.push(`Discarded actual value ${detectedActual} because it appeared in speculative prose: "${speculativeNumberMatch[0]}"`);
        detectedActual = undefined;
      }
    }

    // Detect Primary Metric Name
    if (!primaryMetric) {
      if (/\bcpi\b|consumer\s+price\s+index/i.test(textToScan)) primaryMetric = 'Consumer Price Index (CPI)';
      else if (/\bppi\b|producer\s+price\s+index/i.test(textToScan)) primaryMetric = 'Producer Price Index (PPI)';
      else if (/\bgdp\b|gross\s+domestic\s+product/i.test(textToScan)) primaryMetric = 'Gross Domestic Product (GDP)';
      else if (/\bnfp\b|non-?farm\s+payrolls?/i.test(textToScan)) primaryMetric = 'Non-Farm Payrolls (NFP)';
      else if (/\bunemployment\s+rate/i.test(textToScan)) primaryMetric = 'Unemployment Rate';
      else if (/\bretail\s+sales/i.test(textToScan)) primaryMetric = 'Retail Sales';
      else if (/\bpmi\b/i.test(textToScan)) primaryMetric = 'Purchasing Managers Index (PMI)';
      else if (/\bpolicy\s+rate|interest\s+rate/i.test(textToScan)) primaryMetric = 'Benchmark Interest Rate';
    }

    // Build VerifiedFact record
    const hasData = detectedActual !== undefined || detectedForecast !== undefined || detectedPrevious !== undefined || detectedRevisedPrevious !== undefined;

    if (hasData && primaryMetric) {
      facts.push({
        metric: primaryMetric,
        actual: detectedActual,
        forecast: detectedForecast,
        previous: detectedPrevious,
        revised_previous: detectedRevisedPrevious,
        unit: detectedUnit,
        timestamp,
        is_verified_print: detectedActual !== undefined,
        raw_snippet: headline.slice(0, 150)
      });
    }

    let status: 'released' | 'scheduled' | 'revised' | 'unresolved' = 'unresolved';
    if (detectedRevisedPrevious !== undefined) {
      status = 'revised';
    } else if (detectedActual !== undefined) {
      status = 'released';
    } else if (detectedForecast !== undefined) {
      status = 'scheduled';
    }

    return {
      has_economic_data: hasData,
      facts,
      primary_metric: primaryMetric,
      actual: detectedActual,
      forecast: detectedForecast,
      previous: detectedPrevious,
      revised_previous: detectedRevisedPrevious,
      unit: detectedUnit,
      country: input.country,
      currency: input.currency,
      status,
      extraction_notes: notes
    };
  }
}

function rateRangeRangePrevious(currentVal: string, text: string): string | undefined {
  // Check if text mentions previous rate level
  const prevMatch = /\b(?:prior|previously)\s+at\s+([+-]?\d+(?:\.\d+)?)/i.exec(text);
  return prevMatch ? prevMatch[1] : undefined;
}

export const deterministicEconomicExtractor = new DeterministicEconomicExtractor();
