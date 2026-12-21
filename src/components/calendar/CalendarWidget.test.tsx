import { fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { MemoryRouter } from "react-router-dom";
import { CalendarWidget } from "./CalendarWidget";

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("CalendarWidget data integrity", () => {
  it("does not fabricate economic releases when the provider is unavailable", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ ok: false, status: 503 }));

    render(
      <MemoryRouter>
        <CalendarWidget />
      </MemoryRouter>,
    );

    expect(await screen.findByText(/Calendar data is temporarily unavailable/)).toBeTruthy();
    expect(screen.queryByText(/FOMC Federal Funds Rate Decision/)).toBeNull();
    expect(screen.queryByText(/Expected Volatility/)).toBeNull();
  });

  it("preserves the provider's release category and source", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({
      ok: true,
      json: async () => [{
        id: "calendar-test-1",
        title: "Example Manufacturing PMI",
        country: "United States",
        currency: "USD",
        impact: "medium",
        scheduled_at: "2030-01-01T13:30:00.000Z",
        actual: null,
        forecast: "51.2",
        previous: "50.8",
        category: "growth",
        source: "ForexFactory",
      }],
    }));

    render(
      <MemoryRouter>
        <CalendarWidget />
      </MemoryRouter>,
    );

    // Default "This Week" horizon excludes far-future releases; "All Releases" displays them.
    fireEvent.click(await screen.findByRole("button", { name: "All Releases" }));

    expect(await screen.findByText("Example Manufacturing PMI")).toBeTruthy();
    expect(screen.getAllByText("Source: ForexFactory").length).toBeGreaterThan(0);
    fireEvent.change(screen.getByPlaceholderText(/Search event, currency, catalyst/), {
      target: { value: "growth" },
    });
    expect(await screen.findByText("Example Manufacturing PMI")).toBeTruthy();
  });
});
