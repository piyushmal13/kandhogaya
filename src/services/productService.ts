import { supabase, safeQuery } from "../lib/supabase";
import { Product, BotLicense } from "../types";

/**
 * Product Service — Optimized Query Layer
 * PERF: Replaced select('*') with specific columns to reduce data transfer.
 * PERF: Eliminated double-query join (products + performance_results in one trip).
 * PERF: Removed all console.log debug statements (reduces CPU + bundle overhead).
 */
export const productService = {
  getProducts: async (): Promise<Product[]> => {
    try {
      const query = supabase
        .from("products")
        .select(`
          id, name, description, price, category, video_explanation_url, image_url, created_at,
          performance_data, long_plan_offers, strategy_details, risk_profile, q_and_a,
          terms_and_conditions, strategy_graph_url, backtesting_result_url, metadata
        `)
        .order("created_at", { ascending: false });

      const data = await safeQuery<Product[]>(query);
      // Do not infer a trading result, win rate, return, drawdown, or download entitlement.
      // Those fields may only be rendered when a separately approved record supplies them.
      return Array.isArray(data) ? data : [];
    } catch {
      return [];
    }
  },

  getReviews: async (): Promise<any[]> => {
    try {
      const query = supabase
        .from("reviews")
        .select("id, name, role, text, rating, created_at, image_url, region, user_name")
        .eq("status", "approved")
        .order("created_at", { ascending: false });

      return await safeQuery<any[]>(query);
    } catch {
      return [];
    }
  },

  getUserLicenses: async (userId: string): Promise<BotLicense[]> => {
    try {
      const query = supabase
        .from("bot_licenses")
        .select("id, user_id, algo_id, license_key, is_active, expires_at, created_at")
        .eq("user_id", userId)
        .eq("is_active", true);

      return await safeQuery<BotLicense[]>(query);
    } catch {
      return [];
    }
  },
  getAlgoBots: async (limit: number = 10): Promise<any[]> => {
    try {
      const query = supabase
        .from("algo_bots")
        .select(`
          id, 
          name, 
          version, 
          download_url,
          product:product_id (
            description,
            price,
            category,
            image_url,
            metadata
          )
        `)
        .limit(limit);

      return await safeQuery<any[]>(query) || [];
    } catch {
      return [];
    }
  },

  subscribeToAlgo: async (userId: string, algoId: string, durationDays: number) => {
    try {
      const key = `IFX-${Math.random().toString(36).toUpperCase().substring(2, 6)}-${Math.random().toString(36).toUpperCase().substring(2, 6)}`;
      const expiresAt = new Date();
      expiresAt.setDate(expiresAt.getDate() + durationDays);

      const { data, error } = await supabase
        .from('bot_licenses')
        .insert({
          user_id: userId,
          algo_id: algoId,
          license_key: key,
          is_active: true,
          expires_at: expiresAt.toISOString()
        })
        .select("id, license_key, expires_at")
        .maybeSingle();

      if (error) throw error;
      return { success: true, data };
    } catch {
      return { success: false, error: "Something went wrong. Please try again." };
    }
  },

  subscribeToUserLicenses: (userId: string, callback: (payload: any) => void) => {
    return supabase
      .channel(`public:bot_licenses:${userId}`)
      .on('postgres_changes', {
        event: '*',
        schema: 'public',
        table: 'bot_licenses',
        filter: `user_id=eq.${userId}`
      }, callback)
      .subscribe();
  },

  getSignalPlans: async (): Promise<any[]> => {
    try {
      const { data, error } = await supabase
        .from("product_variants")
        .select(`
          id,
          price,
          duration_days,
          product:product_id (
            name,
            description,
            category
          )
        `)
        .eq("product.category", "signals"); // Filter by category if supported by join

      if (error) throw error;
      return data || [];
    } catch {
      return [];
    }
  }
};
