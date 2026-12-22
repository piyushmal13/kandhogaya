/**
 * IFX MCP Streamable HTTP Express Handler
 * Supports JSON-RPC 2.0 `initialize`, `ping`, `tools/list`, and `tools/call`.
 * Safe stateless read/research transport — zero cross-user secrets or arbitrary execution.
 */

import type { Request, Response } from "express";
import {
  JSON_RPC_ERRORS,
  MCP_PROTOCOL_VERSION,
  MCP_SERVER_NAME,
  MCP_SERVER_VERSION,
  type JsonRpcRequest,
  type JsonRpcResponse,
} from "../../shared/contracts/mcp/protocol";
import { IFX_MCP_TOOLS } from "./tools";

function sendRpc(res: Response, status: number, payload: JsonRpcResponse) {
  return res.status(status).json(payload);
}

export function isAllowedMcpOrigin(originHeader: unknown): boolean {
  if (originHeader === undefined || originHeader === null || originHeader === "") {
    return true;
  }
  const raw = Array.isArray(originHeader) ? originHeader[0] : originHeader;
  if (typeof raw !== "string" || !raw.trim()) return true;
  let parsed: URL;
  try {
    parsed = new URL(raw.trim());
  } catch {
    return false;
  }
  const host = parsed.hostname.toLowerCase();
  if (parsed.protocol === "https:") {
    return (
      host === "ifxtrades.com" ||
      host === "www.ifxtrades.com" ||
      host.endsWith(".ifxtrades.com") ||
      host === "ifxtrades.pages.dev" ||
      host.endsWith(".ifxtrades.pages.dev") ||
      host === "localhost" ||
      host === "127.0.0.1" ||
      host === "::1"
    );
  }
  if (parsed.protocol === "http:") {
    return host === "localhost" || host === "127.0.0.1" || host === "::1";
  }
  return false;
}

export const McpController = {
  getMetadata: async (_req: Request, res: Response) => {
    return res.status(200).json({
      success: true,
      data: {
        name: MCP_SERVER_NAME,
        version: MCP_SERVER_VERSION,
        protocolVersion: MCP_PROTOCOL_VERSION,
        transport: "streamable-http-jsonrpc",
        endpoint: "/api/mcp",
        tools: IFX_MCP_TOOLS.map((t) => ({
          name: t.descriptor.name,
          version: t.descriptor.version,
          access: t.descriptor.access,
          scopes: t.descriptor.scopes,
          description: t.descriptor.description,
        })),
      },
      error: null,
      meta: {},
    });
  },

  handleRpc: async (req: Request, res: Response) => {
    const body = req.body as Partial<JsonRpcRequest> | null;
    const id = body?.id ?? null;

    if (!isAllowedMcpOrigin(req.headers?.origin)) {
      return sendRpc(res, 403, {
        jsonrpc: "2.0",
        id,
        error: {
          code: JSON_RPC_ERRORS.UNAUTHORIZED,
          message: "Disallowed browser origin for MCP endpoint.",
        },
      });
    }

    if (!body || typeof body !== "object" || body.jsonrpc !== "2.0" || typeof body.method !== "string") {
      return sendRpc(res, 400, {
        jsonrpc: "2.0",
        id,
        error: { code: JSON_RPC_ERRORS.INVALID_REQUEST, message: "Invalid JSON-RPC 2.0 request envelope." },
      });
    }

    const method = body.method;
    const isNotification = !("id" in body) || body.id === undefined || body.id === null;
    if (body.params !== undefined && (typeof body.params !== "object" || body.params === null || Array.isArray(body.params))) {
      return sendRpc(res, 400, {
        jsonrpc: "2.0",
        id,
        error: { code: JSON_RPC_ERRORS.INVALID_PARAMS, message: "JSON-RPC params must be an object." },
      });
    }
    const params = body.params && typeof body.params === "object" ? body.params : {};

    // Per MCP Streamable HTTP spec, any valid JSON-RPC 2.0 notification (no id) receives 202 Accepted with no body
    if (isNotification && (method.startsWith("notifications/") || method === "ping")) {
      return res.status(202).end();
    }

    try {
      if (method === "initialize") {
        return sendRpc(res, 200, {
          jsonrpc: "2.0",
          id,
          result: {
            protocolVersion: MCP_PROTOCOL_VERSION,
            capabilities: { tools: { listChanged: false } },
            serverInfo: { name: MCP_SERVER_NAME, version: MCP_SERVER_VERSION },
          },
        });
      }

      if (method === "ping") {
        return sendRpc(res, 200, { jsonrpc: "2.0", id, result: {} });
      }

      if (method === "tools/list") {
        return sendRpc(res, 200, {
          jsonrpc: "2.0",
          id,
          result: {
            tools: IFX_MCP_TOOLS.map((t) => ({
              name: t.descriptor.name,
              description: t.descriptor.description,
              inputSchema: t.descriptor.inputSchema,
            })),
          },
        });
      }

      if (method === "tools/call") {
        const name = typeof params.name === "string" ? params.name : "";
        if (
          params.arguments !== undefined &&
          (typeof params.arguments !== "object" || params.arguments === null || Array.isArray(params.arguments))
        ) {
          return sendRpc(res, 400, {
            jsonrpc: "2.0",
            id,
            error: { code: JSON_RPC_ERRORS.INVALID_PARAMS, message: "Tool arguments must be an object." },
          });
        }
        const args = (params.arguments as Record<string, unknown> | undefined) ?? {};
        const tool = IFX_MCP_TOOLS.find((t) => t.descriptor.name === name);
        if (!tool) {
          return sendRpc(res, 200, {
            jsonrpc: "2.0",
            id,
            error: { code: JSON_RPC_ERRORS.METHOD_NOT_FOUND, message: `Unknown MCP tool '${name}'.` },
          });
        }
        const userId = (req as { user?: { id?: string } }).user?.id;
        if (tool.descriptor.access === "authenticated" && !userId) {
          return sendRpc(res, 401, {
            jsonrpc: "2.0",
            id,
            error: { code: JSON_RPC_ERRORS.UNAUTHORIZED, message: "Authentication required for this tool." },
          });
        }

        const result = await tool.execute(args, { userId });
        return sendRpc(res, 200, { jsonrpc: "2.0", id, result });
      }

      return sendRpc(res, 200, {
        jsonrpc: "2.0",
        id,
        error: { code: JSON_RPC_ERRORS.METHOD_NOT_FOUND, message: `Unsupported MCP method '${method}'.` },
      });
    } catch (err: unknown) {
      return sendRpc(res, 500, {
        jsonrpc: "2.0",
        id,
        error: {
          code: JSON_RPC_ERRORS.INTERNAL_ERROR,
          message: err instanceof Error ? err.message : "MCP execution failure.",
        },
      });
    }
  },
};
