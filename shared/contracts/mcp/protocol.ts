/**
 * IFX Model Context Protocol (MCP) — Shared JSON-RPC 2.0 Contract
 * Streamable HTTP transport contract (zero external SDK dependency).
 */

export const MCP_PROTOCOL_VERSION = "2025-03-26";
export const MCP_SERVER_NAME = "ifxtrades-mcp";
export const MCP_SERVER_VERSION = "1.0.0";

export interface JsonRpcRequest {
  jsonrpc: "2.0";
  id?: string | number | null;
  method: string;
  params?: Record<string, unknown>;
}

export interface JsonRpcErrorObject {
  code: number;
  message: string;
  data?: unknown;
}

export interface JsonRpcResponse {
  jsonrpc: "2.0";
  id: string | number | null;
  result?: unknown;
  error?: JsonRpcErrorObject;
}

export interface McpToolDescriptor {
  name: string;
  version: string;
  description: string;
  access: "public" | "authenticated";
  scopes: string[];
  timeoutMs: number;
  inputSchema: Record<string, unknown>;
}

export interface McpToolCallResult {
  content: Array<{ type: "text"; text: string }>;
  isError?: boolean;
  meta?: {
    tool: string;
    version: string;
    source: string;
    latencyMs: number;
  };
}

export const JSON_RPC_ERRORS = {
  PARSE_ERROR: -32700,
  INVALID_REQUEST: -32600,
  METHOD_NOT_FOUND: -32601,
  INVALID_PARAMS: -32602,
  INTERNAL_ERROR: -32603,
  UNAUTHORIZED: -32001,
  TIMEOUT: -32002,
} as const;
