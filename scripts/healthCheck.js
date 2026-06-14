import dotenv from 'dotenv';
import path from 'path';

dotenv.config({ path: path.resolve(process.cwd(), '.env') });

const PORT = process.env.PORT || '3000';
const BASE_URL = `http://localhost:${PORT}`;

async function runHealthCheck() {
  console.log(`🚀 Starting IFX Trades Health Check on ${BASE_URL}...`);

  try {
    // 1. Health Route Check
    const healthRes = await fetch(`${BASE_URL}/api/health`);
    if (!healthRes.ok) {
      throw new Error(`Health route status error: ${healthRes.status}`);
    }
    const healthData = await healthRes.json();
    console.log("✔ Health Route operational:", healthData);

    // 2. Config Route Check
    const configRes = await fetch(`${BASE_URL}/api/config`);
    if (!configRes.ok) {
      throw new Error(`Config route status error: ${configRes.status}`);
    }
    const configData = await configRes.json();
    if (!configData.supabaseUrl || !configData.supabaseAnonKey) {
      throw new Error("Config endpoint missing critical Supabase parameters");
    }
    console.log("✔ Config Route operational. Supabase keys present.");

    console.log("🎉 All DevOps and API integration checks passed successfully!");
    process.exit(0);
  } catch (err) {
    console.error("❌ Health check failed:", err.message);
    process.exit(1);
  }
}

runHealthCheck();
