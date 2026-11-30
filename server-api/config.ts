import pino from "pino";

export const logger = pino({
  level: process.env.LOG_LEVEL || "info",
  transport: {
    target: "pino-pretty",
    options: {
      colorize: true,
    },
  },
});

const getEnvVal = (key: string, fallback = ""): string => {
  if (typeof process === "undefined" || !process.env) return fallback;
  return process.env[key] || fallback;
};

export const config = {
  get isProduction(): boolean {
    const env = getEnvVal("NODE_ENV");
    return env === "production" || env === "prod";
  },
  get port(): number {
    return parseInt(getEnvVal("PORT", "3000"), 10);
  },
  get jwtSecret(): string {
    const isProd = getEnvVal("NODE_ENV") === "production" || getEnvVal("NODE_ENV") === "prod";
    return getEnvVal("JWT_SECRET") || getEnvVal("SUPABASE_JWT_SECRET") || (isProd ? "" : "dev-only-jwt-secret");
  },
  get supabaseUrl(): string {
    return getEnvVal("VITE_SUPABASE_URL") || getEnvVal("SUPABASE_URL") || "https://placeholder.supabase.co";
  },
  get supabaseAnonKey(): string {
    return (
      getEnvVal("VITE_SUPABASE_ANON_KEY") ||
      getEnvVal("VITE_SUPABASE_PUBLISHABLE_KEY") ||
      getEnvVal("SUPABASE_ANON_KEY") ||
      getEnvVal("SUPABASE_PUBLISHABLE_KEY") ||
      "placeholder"
    );
  },
  get supabaseServiceKey(): string | undefined {
    return getEnvVal("SUPABASE_SERVICE_ROLE_KEY") || getEnvVal("SUPABASE_SECRET_KEY") || undefined;
  },
  get supabaseJwksUrl(): string | undefined {
    return getEnvVal("SUPABASE_JWKS_URL") || undefined;
  },
  get tursoDatabaseUrl(): string | undefined {
    return getEnvVal("TURSO_DATABASE_URL") || undefined;
  },
  get tursoAuthToken(): string | undefined {
    return getEnvVal("TURSO_AUTH_TOKEN") || undefined;
  },
  get cronSecret(): string | undefined {
    return getEnvVal("CRON_SECRET") || undefined;
  },
  get geminiApiKey(): string | undefined {
    return getEnvVal("GEMINI_API_KEY") || getEnvVal("GOOGLE_AI_KEY") || undefined;
  },
  get linkedInAccessToken(): string | undefined {
    return getEnvVal("LINKEDIN_ACCESS_TOKEN") || undefined;
  },
  get whatsappBridgeWebhookUrl(): string | undefined {
    return getEnvVal("WHATSAPP_BRIDGE_WEBHOOK_URL") || undefined;
  },
  get appUrl(): string {
    return getEnvVal("APP_URL") || getEnvVal("BASE_URL") || "https://www.ifxtrades.com";
  },
  get corsAllow(): string[] {
    return getEnvVal("CORS_ALLOW").split(",").map((s) => s.trim()).filter(Boolean);
  },
  get n8nWebhookUrl(): string {
    return getEnvVal("N8N_WEBHOOK_URL");
  },
  get n8nLeadsWebhookUrl(): string {
    return getEnvVal("N8N_LEADS_WEBHOOK_URL");
  },
  get n8nReceiptWebhookUrl(): string {
    return getEnvVal("N8N_RECEIPT_WEBHOOK_URL");
  },
  get n8nReviewWebhookUrl(): string {
    return getEnvVal("N8N_REVIEW_WEBHOOK_URL");
  },
};

if (!config.supabaseUrl || !config.supabaseAnonKey) {
  logger.warn("Missing critical Supabase environment variables. Running in resilience fallback mode.");
}

if (config.isProduction && !config.jwtSecret) {
  logger.warn("JWT_SECRET or SUPABASE_JWT_SECRET not set in production. Authenticated token signing will be disabled.");
}
