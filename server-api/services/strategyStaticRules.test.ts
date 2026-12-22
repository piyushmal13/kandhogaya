import { describe, expect, it } from "vitest";
import { redactStrategySecrets, scanStrategyCode } from "./strategyStaticRules";

describe("strategyStaticRules secret redaction & line-numbered rules", () => {
  it("masks Telegram tokens, API keys, sync tokens, and emails", () => {
    const src = [
      'string tg = "1234567890:AAH1234567890abcdefghijklmnopqrstuvwxyz";',
      'string api_key = "sk_live_supersecretvalue";',
      'string sync = "ifx_st_abcdefghijklmnop";',
      'string mail = "owner@example.com";',
    ].join("\n");

    const { redacted, findings } = redactStrategySecrets(src);
    expect(redacted).not.toContain("AAH1234567890");
    expect(redacted).not.toContain("sk_live_supersecretvalue");
    expect(redacted).not.toContain("ifx_st_abcdefghijklmnop");
    expect(redacted).not.toContain("owner@example.com");
    expect(findings.length).toBeGreaterThanOrEqual(4);
  });

  it("emits exact line numbers for Pine lookahead, MQL5 retcode, and martingale", () => {
    const pine = [
      "//@version=5",
      "strategy('Demo')",
      "htf = request.security(syminfo.tickerid, 'D', close, lookahead=barmerge.lookahead_on)",
      "plot(htf)",
    ].join("\n");
    const pineScan = scanStrategyCode(pine, "pinescript");
    const lookahead = pineScan.findings.find((f) => f.ruleId === "PINE-001");
    expect(lookahead?.line).toBe(3);
    expect(lookahead?.severity).toBe("CRITICAL");

    const mql5 = [
      "#include <Trade/Trade.mqh>",
      "CTrade trade;",
      "void OnTick() {",
      "  double lot = BaseLot * 2;",
      "  trade.Buy(lot);",
      "}",
    ].join("\n");
    const mql5Scan = scanStrategyCode(mql5, "mql5");
    expect(mql5Scan.findings.find((f) => f.ruleId === "RISK-001")?.line).toBe(4);
    expect(mql5Scan.findings.find((f) => f.ruleId === "MQL5-001")?.line).toBe(5);
    expect(mql5Scan.findings.find((f) => f.ruleId === "RISK-002")).toBeTruthy();
  });

  it("detects Python bare except handlers cleanly", () => {
    const py = [
      "def trade():",
      "  try:",
      "    order_send(sl=1.0)",
      "  except:",
      "    pass",
    ].join("\n");
    const scan = scanStrategyCode(py, "python");
    expect(scan.findings.find((f) => f.ruleId === "PY-001")?.line).toBe(4);
  });

  it("D-09-05 & D-09-06: avoids false positives on ATR multipliers, catches trailing OrderSend 0,0, and masks modern secret prefixes", () => {
    const benign = [
      "/* martingale lot *= 2; */",
      "double atrMultiplier = 1.5;",
      "double sl = atr * 2;",
      "OrderSend(_Symbol, OP_BUY, 0.1, Ask, 3, 0, 0);",
    ].join("\n");
    const benignScan = scanStrategyCode(benign, "mql4");
    expect(benignScan.findings.find((f) => f.ruleId === "RISK-001")).toBeUndefined();
    expect(benignScan.findings.find((f) => f.ruleId === "RISK-002")?.line).toBe(4);

    const secrets = [
      'string a = "AKIA1234567890ABCDEF";',
      'string b = "sk-proj-1234567890abcdef";',
      'string c = "AIzaSyDummyKey1234567890";',
      'string d = "ghp_1234567890abcdefghij";',
      'string e = "postgres://admin:superpass@db.example.com/app";',
    ].join("\n");
    const { redacted, findings } = redactStrategySecrets(secrets);
    expect(redacted).not.toContain("AKIA1234567890ABCDEF");
    expect(redacted).not.toContain("sk-proj-1234567890abcdef");
    expect(redacted).not.toContain("AIzaSyDummyKey1234567890");
    expect(redacted).not.toContain("ghp_1234567890abcdefghij");
    expect(redacted).not.toContain("superpass");
    expect(findings.length).toBeGreaterThanOrEqual(5);
  });
});
