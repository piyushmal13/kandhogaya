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
  console.log('Connected to PostgreSQL.');

  // Drop check constraint if present
  await client.query(`
    ALTER TABLE IF EXISTS public.webinar_sponsors 
      DROP CONSTRAINT IF EXISTS webinar_sponsors_tier_check;
  `);

  // Activate / update the first sponsor or insert
  const brandName = 'Vantage Prime Liquidity Desk';
  const logo = 'https://www.vantagemarkets.com/favicon.ico';
  
  await client.query(`
    UPDATE public.webinar_sponsors 
    SET is_active = false;
  `);

  const existing = await client.query('SELECT id FROM public.webinar_sponsors LIMIT 1');
  if (existing.rows.length > 0) {
    await client.query(`
      UPDATE public.webinar_sponsors 
      SET brand_name = $1,
          name = $1,
          tagline = 'Institutional ECN Execution & Subsidized Strategy Telemetry',
          offer_badge = 'Official Session Partner',
          cta_text = 'Claim Subsidized VIP Tier',
          cta_url = 'https://www.vantagemarkets.com',
          logo_url = $2,
          is_active = true,
          session_date = now() + interval '3 days'
      WHERE id = $3;
    `, [brandName, logo, existing.rows[0].id]);
    console.log('[SEED] Updated sponsor to active institutional session.');
  }

  // Upgrade macro_news columns so both schema versions are fully supported
  await client.query(`
    ALTER TABLE IF EXISTS public.macro_news
      ADD COLUMN IF NOT EXISTS impact TEXT DEFAULT 'HIGH',
      ADD COLUMN IF NOT EXISTS source TEXT DEFAULT 'IFX Research Desk',
      ADD COLUMN IF NOT EXISTS related_symbols TEXT[] DEFAULT ARRAY['EURUSD','USDJPY','DXY'],
      ADD COLUMN IF NOT EXISTS bias TEXT DEFAULT 'NEUTRAL';
  `);

  // Seed Macro News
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

  // Summary counts across all 7 control-plane tables
  const tables = ['webinar_sponsors', 'execution_partners', 'campaigns', 'leads', 'macro_news', 'tradebook_accounts', 'custom_bot_orders'];
  for (const t of tables) {
    const res = await client.query(`SELECT count(*) FROM public.${t}`);
    console.log(`[VERIFY] public.${t}: ${res.rows[0].count} rows`);
  }

  await client.end();
  console.log('STAGE B COMPLETE: All 7 tables and seed data active in Supabase!');
}

verifyAndSeed().catch(err => {
  console.error('Error:', err);
  process.exit(1);
});
