import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { runFreeAiWaterfall } from "./freeAiWaterfall";
import { getTokenGovernorReport } from "./aiTokenGovernor";

const ENV_KEYS = [
  "GEMINI_API_KEY",
  "GOOGLE_AI_KEY",
  "VITE_GEMINI_API_KEY",
  "GROQ_API_KEY",
  "CEREBRAS_API_KEY",
  "MISTRAL_API_KEY",
  "CF_ACCOUNT_ID",
  "CF_API_TOKEN",
  "OPENROUTER_API_KEY",
  "HF_API_TOKEN",
  "HUGGINGFACE_TOKEN",
  "CUSTOM_LLM_ENDPOINT_URL",
];

describe("freeAiWaterfall governance and fallback", () => {
  const saved: Record<string, string | undefined> = {};

  beforeEach(() => {
    for (const k of ENV_KEYS) {
      saved[k] = process.env[k];
      delete process.env[k];
    }
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    for (const k of ENV_KEYS) {
      if (saved[k] === undefined) delete process.env[k];
      else process.env[k] = saved[k];
    }
  });

  it("falls back to next provider when output fails validation and accounts reported tokens", async () => {
    process.env.GEMINI_API_KEY = "test-gem";
    process.env.HF_API_TOKEN = "test-hf";

    const before = getTokenGovernorReport().usedTokensToday;
    const fetchMock = vi.fn(async (url: string) => {
      if (url.includes("generativelanguage.googleapis.com")) {
        return {
          ok: true,
          json: async () => ({
            candidates: [{ content: { parts: [{ text: "not-json" }] } }],
            usageMetadata: { promptTokenCount: 100, candidatesTokenCount: 50, totalTokenCount: 150 },
          }),
        };
      }
      return {
        ok: true,
        json: async () => ({
          choices: [{ message: { content: '{"ok":true}' } }],
          usage: { prompt_tokens: 40, completion_tokens: 12, total_tokens: 52 },
        }),
      };
    });
    vi.stubGlobal("fetch", fetchMock);

    const res = await runFreeAiWaterfall({
      systemPrompt: "Return strict JSON",
      userPrompt: `validate-fallback-${Date.now()}`,
      bypassZeroTokenCache: true,
      deadlineMs: 5000,
      validateOutput: (text) => text.includes('"ok":true'),
    });

    expect(res?.provider).toBe("HuggingFace Qwen 2.5 72B");
    expect(res?.text).toBe('{"ok":true}');
    expect(fetchMock).toHaveBeenCalledTimes(2);
    const after = getTokenGovernorReport().usedTokensToday;
    expect(after - before).toBe(52);
  });

  it("returns null without calling fetch when already aborted", async () => {
    process.env.GROQ_API_KEY = "test-groq";
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);

    const ac = new AbortController();
    ac.abort();
    const res = await runFreeAiWaterfall({
      systemPrompt: "Return JSON",
      userPrompt: `aborted-${Date.now()}`,
      bypassZeroTokenCache: true,
      signal: ac.signal,
    });

    expect(res).toBeNull();
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
