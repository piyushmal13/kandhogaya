import React from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import Home from "../Home";

vi.mock("../../components/site/PageMeta", () => ({
  PageMeta: () => null,
}));

vi.mock("../../components/events/WebinarHub", () => ({
  WebinarHub: () => <div aria-label="Webinar hub">Session listings</div>,
}));

afterEach(() => cleanup());

const renderHome = () =>
  render(
    <MemoryRouter initialEntries={["/"]}>
      <Home />
    </MemoryRouter>,
  );

describe("IFXTrades company homepage", () => {
  it("positions IFXTrades clearly and gives traders and financial firms distinct paths", () => {
    renderHome();

    expect(
      screen.getByRole("heading", {
        level: 1,
        name: /a clearer view of the markets.*a more considered way to trade/i,
      }),
    ).toBeInTheDocument();

    expect(
      screen.getAllByRole("link", { name: /trading journal/i }).every(
        (link) => link.getAttribute("href") === "/journal",
      ),
    ).toBe(true);
    expect(
      screen.getAllByRole("link", { name: /business solutions/i }).every(
        (link) => link.getAttribute("href") === "/solutions",
      ),
    ).toBe(true);
    expect(
      screen.getByRole("link", { name: /broker enquiries/i }),
    ).toHaveAttribute("href", "/brokers");
  });

  it("surfaces the real product pathways without presenting a mock terminal as live data", () => {
    renderHome();

    expect(
      screen.getByRole("link", { name: /explore markets/i }),
    ).toHaveAttribute("href", "/intelligence");
    expect(
      screen.getByRole("link", { name: /explore platforms/i }),
    ).toHaveAttribute("href", "/platforms");
    expect(
      screen.getByText(/product navigation preview · not a live trading screen/i),
    ).toBeInTheDocument();
  });

  it("keeps research, education and webinar discovery available", () => {
    renderHome();

    expect(
      screen.getByRole("link", { name: /browse the research library/i }),
    ).toHaveAttribute("href", "/research");
    expect(
      screen.getByRole("link", { name: /explore education/i }),
    ).toHaveAttribute("href", "/academy");
    expect(screen.getByText("Session listings")).toBeInTheDocument();
  });

  it("does not display retired sample performance and social-proof figures", () => {
    renderHome();

    expect(
      screen.queryByText(/\$18,450\.20|71\.4%|14,800\+|verified desk|free forever/i),
    ).not.toBeInTheDocument();
  });
});
