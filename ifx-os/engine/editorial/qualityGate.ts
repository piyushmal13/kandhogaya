/**
 * iFXTrades OS — Editorial Quality Gate & Compliance Evaluator
 * Location: /ifx-os/engine/editorial/qualityGate.ts
 * 
 * Enforces end-to-end editorial verification across the Canonical Editorial Object
 * and all derived channel variants.
 */

import {
  CanonicalEditorialObject,
  ChannelVariant,
  EditorialChannel,
  zCanonicalEditorialObject,
  zChannelVariant
} from '../../contracts/editorial';
import { validateHeadline } from './policy/headlineValidator';
import { scanForProhibitedLanguage } from './policy/prohibitedLanguage';
import { validateChannelRules } from './policy/channelRules';
import { validateNumericConsistency } from './validation/numericConsistencyValidator';
import { validateSourceConsistency } from './validation/sourceConsistencyValidator';
import { EditorialContext } from './contextBuilder';

export interface QualityGateEvaluationReport {
  status: 'PASS' | 'PASS_WITH_WARNINGS' | 'FAIL';
  canonical_valid: boolean;
  variants_valid: Record<EditorialChannel, boolean>;
  errors: string[];
  warnings: string[];
  checks_run: {
    canonical_schema: boolean;
    canonical_headline: boolean;
    canonical_prohibited_terms: boolean;
    scenarios_conditionality: boolean;
    variant_schemas: boolean;
    variant_channel_rules: boolean;
    variant_prohibited_terms: boolean;
    numeric_consistency: boolean;
    source_consistency: boolean;
    context_lineage?: boolean;
  };
}

export class EditorialQualityGate {
  /**
   * Evaluates canonical editorial object and all channel variants
   */
  public static evaluate(
    canonical: CanonicalEditorialObject,
    variants: ChannelVariant[],
    context?: EditorialContext
  ): QualityGateEvaluationReport {
    const errors: string[] = [];
    const warnings: string[] = [];
    const variantsValid: Record<EditorialChannel, boolean> = {
      WEBSITE: true,
      TELEGRAM: true,
      WHATSAPP: true,
      LINKEDIN: true,
      INSTAGRAM: true,
      EMAIL: true
    };

    const checksRun = {
      canonical_schema: false,
      canonical_headline: false,
      canonical_prohibited_terms: false,
      scenarios_conditionality: false,
      variant_schemas: false,
      variant_channel_rules: false,
      variant_prohibited_terms: false,
      numeric_consistency: false,
      source_consistency: false
    };

    // 1. Validate Canonical Schema
    const canonicalZod = zCanonicalEditorialObject.safeParse(canonical);
    checksRun.canonical_schema = true;
    let canonicalValid = canonicalZod.success;
    if (!canonicalZod.success) {
      for (const issue of canonicalZod.error.issues) {
        errors.push(`Canonical schema error at [${issue.path.join('.')}]: ${issue.message}`);
      }
    }

    // 2. Validate Canonical Headline
    checksRun.canonical_headline = true;
    const headlineCheck = validateHeadline(canonical.headline);
    if (!headlineCheck.valid) {
      canonicalValid = false;
      errors.push(...headlineCheck.errors.map(e => `Canonical headline error: ${e}`));
    }
    warnings.push(...headlineCheck.warnings.map(w => `Canonical headline warning: ${w}`));

    // 3. Scan Canonical Prohibited Terms
    checksRun.canonical_prohibited_terms = true;
    const textCorpus = [
      canonical.headline,
      canonical.subheadline,
      canonical.summary,
      canonical.why_it_matters,
      ...canonical.analyst_takeaways
    ].join(' ');

    const canonicalProhibited = scanForProhibitedLanguage(textCorpus);
    if (!canonicalProhibited.passed) {
      canonicalValid = false;
      for (const v of canonicalProhibited.violations) {
        errors.push(`Canonical copy contains prohibited term "${v.matched}" (${v.category}): ${v.reason}`);
      }
    }

    // 4. Validate Scenario Conditionality
    checksRun.scenarios_conditionality = true;
    for (const scenario of canonical.scenarios) {
      if (!scenario.condition || scenario.condition.trim().length < 5) {
        canonicalValid = false;
        errors.push(`Scenario [${scenario.scenario_id}] missing descriptive condition`);
      }
      if (!scenario.invalidation_condition || scenario.invalidation_condition.trim().length < 5) {
        canonicalValid = false;
        errors.push(`Scenario [${scenario.scenario_id}] missing invalidation_condition`);
      }
      const scenScan = scanForProhibitedLanguage(`${scenario.condition} ${scenario.rationale}`);
      if (!scenScan.passed) {
        canonicalValid = false;
        for (const v of scenScan.violations) {
          errors.push(`Scenario [${scenario.scenario_id}] contains prohibited claim "${v.matched}": ${v.reason}`);
        }
      }
    }

    // 5. Validate Variants Schema and Channel Rules
    checksRun.variant_schemas = true;
    checksRun.variant_channel_rules = true;
    checksRun.variant_prohibited_terms = true;

    for (const variant of variants) {
      const channel = variant.channel;
      const variantZod = zChannelVariant.safeParse(variant);
      if (!variantZod.success) {
        variantsValid[channel] = false;
        for (const issue of variantZod.error.issues) {
          errors.push(`Variant ${channel} schema error at [${issue.path.join('.')}]: ${issue.message}`);
        }
      }

      // Variant Headline Check
      const vHeadlineCheck = validateHeadline(variant.headline);
      if (!vHeadlineCheck.valid) {
        variantsValid[channel] = false;
        errors.push(...vHeadlineCheck.errors.map(e => `Variant ${channel} headline error: ${e}`));
      }

      // Channel Rules Bounds
      const channelRuleCheck = validateChannelRules(channel, {
        bodyText: variant.body,
        characterCount: variant.character_count,
        wordCount: variant.word_count,
        hasMediaBrief: !!variant.media_brief,
        hasSeoMetadata: !!variant.seo_metadata,
        hasSources: variant.sources.length > 0,
        subjectLength: channel === 'EMAIL' ? variant.headline.length : undefined
      });

      if (!channelRuleCheck.valid) {
        variantsValid[channel] = false;
        errors.push(...channelRuleCheck.errors);
      }
      warnings.push(...channelRuleCheck.warnings);

      // Prohibited Terms Check in Variant
      const vScan = scanForProhibitedLanguage(`${variant.headline} ${variant.body} ${variant.summary || ''}`);
      if (!vScan.passed) {
        variantsValid[channel] = false;
        for (const v of vScan.violations) {
          errors.push(`Variant ${channel} contains prohibited term "${v.matched}": ${v.reason}`);
        }
      }
    }

    // 6. Cross-Variant Numeric Consistency Check
    checksRun.numeric_consistency = true;
    const numCheck = validateNumericConsistency(canonical, variants);
    if (!numCheck.valid) {
      errors.push(...numCheck.errors);
    }
    warnings.push(...numCheck.warnings);

    // 7. Cross-Variant Source Consistency Check
    checksRun.source_consistency = true;
    const srcCheck = validateSourceConsistency(canonical, variants);
    if (!srcCheck.valid) {
      errors.push(...srcCheck.errors);
    }
    warnings.push(...srcCheck.warnings);

    // 8. Cross-System Lineage and Integrity Checks (Against Source Context)
    if (context) {
      checksRun.context_lineage = true;

      // 8a. Event & Research Identity Check
      if (canonical.event_id !== context.event.id) {
        canonicalValid = false;
        errors.push(
          `Event identity mismatch: canonical editorial event_id "${canonical.event_id}" does not match context event.id "${context.event.id}"`
        );
      }
      if (canonical.event_key !== context.event.event_key) {
        canonicalValid = false;
        errors.push(
          `Event key mismatch: canonical editorial event_key "${canonical.event_key}" does not match context event.event_key "${context.event.event_key}"`
        );
      }
      if (canonical.research_id !== context.intelligence.id) {
        canonicalValid = false;
        errors.push(
          `Research identity mismatch: canonical research_id "${canonical.research_id}" does not match intelligence.id "${context.intelligence.id}"`
        );
      }

      // 8b. Scenario Direction Inversion Check
      for (const s of canonical.scenarios) {
        const matchingIntelScenario = context.intelligence.intelligence.scenarios.find(
          is => is.scenario_id === s.scenario_id || is.condition.toLowerCase().includes(s.condition.toLowerCase().slice(0, 20))
        );
        if (matchingIntelScenario) {
          const intelDir = matchingIntelScenario.expected_direction;
          const edDir = s.expected_direction;
          const isReversed =
            (intelDir === 'BULLISH' && edDir === 'BEARISH') ||
            (intelDir === 'BEARISH' && edDir === 'BULLISH') ||
            (intelDir === 'HAWKISH' && edDir === 'DOVISH') ||
            (intelDir === 'DOVISH' && edDir === 'HAWKISH');
          if (isReversed) {
            canonicalValid = false;
            errors.push(
              `Adversarial scenario inversion: Scenario [${s.scenario_id}] reversed expected_direction from "${intelDir}" to "${edDir}"`
            );
          }
        }
      }

      // 8c. Uncertainty & Blind Spot Preservation
      if (context.intelligence.intelligence.blind_spots.length > 0 && (!canonical.uncertainties || canonical.uncertainties.length === 0)) {
        canonicalValid = false;
        errors.push(
          'Uncertainty preservation violation: Canonical editorial removed all uncertainties and blind spots present in intelligence'
        );
      }

      // 8d. Unrelated Ticker / Asset Detection
      const authorizedAssets = new Set([
        ...(context.event.assets || []).map(a => a.toUpperCase()),
        ...(context.event.currencies || []).map(c => c.toUpperCase()),
        ...(context.event.instruments || []).map(i => i.toUpperCase()),
        context.event.currency?.toUpperCase(),
        context.event.asset?.toUpperCase(),
        context.event.instrument?.toUpperCase(),
        ...context.intelligence.intelligence.scenarios.flatMap(s => [
          ...s.affected_assets.map(a => a.toUpperCase()),
          ...(s.affected_instruments || []).map(i => i.toUpperCase())
        ]),
        'BONDS', 'EQUITIES', 'YIELDS', 'STOCKS', 'COMMODITIES', 'GOLD', 'OIL', 'FOREX', 'FX'
      ].filter(Boolean) as string[]);

      for (const s of canonical.scenarios) {
        for (const asset of [...s.affected_assets, ...(s.affected_instruments || [])]) {
          const upper = asset.toUpperCase();
          const isAuthorized = Array.from(authorizedAssets).some(auth => upper.includes(auth) || auth.includes(upper));
          if (!isAuthorized) {
            canonicalValid = false;
            errors.push(
              `Unrelated asset or ticker "${asset}" detected in scenario [${s.scenario_id}]. Must originate from canonical event assets.`
            );
          }
        }
      }

      // 8e. Fact & Numeric Preservation (AI must not drift numbers from Intelligence)
      for (const cFact of canonical.key_facts) {
        const intelFact = context.intelligence.intelligence.facts.find(
          inf => inf.metric && cFact.metric && inf.metric.toLowerCase() === cFact.metric.toLowerCase()
        );
        if (intelFact && intelFact.actual !== undefined && cFact.actual !== undefined) {
          const normIntel = String(intelFact.actual).replace(/[%bpst, ]/gi, '').trim();
          const normCanonical = String(cFact.actual).replace(/[%bpst, ]/gi, '').trim();
          if (normIntel !== normCanonical) {
            canonicalValid = false;
            errors.push(
              `Numeric drift detected: Canonical fact [${cFact.id}] actual was "${cFact.actual}" but intelligence fact was "${intelFact.actual}"`
            );
          }
        }
      }
    }

    // Final Status Determination
    const hasErrors = errors.length > 0;
    const hasWarnings = warnings.length > 0;
    const status: 'PASS' | 'PASS_WITH_WARNINGS' | 'FAIL' = hasErrors
      ? 'FAIL'
      : hasWarnings
      ? 'PASS_WITH_WARNINGS'
      : 'PASS';

    return {
      status,
      canonical_valid: canonicalValid && !hasErrors,
      variants_valid: variantsValid,
      errors,
      warnings,
      checks_run: checksRun
    };
  }
}
