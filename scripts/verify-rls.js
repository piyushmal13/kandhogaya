import { Client } from 'pg';
import dotenv from 'dotenv';
import path from 'path';

dotenv.config({ path: path.resolve(process.cwd(), '.env') });

const connectionString = process.env.DATABASE_URL;

if (!connectionString) {
  console.error("❌ DATABASE_URL is not configured in .env");
  process.exit(1);
}

async function verifyRLS() {
  console.log("🔒 Starting Row Level Security (RLS) Audit...");
  const client = new Client({ connectionString });
  
  try {
    await client.connect();
    
    const res = await client.query(`
      SELECT tablename, rowsecurity 
      FROM pg_tables 
      WHERE schemaname = 'public' 
      ORDER BY tablename;
    `);

    const criticalTables = [
      "users",
      "bot_licenses",
      "leads",
      "manual_payment_receipts",
      "commissions",
      "subscriptions"
    ];

    let allOk = true;

    console.log("\n📋 Table RLS Status Matrix:");
    console.log("-----------------------------------------");
    for (const row of res.rows) {
      const isCritical = criticalTables.includes(row.tablename);
      const rlsStatus = row.rowsecurity ? "✅ ENABLED" : (isCritical ? "❌ DISABLED (CRITICAL)" : "⚠️ DISABLED");
      
      console.log(`- public.${row.tablename.padEnd(25)} : ${rlsStatus}`);
      
      if (isCritical && !row.rowsecurity) {
        allOk = false;
      }
    }
    console.log("-----------------------------------------");

    if (allOk) {
      console.log("\n🎉 Row Level Security check passed! All critical tables are protected.");
      process.exit(0);
    } else {
      console.error("\n❌ Security risk detected: One or more critical tables do not have Row Level Security enabled.");
      process.exit(1);
    }
  } catch (err) {
    console.error("❌ Database connection error during RLS audit:", err.message);
    process.exit(1);
  } finally {
    await client.end();
  }
}

verifyRLS();
