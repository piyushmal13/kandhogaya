import fs from 'fs';
import dotenv from 'dotenv';
import pg from 'pg';

const env = dotenv.parse(fs.readFileSync('.env'));
const { Client } = pg;

const client = new Client({
  connectionString: env.DATABASE_URL,
  ssl: { rejectUnauthorized: false }
});

async function verifyAndSeed() {
  await client.connect();
  console.log('Connected to PostgreSQL for verification & seeding.');

  // 1. Check all 7 tables
  const tables = [
    'webinar_sponsors',
    'execution_partners',
    'campaigns',
    'leads',
    'macro_news',
    'tradebook_accounts',
    'custom_bot_orders'
  ];

  for (const t of tables) {
    const res = await client.query(`SELECT count(*) FROM public.${t}`);
    console.log(`[TABLE] public.${t}: EXISTS (${res.rows[0].count} rows)`);
  }

  // 2. Check RPC increment_campaign_clicks
  const rpcRes = await client.query(`
    SELECT routine_name 
    FROM information_schema.routines 
    WHERE routine_schema = 'public' AND routine_name = 'increment_campaign_clicks'
  `);
  console.log('[RPC] increment_campaign_clicks:', rpcRes.rows.length > 0 ? 'EXISTS' : 'MISSING');

  // 3. Relax legacy constraints on webinar_sponsors if present
  await client.query(`
    ALTER TABLE IF EXISTS public.webinar_sponsors 
      ALTER COLUMN tier DROP NOT NULL,
      ALTER COLUMN name DROP NOT NULL,
      ALTER COLUMN logo_url DROP NOT NULL,
      ALTER COLUMN website_url DROP NOT NULL;
  `);

  // 4. Seed Campaigns
  const campaigns = [
    { slug: 'yt-auditor', channel: 'youtube', partner_or_brand: 'YouTube Risk Auditor', destination_path: '/auditor', is_active: true },
    { slug: 'tg-tradebook', channel: 'telegram', partner_or_brand: 'Telegram Tradebook', destination_path: '/tradebook', is_active: true },
    { slug: 'webinar-live', channel: 'direct', partner_or_brand: 'Sunday Live Webinar', destination_path: '/academy', is_active: true },
    { slug: 'b2b-pilot', channel: 'linkedin', partner_or_brand: 'Institutional Liquidity Pilot', destination_path: '/brokers', is_active: true }
  ];

  for (const c of campaigns) {
    await client.query(`
      INSERT INTO public.campaigns (slug, channel, partner_or_brand, destination_path, is_active)
      VALUES ($1, $2, $3, $4, $5)
      ON CONFLICT (slug) DO UPDATE 
        SET channel = EXCLUDED.channel,
            partner_or_brand = EXCLUDED.partner_or_brand,
            destination_path = EXCLUDED.destination_path,
            is_active = EXCLUDED.is_active;
    `, [c.slug, c.channel, c.partner_or_brand, c.destination_path, c.is_active]);
  }
  console.log('[SEED] Seeded 4 institutional campaigns.');

  // 5. Seed Execution Partners
  const partners = [
    {
      broker_name: 'Vantage Institutional',
      regulation_tier: 'ASIC / CIMA Regulated',
      min_spread: '0.0 Pips',
      avg_latency: '<0.9ms',
      rebate_per_lot: 7.00,
      prop_compatible: true,
      ib_tracking_url: 'https://www.vantagemarkets.com',
      display_order: 1,
      is_active: true
    },
    {
      broker_name: 'IC Markets Raw Desk',
      regulation_tier: 'ASIC / CySEC Regulated',
      min_spread: '0.0 Pips',
      avg_latency: '<1.1ms',
      rebate_per_lot: 6.50,
      prop_compatible: true,
      ib_tracking_url: 'https://www.icmarkets.com',
      display_order: 2,
      is_active: true
    },
    {
      broker_name: 'FXTM Liquidity Prime',
      regulation_tier: 'FCA / FSC Regulated',
      min_spread: '0.1 Pips',
      avg_latency: '<1.4ms',
      rebate_per_lot: 6.00,
      prop_compatible: true,
      ib_tracking_url: 'https://www.forextime.com',
      display_order: 3,
      is_active: true
    }
  ];

  for (const p of partners) {
    const existing = await client.query('SELECT id FROM public.execution_partners WHERE broker_name = $1', [p.broker_name]);
    if (existing.rows.length === 0) {
      await client.query(`
        INSERT INTO public.execution_partners (broker_name, regulation_tier, min_spread, avg_latency, rebate_per_lot, prop_compatible, ib_tracking_url, display_order, is_active)
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
      `, [p.broker_name, p.regulation_tier, p.min_spread, p.avg_latency, p.rebate_per_lot, p.prop_compatible, p.ib_tracking_url, p.display_order, p.is_active]);
    } else {
      await client.query(`
        UPDATE public.execution_partners 
        SET regulation_tier = $2, min_spread = $3, avg_latency = $4, rebate_per_lot = $5, prop_compatible = $6, ib_tracking_url = $7, display_order = $8, is_active = $9
        WHERE broker_name = $1
      `, [p.broker_name, p.regulation_tier, p.min_spread, p.avg_latency, p.rebate_per_lot, p.prop_compatible, p.ib_tracking_url, p.display_order, p.is_active]);
    }
  }
  console.log('[SEED] Seeded 3 execution partners.');

  // 6. Seed Active Sunday Webinar Sponsor
  const brandName = 'Vantage Prime Liquidity Desk';
  const logo = 'https://www.vantagemarkets.com/favicon.ico';
  const sponsorCheck = await client.query('SELECT id FROM public.webinar_sponsors WHERE is_active = true');
  if (sponsorCheck.rows.length === 0) {
    await client.query(`
      INSERT INTO public.webinar_sponsors (name, tier, logo_url, website_url, brand_name, tagline, offer_badge, cta_text, cta_url, is_active, session_date)
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)
    `, [
      brandName,
      'platinum',
      logo,
      'https://www.vantagemarkets.com',
      brandName,
      'Institutional ECN Execution & Subsidized Strategy Telemetry',
      'Official Session Partner',
      'Claim Subsidized VIP Tier',
      'https://www.vantagemarkets.com',
      true,
      new Date(Date.now() + 86400000 * 3).toISOString()
    ]);
    console.log('[SEED] Created active Sunday Webinar sponsor.');
  } else {
    await client.query(`
      UPDATE public.webinar_sponsors 
      SET brand_name = COALESCE(brand_name, name, $1),
          tagline = COALESCE(tagline, 'Institutional ECN Execution & Subsidized Strategy Telemetry'),
          offer_badge = COALESCE(offer_badge, 'Official Session Partner'),
          cta_text = COALESCE(cta_text, 'Claim Subsidized VIP Tier'),
          cta_url = COALESCE(cta_url, 'https://www.vantagemarkets.com')
      WHERE is_active = true
    `, [brandName]);
    console.log('[SEED] Active Sunday Webinar sponsor verified.');
  }

  // 7. Seed Macro News Initial Headlines
  const newsCheck = await client.query('SELECT count(*) FROM public.macro_news');
  if (parseInt(newsCheck.rows[0].count) === 0) {
    const macroItems = [
      {
        headline: 'FOMC Rate Cut Horizon: Dot Plot Implies Prolonged Divergence with ECB',
        summary: 'Federal Reserve chair comments signal sustained restrictive policy until Core PCE sustainably approaches 2.0%. Real yields remain supported, compressing EURUSD upside momentum.',
        category: 'majors',
        impact: 'HIGH',
        source: 'Federal Reserve / IFX Research Desk',
        related_symbols: ['EURUSD', 'USDJPY', 'DXY'],
        bias: 'BEARISH'
      },
      {
        headline: 'Central Bank Gold Reserves Reach All-Time High Amid De-Dollarization',
        summary: 'Sovereign reserves continue strategic rotation into physical bullion. Institutional desks observe aggressive dip-buying on XAUUSD whenever London fix tests 50-day EMA support.',
        category: 'gold',
        impact: 'HIGH',
        source: 'World Gold Council / IFX Macro Wire',
        related_symbols: ['XAUUSD', 'US10Y', 'GLD'],
        bias: 'BULLISH'
      },
      {
        headline: 'Bank of Japan Liquidity Desk Signals Yield Curve Tolerance Tweaks',
        summary: 'Governor Ueda hints at potential rate normalization pacing if spring wage negotiations meet target. USDJPY tests critical 152.00 psychological defense zone with intervention risks.',
        category: 'majors',
        impact: 'HIGH',
        source: 'BoJ Quarterly Briefing',
        related_symbols: ['USDJPY', 'GBPJPY', 'NIKKEI'],
        bias: 'BEARISH'
      }
    ];

    for (const m of macroItems) {
      await client.query(`
        INSERT INTO public.macro_news (headline, summary, category, impact, source, related_symbols, bias)
        VALUES ($1, $2, $3, $4, $5, $6, $7)
      `, [m.headline, m.summary, m.category, m.impact, m.source, m.related_symbols, m.bias]);
    }
    console.log('[SEED] Seeded 3 institutional macro news items.');
  }

  await client.end();
  console.log('All verification and seeding operations completed successfully!');
}

verifyAndSeed().catch(err => {
  console.error('Verification/Seeding error:', err);
  process.exit(1);
});
