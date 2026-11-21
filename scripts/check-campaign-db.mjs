import fs from 'fs';
import dotenv from 'dotenv';
import pg from 'pg';

const env = dotenv.parse(fs.readFileSync('.env'));
const { Client } = pg;

const client = new Client({
  connectionString: env.DATABASE_URL,
  ssl: { rejectUnauthorized: false }
});

async function check() {
  await client.connect();
  const res = await client.query("SELECT slug, clicks, destination_path FROM public.campaigns WHERE slug = 'yt-auditor'");
  console.log('Campaign yt-auditor in DB:', res.rows);
  await client.end();
}
check();
