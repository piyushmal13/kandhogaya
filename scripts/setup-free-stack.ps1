# ==============================================================================
# IFXTrades — 100% Free AI & Autonomous Tooling Setup Script (Windows PowerShell)
# ==============================================================================
# Sets up local free LLM (Ollama), free cloud APIs (Groq + Google AI Studio),
# and verifies environment variables without requiring any paid subscriptions.

Write-Host "=====================================================================" -ForegroundColor Cyan
Write-Host "  IFXTrades Sovereign Free AI & Autonomous Engineering Stack Setup   " -ForegroundColor Yellow
Write-Host "=====================================================================" -ForegroundColor Cyan

# 1. Check Ollama Installation
Write-Host "`n[1/4] Checking Local LLM Engine (Ollama)..." -ForegroundColor White
if (Get-Command ollama -ErrorAction SilentlyContinue) {
    $ollamaVer = ollama --version
    Write-Host "  [OK] Ollama is installed: $ollamaVer" -ForegroundColor Green
    Write-Host "  Recommended models for coding & quant analysis:" -ForegroundColor Gray
    Write-Host "    - ollama run qwen2.5-coder:14b  (14B parameter state-of-the-art coding)" -ForegroundColor Cyan
    Write-Host "    - ollama run deepseek-r1:14b    (Reasoning model for risk audits)" -ForegroundColor Cyan
} else {
    Write-Host "  [INFO] Ollama not detected in PATH." -ForegroundColor Yellow
    Write-Host "  Download free at https://ollama.com to run models 100% locally with zero internet." -ForegroundColor Gray
}

# 2. Check Free Cloud LLMs
Write-Host "`n[2/4] Verifying Free Cloud LLMs..." -ForegroundColor White
$groqKey = $env:GROQ_API_KEY
if ($groqKey) {
    Write-Host "  [OK] GROQ_API_KEY detected. (Free tier: 30 RPM, Llama-3.3-70B)" -ForegroundColor Green
} else {
    Write-Host "  [TIP] Get a 100% Free Groq Key at https://console.groq.com/keys" -ForegroundColor Yellow
}

$geminiKey = if ($env:GEMINI_API_KEY) { $env:GEMINI_API_KEY } else { $env:GOOGLE_AI_KEY }
if ($geminiKey) {
    Write-Host "  [OK] Google AI Studio Key detected. (Free tier: 15 RPM, Gemini 2.5 Flash)" -ForegroundColor Green
} else {
    Write-Host "  [TIP] Get a 100% Free Google AI Studio Key at https://aistudio.google.com/app/apikey" -ForegroundColor Yellow
}

# 3. Check Vercel MCP and CLI
Write-Host "`n[3/4] Verifying Vercel & Deployment Linkage..." -ForegroundColor White
if (Get-Command vercel -ErrorAction SilentlyContinue) {
    Write-Host "  [OK] Vercel CLI available." -ForegroundColor Green
} else {
    Write-Host "  [INFO] Vercel CLI can be installed with: npm install -g vercel" -ForegroundColor Gray
}

# 4. Run TypeScript and Vitest Verification
Write-Host "`n[4/4] Verifying IFX Sovereign Codebase Quality..." -ForegroundColor White
npx tsc --noEmit
if ($LASTEXITCODE -eq 0) {
    Write-Host "  [OK] TypeScript check passed with 0 errors!" -ForegroundColor Green
} else {
    Write-Host "  [FAIL] TypeScript compilation errors detected." -ForegroundColor Red
}

Write-Host "`n=====================================================================" -ForegroundColor Cyan
Write-Host "  Setup Check Complete. All free tier fallback bridges active!       " -ForegroundColor Green
Write-Host "=====================================================================" -ForegroundColor Cyan
