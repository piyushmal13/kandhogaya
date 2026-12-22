import { describe, expect, it } from "vitest";
import type { Request, Response } from "express";
import { McpController, isAllowedMcpOrigin } from "./handler";
import { MCP_PROTOCOL_VERSION } from "../../shared/contracts/mcp/protocol";

function mockRes() {
  const state: { status: number; body: any } = { status: 200, body: null };
  const res = {
    status(code: number) {
      state.status = code;
      return res;
    },
    json(payload: any) {
      state.body = payload;
      return res;
    },
  } as unknown as Response;
  return { res, state };
}

describe("IFX MCP Streamable HTTP JSON-RPC handler", () => {
  it("supports initialize, ping, and tools/list discovery", async () => {
    const init = mockRes();
    await McpController.handleRpc(
      { body: { jsonrpc: "2.0", id: 1, method: "initialize" } } as Request,
      init.res
    );
    expect(init.state.status).toBe(200);
    expect(init.state.body.result.protocolVersion).toBe(MCP_PROTOCOL_VERSION);

    const list = mockRes();
    await McpController.handleRpc(
      { body: { jsonrpc: "2.0", id: 2, method: "tools/list" } } as Request,
      list.res
    );
    expect(list.state.body.result.tools.length).toBeGreaterThanOrEqual(7);
  });

  it("executes ifx.list_indicators (30 total), position sizing, and secret-redacted audit", async () => {
    const inds = mockRes();
    await McpController.handleRpc(
      { body: { jsonrpc: "2.0", id: 3, method: "tools/call", params: { name: "ifx.list_indicators", arguments: {} } } } as Request,
      inds.res
    );
    const parsedInds = JSON.parse(inds.state.body.result.content[0].text);
    expect(parsedInds.count).toBe(30);

    const lot = mockRes();
    await McpController.handleRpc(
      {
        body: {
          jsonrpc: "2.0",
          id: 4,
          method: "tools/call",
          params: {
            name: "ifx.calculate_position_size",
            arguments: { accountBalanceUsd: 10000, riskPct: 1, stopLossPips: 20 },
          },
        },
      } as Request,
      lot.res
    );
    const parsedLot = JSON.parse(lot.state.body.result.content[0].text);
    expect(parsedLot.riskAmountUsd).toBe(100);
    expect(parsedLot.standardLots).toBe(0.5);

    const audit = mockRes();
    await McpController.handleRpc(
      {
        body: {
          jsonrpc: "2.0",
          id: 5,
          method: "tools/call",
          params: {
            name: "ifx.audit_strategy",
            arguments: { code: 'api_key = "secret_value_12345"\nOrderSend(x,0,0,0);', language: "mql4" },
          },
        },
      } as Request,
      audit.res
    );
    const parsedAudit = JSON.parse(audit.state.body.result.content[0].text);
    expect(parsedAudit.redactionsApplied).toBeGreaterThanOrEqual(1);
    expect(parsedAudit.propFirmSurvivalScore).toBeNull();
    expect(audit.state.body.result.content[0].text).not.toContain("secret_value_12345");
  });

  it("returns 202 Accepted for notifications/initialized and rejects malformed JSON-RPC envelopes", async () => {
    let endCalled = false;
    const notifRes = {
      status(code: number) {
        expect(code).toBe(202);
        return notifRes;
      },
      end() {
        endCalled = true;
        return notifRes;
      },
      json() {
        throw new Error("Notifications must not return JSON body");
      },
    } as unknown as Response;
    await McpController.handleRpc(
      { body: { jsonrpc: "2.0", method: "notifications/initialized" } } as Request,
      notifRes
    );
    expect(endCalled).toBe(true);

    const bad = mockRes();
    await McpController.handleRpc({ body: { hello: "world" } } as Request, bad.res);
    expect(bad.state.status).toBe(400);
    expect(bad.state.body.error.code).toBe(-32600);

    // D-09-01: id-less ping notification receives 202
    let pingEnded = false;
    const pingRes = {
      status(code: number) { expect(code).toBe(202); return pingRes; },
      end() { pingEnded = true; return pingRes; },
    } as unknown as Response;
    await McpController.handleRpc({ body: { jsonrpc: "2.0", method: "ping" } } as Request, pingRes);
    expect(pingEnded).toBe(true);

    // D-09-03: non-object arguments return -32602 instead of coercing to {}
    const badArgs = mockRes();
    await McpController.handleRpc(
      { body: { jsonrpc: "2.0", id: 9, method: "tools/call", params: { name: "ifx.list_indicators", arguments: "bad" } } } as Request,
      badArgs.res
    );
    expect(badArgs.state.status).toBe(400);
    expect(badArgs.state.body.error.code).toBe(-32602);
  });

  it("enforces Origin allowlist on browser requests while allowing absent Origin for CLI/desktop MCP clients (D-09-02)", async () => {
    expect(isAllowedMcpOrigin(undefined)).toBe(true);
    expect(isAllowedMcpOrigin("https://www.ifxtrades.com")).toBe(true);
    expect(isAllowedMcpOrigin("https://ifxtrades.com")).toBe(true);
    expect(isAllowedMcpOrigin("https://preview-abc.ifxtrades.pages.dev")).toBe(true);
    expect(isAllowedMcpOrigin("http://localhost:5173")).toBe(true);
    expect(isAllowedMcpOrigin("http://127.0.0.1:3000")).toBe(true);
    expect(isAllowedMcpOrigin("https://evil.example")).toBe(false);
    expect(isAllowedMcpOrigin("https://ifxtrades.com.evil.example")).toBe(false);
    expect(isAllowedMcpOrigin("http://www.ifxtrades.com")).toBe(false);
    expect(isAllowedMcpOrigin("not-a-url")).toBe(false);

    const blocked = mockRes();
    await McpController.handleRpc(
      {
        headers: { origin: "https://evil.example" },
        body: { jsonrpc: "2.0", id: 10, method: "tools/list" },
      } as unknown as Request,
      blocked.res
    );
    expect(blocked.state.status).toBe(403);
    expect(blocked.state.body.error.message).toMatch(/origin/i);

    const allowed = mockRes();
    await McpController.handleRpc(
      {
        headers: { origin: "https://www.ifxtrades.com" },
        body: { jsonrpc: "2.0", id: 11, method: "ping" },
      } as unknown as Request,
      allowed.res
    );
    expect(allowed.state.status).toBe(200);
  });
});
