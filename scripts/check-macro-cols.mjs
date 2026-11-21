import fs from 'fs';
import dotenv from 'dotenv';
import pg from 'pg';

const env = dotenv.parse(fs.readFileSync('.env'));
const { Client } = pg;

const client = new Client({
  connectionString: env.DATABASE_URL,
  ssl: { rejectUnauthorized: false }
});

async function run() {
  await client.connect();
  const cols = await client.query("SELECT column_name FROM information_schema.columns WHERE table_name = 'macro_news'");
  console.log('macro_news columns:', cols.rows.map(r => r.column_name));
  await client.end();
}
run();
