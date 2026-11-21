import fs from 'fs';
import dotenv from 'dotenv';
import pg from 'pg';

const env = dotenv.parse(fs.readFileSync('.env'));
const { Client } = pg;

const client = new Client({
  connectionString: env.DATABASE_URL,
  ssl: { rejectUnauthorized: false }
});

async function inspectAndMigrate() {
  await client.connect();
  console.log('Connected to Postgres.');

  // Check existing columns of leads
  const cols = await client.query("SELECT column_name FROM information_schema.columns WHERE table_name = 'leads'");
  console.log('leads existing columns:', cols.rows.map(r => r.column_name));

  // Alter leads to ensure all columns exist
  await client.query(`
    ALTER TABLE IF EXISTS public.leads 
      ADD COLUMN IF NOT EXISTS full_name TEXT,
      ADD COLUMN IF NOT EXISTS telegram_or_phone TEXT,
      ADD COLUMN IF NOT EXISTS lead_type TEXT DEFAULT 'external',
      ADD COLUMN IF NOT EXISTS source_channel TEXT DEFAULT 'direct',
      ADD COLUMN IF NOT EXISTS campaign_slug TEXT,
      ADD COLUMN IF NOT EXISTS sponsor_id UUID,
      ADD COLUMN IF NOT EXISTS tx_hash TEXT,
      ADD COLUMN IF NOT EXISTS status TEXT DEFAULT 'new',
      ADD COLUMN IF NOT EXISTS metadata JSONB DEFAULT '{}'::jsonb,
      ADD COLUMN IF NOT EXISTS created_at TIMESTAMPTZ DEFAULT now();
  `);
  console.log('Upgraded leads table columns successfully.');

  // Now execute the full migrations_v2_control_plane.sql
  const sql = fs.readFileSync('database/migrations_v2_control_plane.sql', 'utf8');
  await client.query(sql);
  console.log('Executed migrations_v2_control_plane.sql successfully!');

  await client.end();
}

inspectAndMigrate().catch(err => {
  console.error('Migration failed:', err);
  process.exit(1);
});
