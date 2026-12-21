import { Request, Response } from 'express';
import { runFreeAiWaterfall } from '../services/freeAiWaterfall';
import { redactStrategySecrets, scanStrategyCode, type SupportedStrategyLang } from '../services/strategyStaticRules';

export interface StrategyAuditRequest {
  code: string;
  strategyType?: 'mql4' | 'mql5' | 'pinescript' | 'python';
  targetAccount?: 'prop_firm' | 'institutional_compounding' | 'retail';
}

export interface StrategyAuditResponse {
  success: boolean;
  modelUsed: string;
  analysisStatus?: 'STATIC_ANALYSIS' | 'MODEL_ASSISTED' | 'PARTIAL_COVERAGE' | 'INSUFFICIENT_EVIDENCE' | 'UNAVAILABLE';
  redactionsApplied?: number;
  coverage?: {
    analyzedChars: number;
    totalChars: number;
    truncated: boolean;
    coveragePct: number;
  };
  scorecard: {
    propFirmSurvivalScore: number | null; // null when no simulation evidence exists
    isPropFirmSafe: boolean | null; // null when static scan cannot prove safety
    spreadSlippageSensitivity: 'LOW' | 'MODERATE' | 'HIGH' | 'CRITICAL';
    newsSpikeExposure: 'MINIMAL' | 'GUARDED' | 'MODERATE' | 'SEVERE';
    estimatedMaxDrawdown: string;
    detectedType: string;
  };
  vulnerabilities: Array<{
    severity: 'CRITICAL' | 'WARNING' | 'NOTICE';
    title: string;
    description: string;
    ruleId?: string;
    line?: number;
    evidence?: string;
    fix?: string;
  }>;
  institutionalFixes: Array<{
    title: string;
    recommendation: string;
    codeSnippet?: string;
  }>;
  executiveSummary: string;
}

export class StrategyAuditorController {
  static async auditStrategy(req: Request, res: Response): Promise<void> {
    try {
      const { code, strategyType = 'mql5', targetAccount = 'prop_firm' } = req.body as StrategyAuditRequest;

      if (!code || typeof code !== 'string' || code.trim().length < 10) {
        res.status(400).json({
          success: false,
          error: "Invalid strategy code provided. Please provide valid MQL5, Pine Script, or Python source code."
        });
        return;
      }

      // Always redact secrets/tokens/emails before sending source to external AI providers
      const { redacted, findings: redactions } = redactStrategySecrets(code);
      const MAX_PROMPT_CHARS = 12_000;
      const truncated = redacted.length > MAX_PROMPT_CHARS;
      const analyzedChars = Math.min(redacted.length, MAX_PROMPT_CHARS);
      const coverage = {
        analyzedChars,
        totalChars: redacted.length,
        truncated,
        coveragePct: redacted.length > 0 ? Math.round((analyzedChars / redacted.length) * 100) : 100,
      };
      const aiPrompt = `Audit the following ${strategyType} algorithm for ${targetAccount} risk controls, spread/slippage sensitivity, and news exposure.${truncated ? ` NOTE: Source truncated to first ${MAX_PROMPT_CHARS} of ${redacted.length} chars.` : ""}\n\nSOURCE:\n${redacted.slice(0, MAX_PROMPT_CHARS)}\n\nNever invent numerical max drawdown percentages or claim prop-firm safety without simulation evidence. Respond ONLY with strict JSON matching StrategyAuditResponse.`;
      const wf = await runFreeAiWaterfall({
        systemPrompt: "You are an institutional quantitative risk auditor at IFXTrades. Return strict JSON matching StrategyAuditResponse.",
        userPrompt: aiPrompt,
        temperature: 0.1,
        maxTokens: 1500,
        jsonMode: true,
        deadlineMs: 18_000,
        validateOutput: (text) => {
          try {
            const parsed = JSON.parse(text.replace(/^```json\s*/i, "").replace(/```\s*$/i, "").trim());
            return Boolean(parsed && typeof parsed === "object" && parsed.scorecard && typeof parsed.scorecard === "object");
          } catch {
            return false;
          }
        },
      });

      if (wf?.text) {
        try {
          const parsed = JSON.parse(wf.text.replace(/^```json\s*/i, "").replace(/```\s*$/i, "").trim());
          if (parsed?.scorecard) {
            res.status(200).json({
              ...parsed,
              success: true,
              modelUsed: wf.provider,
              analysisStatus: truncated ? "PARTIAL_COVERAGE" : "MODEL_ASSISTED",
              redactionsApplied: redactions.length,
              coverage,
              scorecard: {
                ...parsed.scorecard,
                propFirmSurvivalScore: null,
                isPropFirmSafe: null,
                estimatedMaxDrawdown: "Requires historical simulation (code scan only)",
              },
            });
            return;
          }
        } catch {
          // Fall back cleanly to deterministic static AST engine
        }
      }

      const lang: SupportedStrategyLang =
        strategyType === 'mql4' || strategyType === 'pinescript' || strategyType === 'python'
          ? strategyType
          : 'mql5';
      const structured = scanStrategyCode(code, lang);
      const hasCritical = structured.findings.some((f) => f.severity === 'CRITICAL');
      const staticVulns = structured.findings.map((f) => ({
        severity: f.severity,
        title: f.title,
        description: f.description,
        ruleId: f.ruleId,
        line: f.line,
        evidence: f.evidence,
        fix: f.fix,
      }));
      const staticFixes = structured.findings.map((f) => ({
        title: `${f.ruleId}: ${f.title}`,
        recommendation: f.fix,
        codeSnippet: f.codeSnippet,
      }));
      const hasSpreadWarning = structured.findings.some((f) => f.ruleId === 'RISK-003');
      const hasNewsWarning = structured.findings.some((f) => f.ruleId === 'RISK-004');
      const staticResult: StrategyAuditResponse = {
        success: true,
        modelUsed: 'IFXTrades Static Rule Engine v1 (No Simulation Run)',
        analysisStatus: 'STATIC_ANALYSIS',
        redactionsApplied: structured.redactions.length,
        coverage,
        scorecard: {
          propFirmSurvivalScore: null,
          isPropFirmSafe: hasCritical ? false : null,
          spreadSlippageSensitivity: hasSpreadWarning ? 'HIGH' : 'LOW',
          newsSpikeExposure: hasNewsWarning ? 'SEVERE' : 'GUARDED',
          estimatedMaxDrawdown: 'Requires historical simulation (static scan only)',
          detectedType: `${lang.toUpperCase()} ${structured.findings.some((f) => f.ruleId === 'RISK-001') ? 'Grid/Martingale' : 'Algorithmic Strategy'}`,
        },
        vulnerabilities: staticVulns,
        institutionalFixes: staticFixes,
        executiveSummary: `Static non-executing scan checked ${coverage.analyzedChars} chars across ${lang.toUpperCase()} rules (${structured.findings.length} finding(s), ${structured.redactions.length} secret(s) redacted). No monetary drawdown or prop-firm safety guarantee can be computed without historical simulation.`,
      };
      res.status(200).json(staticResult);
    } catch (err: any) {
      console.error("[StrategyAuditorController] Audit error:", err);
      res.status(500).json({
        success: false,
        error: "Internal strategy audit failure",
        message: err.message
      });
    }
  }

  private static async callGroqAudit(
    code: string,
    strategyType: string,
    targetAccount: string,
    apiKey: string
  ): Promise<StrategyAuditResponse | null> {
    const prompt = `You are a Quantitative Risk Architect and Institutional Trading Systems Auditor at IFXTrades.
Audit the following algorithmic trading code for prop firm survival (<4.5% max drawdown), spread/slippage fragility, and news risk.

CODE LANGUAGE: ${strategyType}
TARGET ACCOUNT TYPE: ${targetAccount}

SOURCE CODE:
\`\`\`
${code.slice(0, 4000)}
\`\`\`

Respond ONLY with valid, raw JSON matching this TypeScript interface (no markdown fences, no conversational preface):
{
  "success": true,
  "modelUsed": "Groq Llama-3.3-70B Institutional Risk Engine",
  "scorecard": {
    "propFirmSurvivalScore": number (0 to 100),
    "isPropFirmSafe": boolean,
    "spreadSlippageSensitivity": "LOW" | "MODERATE" | "HIGH" | "CRITICAL",
    "newsSpikeExposure": "MINIMAL" | "GUARDED" | "MODERATE" | "SEVERE",
    "estimatedMaxDrawdown": string (e.g. "< 3.8%" or "18.4% Uncapped"),
    "detectedType": string
  },
  "vulnerabilities": [
    {
      "severity": "CRITICAL" | "WARNING" | "NOTICE",
      "title": string,
      "description": string
    }
  ],
  "institutionalFixes": [
    {
      "title": string,
      "recommendation": string,
      "codeSnippet": string
    }
  ],
  "executiveSummary": string
}`;

    const response = await fetch("https://api.groq.com/openai/v1/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${apiKey}`
      },
      body: JSON.stringify({
        model: "llama-3.3-70b-versatile",
        messages: [
          { role: "system", content: "You are an automated institutional quantitative risk auditor. Always output pure, strict JSON." },
          { role: "user", content: prompt }
        ],
        temperature: 0.1,
        max_tokens: 1500
      })
    });

    if (!response.ok) {
      throw new Error(`Groq HTTP error: ${response.status} ${response.statusText}`);
    }

    const data: any = await response.json();
    const content = data?.choices?.[0]?.message?.content;
    if (!content) return null;

    // Parse JSON safely
    const cleanJson = content.replace(/^```json\s*/i, '').replace(/```\s*$/i, '').trim();
    return JSON.parse(cleanJson);
  }

  private static runStaticAudit(
    code: string,
    strategyType: string,
    targetAccount: string
  ): StrategyAuditResponse {
    const lower = code.toLowerCase();
    const vulnerabilities: StrategyAuditResponse['vulnerabilities'] = [];
    const fixes: StrategyAuditResponse['institutionalFixes'] = [];

    let hasMartingale = false;
    let hasMissingStopLoss = false;
    let hasNewsFilter = lower.includes("news") || lower.includes("calendar") || lower.includes("nfp") || lower.includes("cpi");
    let hasSlippageCheck = lower.includes("slippage") || lower.includes("deviation") || lower.includes("spread");

    // 1. Martingale / Grid multiplier detection
    if (
      lower.includes("martingale") ||
      lower.includes("multiplier") ||
      lower.includes("* 2") ||
      lower.includes("*= 2") ||
      lower.includes("grid_step") ||
      lower.includes("orderlots *")
    ) {
      hasMartingale = true;
      vulnerabilities.push({
        severity: "CRITICAL",
        title: "Exponential Martingale / Uncapped Grid Mechanism Detected",
        description: "The algorithm scales trade sizing upward following adverse market movements. Tail-risk streaks can rapidly breach daily loss limits."
      });
      fixes.push({
        title: "Replace Position Multipliers with Constant Fractional Volatility Sizing",
        recommendation: "Compute lot size dynamically based on 14-period Average True Range (ATR) risking strictly 0.25% - 0.50% of account equity per position.",
        codeSnippet: "// Institutional Volatility Sizing\ndouble riskAmount = AccountInfoDouble(ACCOUNT_BALANCE) * 0.005;\ndouble atrValue = iATR(_Symbol, _Period, 14, 0);\ndouble lotSize = MathMin(MaxLot, NormalizeDouble(riskAmount / (atrValue * 100000), 2));"
      });
    }

    // 2. StopLoss check (now covers mql5, pinescript, and python)
    if (
      (strategyType === "mql5" && (lower.includes("sl = 0") || lower.includes("stoploss = 0") || !lower.includes("stoploss"))) ||
      (strategyType === "pinescript" && !lower.includes("stop") && !lower.includes("loss")) ||
      (strategyType === "python" && !lower.includes("stop_loss") && !lower.includes("stoploss") && !lower.includes("sl_"))
    ) {
      hasMissingStopLoss = true;
      vulnerabilities.push({
        severity: "CRITICAL",
        title: "Absence of Hard-Coded Terminal StopLoss",
        description: "No explicit stop-loss directive was detected in static source inspection. Liquidity gaps or disconnects leave positions exposed."
      });
      fixes.push({
        title: "Enforce Immediate StopLoss at OrderSend Ticket Creation",
        recommendation: "Submit stop-loss directly to the broker matching engine on initial order fill rather than relying on software loops.",
        codeSnippet: "// Enforce Hard StopLoss on Ticket Creation\nMqlTradeRequest request;\nrequest.action = TRADE_ACTION_DEAL;\nrequest.sl = NormalizeDouble(price - (atr * 1.5), _Digits);"
      });
    }

    // 3. High-Impact Macro News Filter Check
    if (!hasNewsFilter) {
      vulnerabilities.push({
        severity: "WARNING",
        title: "No Automated Macro News Kill-Switch Detected",
        description: "No filter for US NFP, CPI, or FOMC announcements was detected. Releases can cause sharp spread widening and slippage."
      });
      fixes.push({
        title: "Implement High-Impact News Pause Gate",
        recommendation: "Disable new order submission 15 minutes before and 30 minutes after major tier-1 macroeconomic releases.",
        codeSnippet: "if (IsMacroReleasePending(15)) {\n    Print(\"[IFX SHIELD]: Suspending execution during Tier-1 Macro Release\");\n    return;\n}"
      });
    }

    // 4. Slippage / Spread Tolerance Check
    if (!hasSlippageCheck) {
      vulnerabilities.push({
        severity: "WARNING",
        title: "Unbounded Spread & Slippage Execution Tolerance",
        description: "No explicit spread or slippage check was detected before entries."
      });
      fixes.push({
        title: "Cap Maximum Spread Tolerance",
        recommendation: "Check current bid-ask spread before every order submission and abort if spread exceeds your execution limit.",
        codeSnippet: "long currentSpread = SymbolInfoInteger(_Symbol, SYMBOL_SPREAD);\nif (currentSpread > MaxSpreadAllowed) {\n    Print(\"[SPREAD GATE]: Current spread exceeds threshold. Aborting entry.\");\n    return;\n}"
      });
    }

    const spreadSensitivity = hasSlippageCheck ? "LOW" : "HIGH";
    const newsExposure = hasNewsFilter ? "GUARDED" : "SEVERE";
    const hasCritical = hasMartingale || hasMissingStopLoss;

    return {
      success: true,
      modelUsed: "IFXTrades Static Pattern Scanner (No Simulation Run)",
      analysisStatus: "STATIC_ANALYSIS",
      coverage: {
        analyzedChars: code.length,
        totalChars: code.length,
        truncated: false,
        coveragePct: 100,
      },
      scorecard: {
        propFirmSurvivalScore: null,
        isPropFirmSafe: hasCritical ? false : null,
        spreadSlippageSensitivity: spreadSensitivity,
        newsSpikeExposure: newsExposure,
        estimatedMaxDrawdown: "Requires historical simulation (static scan only)",
        detectedType: `${strategyType.toUpperCase()} ${hasMartingale ? 'Grid/Martingale' : 'Algorithmic Strategy'}`
      },
      vulnerabilities,
      institutionalFixes: fixes,
      executiveSummary: hasCritical
        ? "Static scan detected critical risk patterns (martingale/grid scaling or missing stop-loss keyword). Run a verified historical backtest before drawing any drawdown conclusion."
        : "Static pattern scan found no martingale or missing stop-loss patterns, but code inspection alone CANNOT certify prop-firm compliance or expected drawdown. Verify with historical simulation."
    };
  }
}
