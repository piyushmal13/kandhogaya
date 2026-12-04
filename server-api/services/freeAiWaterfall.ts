/**
 * Unified Multi-Provider Free AI Waterfall + Custom Google Colab / Notebook / Ollama Bridge
 * Order of execution (100% zero-subscription / free quotas -> custom user endpoint -> deterministic):
 *   1. Custom Self-Hosted Google Colab / Kaggle Notebook / Ollama / vLLM endpoint (CUSTOM_LLM_ENDPOINT_URL)
 *   2. Google Gemini 2.5 Flash (GEMINI_API_KEY / GOOGLE_AI_KEY)
 *   3. Groq Llama 3.3 70B Versatile (GROQ_API_KEY)
 *   4. Cerebras Wafer-Scale Free API (CEREBRAS_API_KEY — 1M free tokens/day)
 *   5. Mistral AI Free Tier (MISTRAL_API_KEY)
 *   6. Cloudflare Workers AI Free Tier (CF_ACCOUNT_ID + CF_API_TOKEN — 10k free neurons/day)
 *   7. OpenRouter Free Auto-Router & `:free` community models (OPENROUTER_API_KEY)
 *   8. Hugging Face Serverless Inference API (HF_API_TOKEN / HUGGINGFACE_TOKEN)
 *   9. Deterministic rule engine fallback (caller supplies fallbackBuilder)
 */

import {
  prepareGovernedCompletion,
  recordGovernedCompletion,
  type GovernorAgentRole,
} from "./aiTokenGovernor";

export interface AiCompletionRequest {
  systemPrompt: string;
  userPrompt: string;
  temperature?: number;
  maxTokens?: number;
  jsonMode?: boolean;
  preferredCustomUrl?: string;
  preferredCustomKey?: string;
  agentRole?: GovernorAgentRole;
  bypassZeroTokenCache?: boolean;
  cacheTtlMs?: number;
}

export interface AiCompletionResult {
  text: string;
  provider: string;
  latencyMs: number;
}

interface DynamicAiRuntimeConfig {
  customEndpointUrl?: string;
  customApiKey?: string;
  preferredOrder?: string[];
  lastProviderUsed?: string;
  lastErrorByProvider?: Record<string, string>;
}

const runtimeConfig: DynamicAiRuntimeConfig = {
  lastErrorByProvider: {},
};

export function setRuntimeCustomAiEndpoint(url?: string, apiKey?: string): void {
  runtimeConfig.customEndpointUrl = url ? url.trim() : undefined;
  runtimeConfig.customApiKey = apiKey ? apiKey.trim() : undefined;
}

export function getAiWaterfallStatus() {
  const getK = (k: string) => (process.env[k] || "").trim();
  return {
    providers: [
      {
        id: "gemini",
        label: "Google Gemini 2.5 Flash",
        tier: "Free Tier (AI Studio)",
        configured: Boolean(getK("GEMINI_API_KEY") || getK("GOOGLE_AI_KEY") || getK("VITE_GEMINI_API_KEY")),
        lastError: runtimeConfig.lastErrorByProvider?.gemini || null,
      },
      {
        id: "groq",
        label: "Groq Llama 3.3 70B",
        tier: "Free Tier (LPU)",
        configured: Boolean(getK("GROQ_API_KEY")),
        lastError: runtimeConfig.lastErrorByProvider?.groq || null,
      },
      {
        id: "cerebras",
        label: "Cerebras Llama 3.3 70B",
        tier: "1M Tokens/Day Free",
        configured: Boolean(getK("CEREBRAS_API_KEY")),
        lastError: runtimeConfig.lastErrorByProvider?.cerebras || null,
      },
      {
        id: "mistral",
        label: "Mistral Small Free",
        tier: "Free Developer Tier",
        configured: Boolean(getK("MISTRAL_API_KEY")),
        lastError: runtimeConfig.lastErrorByProvider?.mistral || null,
      },
      {
        id: "cloudflare",
        label: "Cloudflare Workers AI",
        tier: "10k Neurons/Day Free",
        configured: Boolean(getK("CF_ACCOUNT_ID") && getK("CF_API_TOKEN")),
        lastError: runtimeConfig.lastErrorByProvider?.cloudflare || null,
      },
      {
        id: "openrouter",
        label: "OpenRouter (`openrouter/free`)",
        tier: "$0 Free Community Models",
        configured: Boolean(getK("OPENROUTER_API_KEY")),
        lastError: runtimeConfig.lastErrorByProvider?.openrouter || null,
      },
      {
        id: "huggingface",
        label: "Hugging Face Qwen 2.5 72B",
        tier: "Serverless Free Inference",
        configured: Boolean(getK("HF_API_TOKEN") || getK("HUGGINGFACE_TOKEN")),
        lastError: runtimeConfig.lastErrorByProvider?.huggingface || null,
      },
      {
        id: "custom_colab",
        label: "Custom Colab / Kaggle / Ollama LLM",
        tier: "Self-Hosted Tunnel ($0)",
        configured: Boolean(runtimeConfig.customEndpointUrl || getK("CUSTOM_LLM_ENDPOINT_URL")),
        endpointUrl: runtimeConfig.customEndpointUrl || getK("CUSTOM_LLM_ENDPOINT_URL") || "",
        lastError: runtimeConfig.lastErrorByProvider?.custom_colab || null,
      },
    ],
    lastProviderUsed: runtimeConfig.lastProviderUsed || "deterministic",
  };
}

function noteError(provider: string, msg: string) {
  if (!runtimeConfig.lastErrorByProvider) runtimeConfig.lastErrorByProvider = {};
  runtimeConfig.lastErrorByProvider[provider] = `${new Date().toISOString()} — ${msg.slice(0, 120)}`;
}

async function tryGemini(req: AiCompletionRequest): Promise<string | null> {
  const key = (process.env.GEMINI_API_KEY || process.env.GOOGLE_AI_KEY || process.env.VITE_GEMINI_API_KEY || "").trim();
  if (!key) return null;

  const res = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(key)}`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        contents: [{ parts: [{ text: `${req.systemPrompt}\n\n${req.userPrompt}` }] }],
        generationConfig: {
          temperature: req.temperature ?? 0.3,
          maxOutputTokens: req.maxTokens ?? 1200,
          ...(req.jsonMode ? { responseMimeType: "application/json" } : {}),
        },
      }),
      signal: AbortSignal.timeout(6500),
    }
  );
  if (!res.ok) {
    noteError("gemini", `HTTP ${res.status}`);
    return null;
  }
  const json: any = await res.json();
  const text = json?.candidates?.[0]?.content?.parts?.[0]?.text;
  return text ? String(text).trim() : null;
}

async function tryOpenAiCompatible(opts: {
  id: string;
  url: string;
  apiKey?: string;
  model: string;
  req: AiCompletionRequest;
  extraHeaders?: Record<string, string>;
}): Promise<string | null> {
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    ...(opts.extraHeaders || {}),
  };
  if (opts.apiKey) headers.Authorization = `Bearer ${opts.apiKey}`;

  const res = await fetch(opts.url, {
    method: "POST",
    headers,
    body: JSON.stringify({
      model: opts.model,
      messages: [
        { role: "system", content: opts.req.systemPrompt },
        { role: "user", content: opts.req.userPrompt },
      ],
      temperature: opts.req.temperature ?? 0.3,
      max_tokens: opts.req.maxTokens ?? 1200,
    }),
    signal: AbortSignal.timeout(6500),
  });
  if (!res.ok) {
    noteError(opts.id, `HTTP ${res.status}`);
    return null;
  }
  const json: any = await res.json();
  const content = json?.choices?.[0]?.message?.content;
  return content ? String(content).trim() : null;
}

export async function runFreeAiWaterfall(req: AiCompletionRequest): Promise<AiCompletionResult | null> {
  const t0 = Date.now();
  const prepared = prepareGovernedCompletion(req);
  if (prepared.cachedHit) {
    runtimeConfig.lastProviderUsed = `${prepared.cachedHit.provider} (0-Token Cache)`;
    return {
      text: prepared.cachedHit.text,
      provider: `${prepared.cachedHit.provider} (0-Token Cache)`,
      latencyMs: Date.now() - t0,
    };
  }
  if (prepared.budgetExhausted) {
    noteError("token_governor", "Daily token budget reached; deterministic fallback active");
    return null;
  }

  const governedReq: AiCompletionRequest = {
    ...req,
    systemPrompt: prepared.systemPrompt,
    userPrompt: prepared.userPrompt,
    maxTokens: prepared.maxTokens,
  };

  const finish = (text: string, provider: string): AiCompletionResult => {
    runtimeConfig.lastProviderUsed = provider;
    recordGovernedCompletion({
      prepared,
      outputText: text,
      provider,
      cacheTtlMs: req.cacheTtlMs,
    });
    return { text, provider, latencyMs: Date.now() - t0 };
  };

  // 1. Custom Colab / Ollama endpoint first if explicitly supplied via Admin or Request
  const customUrl = (governedReq.preferredCustomUrl || runtimeConfig.customEndpointUrl || process.env.CUSTOM_LLM_ENDPOINT_URL || "").trim();
  const customKey = (governedReq.preferredCustomKey || runtimeConfig.customApiKey || process.env.CUSTOM_LLM_API_KEY || "").trim();
  if (customUrl && /^https?:\/\//i.test(customUrl)) {
    try {
      const target = customUrl.endsWith("/chat/completions")
        ? customUrl
        : `${customUrl.replace(/\/$/, "")}/v1/chat/completions`;
      const text = await tryOpenAiCompatible({
        id: "custom_colab",
        url: target,
        apiKey: customKey || undefined,
        model: process.env.CUSTOM_LLM_MODEL || "default",
        req: governedReq,
      });
      if (text) {
        return finish(text, "Custom Colab/Notebook LLM");
      }
    } catch (e: any) {
      noteError("custom_colab", e?.message || "Connection failed");
    }
  }

  // 2. Google Gemini 2.5 Flash Free Tier
  try {
    const geminiText = await tryGemini(governedReq);
    if (geminiText) {
      return finish(geminiText, "Gemini 2.5 Flash");
    }
  } catch (e: any) {
    noteError("gemini", e?.message || "Failed");
  }

  // 3. Groq Free Tier
  const groqKey = (process.env.GROQ_API_KEY || "").trim();
  if (groqKey) {
    try {
      const groqText = await tryOpenAiCompatible({
        id: "groq",
        url: "https://api.groq.com/openai/v1/chat/completions",
        apiKey: groqKey,
        model: "llama-3.3-70b-versatile",
        req: governedReq,
      });
      if (groqText) {
        return finish(groqText, "Groq Llama 3.3 70B");
      }
    } catch (e: any) {
      noteError("groq", e?.message || "Failed");
    }
  }

  // 4. Cerebras Wafer-Scale Free Tier (1M tokens/day)
  const cerebrasKey = (process.env.CEREBRAS_API_KEY || "").trim();
  if (cerebrasKey) {
    try {
      const cbText = await tryOpenAiCompatible({
        id: "cerebras",
        url: "https://api.cerebras.ai/v1/chat/completions",
        apiKey: cerebrasKey,
        model: "llama-3.3-70b",
        req: governedReq,
      });
      if (cbText) {
        return finish(cbText, "Cerebras Llama 3.3 70B Free");
      }
    } catch (e: any) {
      noteError("cerebras", e?.message || "Failed");
    }
  }

  // 5. Mistral AI Free Tier
  const mistralKey = (process.env.MISTRAL_API_KEY || "").trim();
  if (mistralKey) {
    try {
      const msText = await tryOpenAiCompatible({
        id: "mistral",
        url: "https://api.mistral.ai/v1/chat/completions",
        apiKey: mistralKey,
        model: "mistral-small-latest",
        req: governedReq,
      });
      if (msText) {
        return finish(msText, "Mistral Small Free");
      }
    } catch (e: any) {
      noteError("mistral", e?.message || "Failed");
    }
  }

  // 6. Cloudflare Workers AI Free Tier
  const cfAcct = (process.env.CF_ACCOUNT_ID || "").trim();
  const cfToken = (process.env.CF_API_TOKEN || "").trim();
  if (cfAcct && cfToken) {
    try {
      const cfText = await tryOpenAiCompatible({
        id: "cloudflare",
        url: `https://api.cloudflare.com/client/v4/accounts/${encodeURIComponent(cfAcct)}/ai/v1/chat/completions`,
        apiKey: cfToken,
        model: "@cf/meta/llama-3.3-70b-instruct-fp8-fast",
        req: governedReq,
      });
      if (cfText) {
        return finish(cfText, "Cloudflare Workers AI Free");
      }
    } catch (e: any) {
      noteError("cloudflare", e?.message || "Failed");
    }
  }

  // 4. OpenRouter Free Community Auto-Router
  const openrouterKey = (process.env.OPENROUTER_API_KEY || "").trim();
  if (openrouterKey) {
    try {
      const orText = await tryOpenAiCompatible({
        id: "openrouter",
        url: "https://openrouter.ai/api/v1/chat/completions",
        apiKey: openrouterKey,
        model: "openrouter/free",
        req: governedReq,
        extraHeaders: {
          "HTTP-Referer": "https://www.ifxtrades.com",
          "X-Title": "IFXTrades Institutional Intelligence",
        },
      });
      if (orText) {
        return finish(orText, "OpenRouter Free Auto-Router");
      }
    } catch (e: any) {
      noteError("openrouter", e?.message || "Failed");
    }
  }

  // 5. Hugging Face Free Inference API
  const hfToken = (process.env.HF_API_TOKEN || process.env.HUGGINGFACE_TOKEN || "").trim();
  if (hfToken) {
    try {
      const hfText = await tryOpenAiCompatible({
        id: "huggingface",
        url: "https://router.huggingface.co/v1/chat/completions",
        apiKey: hfToken,
        model: "Qwen/Qwen2.5-72B-Instruct",
        req,
      });
      if (hfText) {
        runtimeConfig.lastProviderUsed = "HuggingFace Qwen 2.5 72B";
        return { text: hfText, provider: "HuggingFace Qwen 2.5 72B", latencyMs: Date.now() - t0 };
      }
    } catch (e: any) {
      noteError("huggingface", e?.message || "Failed");
    }
  }

  runtimeConfig.lastProviderUsed = "Deterministic Engine";
  return null;
}
