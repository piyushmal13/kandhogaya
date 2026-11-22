import pino from "pino";

export const logger = pino({
  level: process.env.LOG_LEVEL || "info",
  transport: {
    target: "pino-pretty",
    options: {
      colorize: true
    }
  }
});

// Safely retrieve environment configuration values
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
    return getEnvVal("VITE_SUPABASE_ANON_KEY") || getEnvVal("SUPABASE_ANON_KEY") || "placeholder";
  },
  get supabaseServiceKey(): string | undefined {
    return getEnvVal("SUPABASE_SERVICE_ROLE_KEY") || undefined;
  },
  get stripeSecretKey(): string | undefined {
    return getEnvVal("STRIPE_SECRET_KEY") || undefined;
  },
  get appUrl(): string {
    return getEnvVal("APP_URL") || getEnvVal("BASE_URL") || "http://localhost:3000";
  },
  get corsAllow(): string[] {
    return getEnvVal("CORS_ALLOW").split(",").map(s => s.trim()).filter(Boolean);
  },
  get n8nWebhookUrl(): string {
    return getEnvVal("N8N_WEBHOOK_URL") || "http://localhost:5678/webhook/ifx-consultation-webhook";
  },
  get n8nLeadsWebhookUrl(): string {
    return getEnvVal("N8N_LEADS_WEBHOOK_URL") || "http://localhost:5678/webhook/ifx-leads-webhook";
  },
  get n8nReceiptWebhookUrl(): string {
    return getEnvVal("N8N_RECEIPT_WEBHOOK_URL") || "http://localhost:5678/webhook/ifx-payment-receipt-webhook";
  },
  get n8nReviewWebhookUrl(): string {
    return getEnvVal("N8N_REVIEW_WEBHOOK_URL") || "http://localhost:5678/webhook/ifx-review-webhook";
  }
};

if (!config.supabaseUrl || !config.supabaseAnonKey) {
  logger.warn("Missing critical Supabase environment variables. Running in resilience fallback mode.");
}

if (config.isProduction && !config.jwtSecret) {
  logger.warn("JWT_SECRET or SUPABASE_JWT_SECRET not set in production. Authenticated token signing will be disabled.");
}
