import { createClient, SupabaseClient } from '@supabase/supabase-js';
import * as dotenv from 'dotenv';
import path from 'path';
import { supabaseTimedFetch } from '../../../server-api/utils/supabase';

// Load root .env file for development and CLI testing
dotenv.config({ path: path.join(process.cwd(), '.env') });

/**
 * iFXTrades OS — Control Plane Database Adapter (Phase 10.2.1)
 * Location: /ifx-os/engine/persistence/controlPlaneDb.ts
 * 
 * Provides a strictly scoped, service-role-only database client for the IFX live control plane.
 * Guarantees:
 * - Requires SUPABASE_SERVICE_ROLE_KEY
 * - NEVER falls back to anon credentials
 * - Fails CLOSED (throws error) if missing
 */

let _controlPlaneDb: SupabaseClient | null = null;

export function getControlPlaneDb(): SupabaseClient {
  if (_controlPlaneDb) {
    return _controlPlaneDb;
  }

  const supabaseUrl = process.env.VITE_SUPABASE_URL || process.env.SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!supabaseUrl) {
    throw new Error('DISTRIBUTION SAFETY LOCK: Missing Supabase URL (VITE_SUPABASE_URL or SUPABASE_URL) for Control Plane.');
  }

  if (!serviceKey) {
    throw new Error('DISTRIBUTION SAFETY LOCK: Missing SUPABASE_SERVICE_ROLE_KEY. The Control Plane requires absolute authoritative access and cannot fall back to anonymous credentials. Failing closed.');
  }

  _controlPlaneDb = createClient(supabaseUrl, serviceKey, {
    global: { fetch: supabaseTimedFetch },
    auth: {
      autoRefreshToken: false,
      persistSession: false
    }
  });

  return _controlPlaneDb;
}
