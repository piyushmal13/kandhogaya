import React from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { ExecutionPartnersTable } from "./ExecutionPartnersTable";

describe("ExecutionPartnersTable public disclosure", () => {
  const fetchMock = vi.fn();

  beforeEach(() => {
    vi.clearAllMocks();
    vi.stubGlobal("fetch", fetchMock);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("shows an empty state instead of inventing partner terms when no listings are configured", async () => {
    fetchMock.mockResolvedValue({
      ok: true,
      json: async () => ({ partners: [] })
    });

    render(<MemoryRouter><ExecutionPartnersTable /></MemoryRouter>);

    expect(await screen.findByText("No external providers configured")).toBeInTheDocument();
    expect(screen.queryByText("0.0 Pips")).not.toBeInTheDocument();
    expect(screen.queryByText("0.5ms")).not.toBeInTheDocument();
  });

  it("shows configured provider names without exposing unsupported pricing or execution claims", async () => {
    fetchMock.mockResolvedValue({
      ok: true,
      json: async () => ({
        partners: [{
          id: "provider-1",
          broker_name: "Example Markets",
          regulation_tier: "Unverified sample",
          min_spread: "0.0 Pips",
          avg_latency: "0.5ms",
          rebate_per_lot: 99,
          prop_compatible: true,
          ib_tracking_url: "https://example.com/partners"
        }]
      })
    });

    render(<MemoryRouter><ExecutionPartnersTable /></MemoryRouter>);

    expect(await screen.findByText("Example Markets")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Visit external site/i })).toHaveAttribute("href", "https://example.com/partners");
    expect(screen.queryByText("Unverified sample")).not.toBeInTheDocument();
    expect(screen.queryByText("0.0 Pips")).not.toBeInTheDocument();
    expect(screen.queryByText("0.5ms")).not.toBeInTheDocument();
    expect(screen.queryByText("$99.00 / lot")).not.toBeInTheDocument();
  });

  it("does not render non-HTTPS provider URLs as external links", async () => {
    fetchMock.mockResolvedValue({
      ok: true,
      json: async () => ({
        partners: [{
          id: "provider-2",
          broker_name: "Unsafe URL Listing",
          ib_tracking_url: "javascript:alert(1)"
        }]
      })
    });

    render(<MemoryRouter><ExecutionPartnersTable /></MemoryRouter>);

    expect(await screen.findByText("Unsafe URL Listing")).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: /Visit external site/i })).not.toBeInTheDocument();
    expect(screen.getByText("No website configured")).toBeInTheDocument();
  });
});
