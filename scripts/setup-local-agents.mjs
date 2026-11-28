#!/usr/bin/env node
/**
 * Bootstrapper for local zero-cost multi-agent & token-optimization runtimes.
 * Clones verified external tools into `.tools/` (gitignored) so cloning this
 * repository on any fresh machine sets up the local ecosystem identically.
 */

import { execSync } from "node:child_process";
import { existsSync, mkdirSync } from "node:fs";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const __dir = dirname(fileURLToPath(import.meta.url));
const rootDir = resolve(__dir, "..");
const toolsDir = resolve(rootDir, ".tools");

const REPOS = [
  { name: "anybridge", url: "https://github.com/JustVugg/anybridge.git", desc: "WebMCP + Universal DOM Bridge over MCP" },
  { name: "flint", url: "https://github.com/JustVugg/flint.git", desc: "Reversible code/JSON token compressor & persistent memory (Linux/WSL)" },
  { name: "openvurp", url: "https://github.com/openvurp/openvurp.git", desc: "Local multi-agent orchestration wallet (Ollama/Groq/Gemini + Telegram/WhatsApp)" },
  { name: "colibri", url: "https://github.com/JustVugg/colibri.git", desc: "Pure-C local MoE engine (GLM-5.2, DeepSeek V4 Flash, Qwen3-Coder, Kimi K3 on 8GB+ RAM)" },
  { name: "crawl4ai", url: "https://github.com/unclecode/crawl4ai.git", desc: "Open-source zero-cost web crawler & Markdown extractor for agent research" },
];

if (!existsSync(toolsDir)) {
  mkdirSync(toolsDir, { recursive: true });
}

for (const repo of REPOS) {
  const target = resolve(toolsDir, repo.name);
  if (existsSync(target)) {
    console.log(`[setup:agents] ${repo.name} already present -> ${target}`);
    continue;
  }
  console.log(`[setup:agents] Cloning ${repo.name} (${repo.desc})...`);
  execSync(`git clone --depth 1 "${repo.url}" "${target}"`, { stdio: "inherit" });
}

console.log("\n[setup:agents] Local multi-agent tools synced in .tools/");
console.log("  - RTK Token Killer CLI (.tools/bin/rtk.exe): cuts CLI/git/test tokens 60-90%");
console.log("    Download latest Windows zip: https://github.com/rtk-ai/rtk/releases/latest");
console.log("  - OpenVurp UI (Python 3.10+): python -m pip install -e .tools/openvurp && openvurp");
console.log("  - Anybridge MCP (Python 3.10+): python -m pip install -e .tools/anybridge && anybridge serve");
console.log("  - Colibri Local MoE (Windows/Linux): run .tools/colibri/START-HERE.bat");
console.log("  - Crawl4AI (Python 3.10+): python -m pip install -e .tools/crawl4ai");
console.log("  - Flint Context Compressor (Linux/WSL): python3 .tools/flint/install.py");
console.log("  - Agent Skills (.agents/skills): included directly in Git.");
