/**
 * iFXTrades OS — Deterministic Channel Variant Generator
 * Location: /ifx-os/engine/editorial/variantGenerator.ts
 * 
 * Derives all 6 channel-specific variants from a single Canonical Editorial Object:
 * WEBSITE, TELEGRAM, WHATSAPP, LINKEDIN, INSTAGRAM, EMAIL.
 * 
 * Strictly adheres to: ONE STORY — MANY FORMATS.
 */

import { createHash, randomUUID } from 'crypto';
import {
  CanonicalEditorialObject,
  ChannelVariant,
  EditorialChannel,
  MediaBrief,
  SeoMetadata,
  CURRENT_EDITORIAL_POLICY_VERSION
} from '../../contracts/editorial';

function computeVariantKey(editorialId: string, channel: EditorialChannel, body: string): string {
  return createHash('sha256')
    .update(`${editorialId}:${channel}:${CURRENT_EDITORIAL_POLICY_VERSION}:${body}`)
    .digest('hex');
}

function countWords(text: string): number {
  return text.trim().split(/\s+/).filter(Boolean).length;
}

/**
 * Creates slug candidate from headline
 */
function createSlug(headline: string): string {
  return headline
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60);
}

/**
 * Derives Website Variant (Longform Editorial)
 */
export function generateWebsiteVariant(canonical: CanonicalEditorialObject): ChannelVariant {
  const factsList = canonical.key_facts
    .map(f => {
      let line = `• ${f.text}`;
      if (f.actual !== undefined) {
        line += ` (Actual: ${f.actual}`;
        if (f.forecast !== undefined) line += `, Forecast: ${f.forecast}`;
        if (f.previous !== undefined) line += `, Previous: ${f.previous}`;
        line += `)`;
      }
      return line;
    })
    .join('\n');

  const takeaways = canonical.analyst_takeaways.map(t => `• ${t}`).join('\n');

  const scenariosList = canonical.scenarios
    .map(s => `### Scenario: ${s.condition}\n- **Direction**: ${s.expected_direction}\n- **Assets**: ${s.affected_assets.join(', ')}\n- **Rationale**: ${s.rationale}\n- **Invalidation**: ${s.invalidation_condition}`)
    .join('\n\n');

  const sourcesList = canonical.source_references
    .map(s => `- [${s.title}](${s.url}) (${s.source_name})`)
    .join('\n');

  const body = `
## Executive Summary
${canonical.summary}

## Why It Matters
${canonical.why_it_matters}

## Key Verified Facts
${factsList}

## Market Context & Dynamics
${canonical.market_context.join('\n\n')}

## Analyst Takeaways
${takeaways}

## Scenario & Risk Matrix
${scenariosList}

## Risk Notes & Uncertainties
${canonical.risk_notes.join('\n')}
${canonical.uncertainties.join('\n')}

## Primary Source Grounding
${sourcesList}
`.trim();

  // SEO Metadata
  const seoTitle = canonical.headline.length > 70
    ? canonical.headline.substring(0, 67) + '...'
    : canonical.headline;

  const metaDesc = canonical.summary.length > 155
    ? canonical.summary.substring(0, 152) + '...'
    : canonical.summary;

  const entityTags = Array.from(
    new Set([
      ...canonical.scenarios.flatMap(s => s.affected_assets),
      canonical.content_type.toLowerCase()
    ])
  );

  const seoMetadata: SeoMetadata = {
    slug_candidate: createSlug(canonical.headline),
    seo_title: seoTitle,
    meta_description: metaDesc,
    canonical_topic: 'Macroeconomics & Global Markets',
    entity_tags: entityTags.length > 0 ? entityTags : ['macroeconomics', 'markets']
  };

  const variantKey = computeVariantKey(canonical.editorial_id, 'WEBSITE', body);

  return {
    variant_id: randomUUID(),
    editorial_id: canonical.editorial_id,
    editorial_key: canonical.editorial_key,
    variant_key: variantKey,
    channel: 'WEBSITE',
    headline: canonical.headline,
    dek: canonical.subheadline,
    body,
    summary: canonical.summary,
    seo_metadata: seoMetadata,
    key_facts: canonical.key_facts,
    scenarios: canonical.scenarios,
    sources: canonical.source_references,
    disclaimer: canonical.disclaimer,
    character_count: body.length,
    word_count: countWords(body),
    variant_status: 'DRAFT'
  };
}

/**
 * Derives Telegram Variant (Concise Bullet Broadcast)
 */
export function generateTelegramVariant(canonical: CanonicalEditorialObject): ChannelVariant {
  const icon = canonical.priority === 'BREAKING' ? '🚨' : '📊';
  const factsList = canonical.key_facts
    .map(f => `• ${f.text}`)
    .join('\n');

  const takeaways = canonical.analyst_takeaways
    .slice(0, 2)
    .map(t => `• ${t}`)
    .join('\n');

  const primarySource = canonical.source_references[0];
  const sourceLine = primarySource ? `\n🔗 Source: ${primarySource.source_name} (${primarySource.url})` : '';

  const body = `
${icon} ${canonical.headline}

📌 Summary:
${canonical.summary}

🔢 Verified Facts:
${factsList}

💡 Key Takeaways:
${takeaways}
${sourceLine}

⚠️ ${canonical.disclaimer}
`.trim();

  const variantKey = computeVariantKey(canonical.editorial_id, 'TELEGRAM', body);

  return {
    variant_id: randomUUID(),
    editorial_id: canonical.editorial_id,
    editorial_key: canonical.editorial_key,
    variant_key: variantKey,
    channel: 'TELEGRAM',
    headline: canonical.headline,
    body,
    summary: canonical.summary,
    key_facts: canonical.key_facts,
    scenarios: canonical.scenarios,
    sources: canonical.source_references,
    disclaimer: canonical.disclaimer,
    character_count: body.length,
    word_count: countWords(body),
    variant_status: 'DRAFT'
  };
}

/**
 * Derives WhatsApp Variant (Concise Text Note)
 */
export function generateWhatsAppVariant(canonical: CanonicalEditorialObject): ChannelVariant {
  const factsList = canonical.key_facts
    .map(f => `* ${f.text}`)
    .join('\n');

  const primarySource = canonical.source_references[0];
  const sourceLine = primarySource ? `\nSource: ${primarySource.source_name} (${primarySource.url})` : '';

  const body = `
*${canonical.headline}*

${canonical.summary}

*Key Verified Data:*
${factsList}

*Analyst Note:*
${canonical.analyst_takeaways[0] || canonical.why_it_matters}
${sourceLine}

_${canonical.disclaimer}_
`.trim();

  const variantKey = computeVariantKey(canonical.editorial_id, 'WHATSAPP', body);

  return {
    variant_id: randomUUID(),
    editorial_id: canonical.editorial_id,
    editorial_key: canonical.editorial_key,
    variant_key: variantKey,
    channel: 'WHATSAPP',
    headline: canonical.headline,
    body,
    summary: canonical.summary,
    key_facts: canonical.key_facts,
    scenarios: canonical.scenarios,
    sources: canonical.source_references,
    disclaimer: canonical.disclaimer,
    character_count: body.length,
    word_count: countWords(body),
    variant_status: 'DRAFT'
  };
}

/**
 * Derives LinkedIn Variant (Executive Macroeconomic Brief)
 */
export function generateLinkedInVariant(canonical: CanonicalEditorialObject): ChannelVariant {
  const takeaways = canonical.analyst_takeaways.map(t => `• ${t}`).join('\n');
  const scenariosText = canonical.scenarios
    .slice(0, 2)
    .map(s => `• Condition: ${s.condition} → Expected bias: ${s.expected_direction} for ${s.affected_assets.join(', ')}`)
    .join('\n');

  const primarySource = canonical.source_references[0];
  const sourceLine = primarySource ? `\nPrimary Source: ${primarySource.source_name} (${primarySource.url})` : '';

  const body = `
${canonical.headline}

${canonical.summary}

Why this development matters for institutional portfolios:
${canonical.why_it_matters}

Analytical Takeaways:
${takeaways}

Scenario Perspectives:
${scenariosText}
${sourceLine}

#MacroEconomics #Forex #CentralBanks #FinancialMarkets #TradingIntelligence

${canonical.disclaimer}
`.trim();

  const variantKey = computeVariantKey(canonical.editorial_id, 'LINKEDIN', body);

  return {
    variant_id: randomUUID(),
    editorial_id: canonical.editorial_id,
    editorial_key: canonical.editorial_key,
    variant_key: variantKey,
    channel: 'LINKEDIN',
    headline: canonical.headline,
    body,
    summary: canonical.summary,
    key_facts: canonical.key_facts,
    scenarios: canonical.scenarios,
    sources: canonical.source_references,
    disclaimer: canonical.disclaimer,
    character_count: body.length,
    word_count: countWords(body),
    variant_status: 'DRAFT'
  };
}

/**
 * Derives Instagram Variant (Carousel Caption with Media Brief)
 */
export function generateInstagramVariant(canonical: CanonicalEditorialObject): ChannelVariant {
  const primaryFact = canonical.key_facts[0];
  const keyMetric = primaryFact && primaryFact.metric && primaryFact.actual !== undefined
    ? `${primaryFact.metric}: ${primaryFact.actual}`
    : undefined;

  const assets = canonical.scenarios.flatMap(s => s.affected_assets);

  const mediaBrief: MediaBrief = {
    visual_type: 'CHART_CARD',
    subject: canonical.headline,
    headline_overlay: canonical.headline,
    key_metric: keyMetric,
    supporting_elements: assets.slice(0, 4),
    brand_tone: 'institutional_dark',
    aspect_ratio: '1:1',
    compliance_notes: 'Must display verified facts only with institutional risk disclaimer.'
  };

  const primarySource = canonical.source_references[0];
  const sourceLine = primarySource ? `\nSource: ${primarySource.source_name} (${primarySource.url})` : '';

  const body = `
${canonical.headline}

${canonical.summary}

Key Takeaway:
${canonical.analyst_takeaways[0] || canonical.why_it_matters}
${sourceLine}

#ForexNews #TradingIntelligence #MacroEconomy #MarketData #FXTrading

${canonical.disclaimer}
`.trim();

  const variantKey = computeVariantKey(canonical.editorial_id, 'INSTAGRAM', body);

  return {
    variant_id: randomUUID(),
    editorial_id: canonical.editorial_id,
    editorial_key: canonical.editorial_key,
    variant_key: variantKey,
    channel: 'INSTAGRAM',
    headline: canonical.headline,
    body,
    summary: canonical.summary,
    media_brief: mediaBrief,
    key_facts: canonical.key_facts,
    scenarios: canonical.scenarios,
    sources: canonical.source_references,
    disclaimer: canonical.disclaimer,
    character_count: body.length,
    word_count: countWords(body),
    variant_status: 'DRAFT'
  };
}

/**
 * Derives Email Variant (Executive Subscriber Bulletin)
 */
export function generateEmailVariant(canonical: CanonicalEditorialObject): ChannelVariant {
  const subject = canonical.headline.length > 80
    ? canonical.headline.substring(0, 77) + '...'
    : canonical.headline;

  const previewText = canonical.subheadline.length > 140
    ? canonical.subheadline.substring(0, 137) + '...'
    : canonical.subheadline;

  const factsList = canonical.key_facts
    .map(f => `<tr><td style="padding:8px;border-bottom:1px solid #333;"><strong>${f.metric || f.text}</strong></td><td style="padding:8px;border-bottom:1px solid #333;">${f.actual ?? 'N/A'}</td><td style="padding:8px;border-bottom:1px solid #333;">${f.forecast ?? 'N/A'}</td><td style="padding:8px;border-bottom:1px solid #333;">${f.previous ?? 'N/A'}</td></tr>`)
    .join('\n');

  const takeaways = canonical.analyst_takeaways.map(t => `<li>${t}</li>`).join('\n');

  const scenariosList = canonical.scenarios
    .map(s => `<li><strong>${s.condition}</strong>: Expected ${s.expected_direction} for ${s.affected_assets.join(', ')} (${s.rationale})</li>`)
    .join('\n');

  const sourcesList = canonical.source_references
    .map(s => `<li><a href="${s.url}">${s.title}</a> (${s.source_name})</li>`)
    .join('\n');

  const body = `
Subject: ${subject}
Preview: ${previewText}

iFXTrades Institutional Market Intelligence
============================================================

${canonical.headline}
${canonical.subheadline}

EXECUTIVE SUMMARY
-----------------
${canonical.summary}

WHY IT MATTERS
--------------
${canonical.why_it_matters}

KEY VERIFIED METRICS
--------------------
${canonical.key_facts.map(f => `• ${f.text}`).join('\n')}

ANALYST PERSPECTIVES
--------------------
${canonical.analyst_takeaways.map(t => `• ${t}`).join('\n')}

SCENARIO ANALYSIS
-----------------
${canonical.scenarios.map(s => `• [${s.expected_direction}] ${s.condition} -> Affects ${s.affected_assets.join(', ')}. Rationale: ${s.rationale}`).join('\n')}

OFFICIAL SOURCES
----------------
${canonical.source_references.map(s => `• ${s.title}: ${s.url}`).join('\n')}

============================================================
DISCLAIMER:
${canonical.disclaimer}
`.trim();

  const variantKey = computeVariantKey(canonical.editorial_id, 'EMAIL', body);

  return {
    variant_id: randomUUID(),
    editorial_id: canonical.editorial_id,
    editorial_key: canonical.editorial_key,
    variant_key: variantKey,
    channel: 'EMAIL',
    headline: subject,
    dek: previewText,
    body,
    summary: canonical.summary,
    key_facts: canonical.key_facts,
    scenarios: canonical.scenarios,
    sources: canonical.source_references,
    disclaimer: canonical.disclaimer,
    character_count: body.length,
    word_count: countWords(body),
    variant_status: 'DRAFT'
  };
}

/**
 * Generates all 6 channel variants from a single Canonical Editorial Object
 */
export function generateAllChannelVariants(canonical: CanonicalEditorialObject): ChannelVariant[] {
  return [
    generateWebsiteVariant(canonical),
    generateTelegramVariant(canonical),
    generateWhatsAppVariant(canonical),
    generateLinkedInVariant(canonical),
    generateInstagramVariant(canonical),
    generateEmailVariant(canonical)
  ];
}
