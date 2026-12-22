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

      const MAX_SOURCE_CHARS = 200_000;
      if (!code || typeof code !== 'string' || code.trim().length < 10) {
        res.status(400).json({
          success: false,
          error: "Invalid strategy code provided. Please provide valid MQL5, Pine Script, or Python source code."
        });
        return;
      }
      if (code.length > MAX_SOURCE_CHARS) {
        res.status(413).json({
          success: false,
          error: `Source exceeds the ${MAX_SOURCE_CHARS.toLocaleString()} character static scan limit. Submit a smaller excerpt.`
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
        error: "Internal strategy audit failure"
      });
    }
  }
}
