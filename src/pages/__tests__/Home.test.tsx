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

describe("IFXTrades editorial homepage", () => {
  it("explains the brand and gives retail and institutional visitors distinct paths", () => {
    renderHome();

    expect(
      screen.getByRole("heading", {
        level: 1,
        name: /a more considered way to navigate the markets/i,
      }),
    ).toBeInTheDocument();

    expect(
      screen.getByRole("link", { name: /trading journal/i }),
    ).toHaveAttribute("href", "/journal");
    expect(
      screen.getByRole("link", { name: /liquidity solutions/i }),
    ).toHaveAttribute("href", "/b2b/liquidity");
    expect(
      screen.getByRole("link", { name: /white-label solutions/i }),
    ).toHaveAttribute("href", "/b2b/white-label");
  });

  it("keeps research, education and webinar discovery available", () => {
    renderHome();

    expect(
      screen.getByRole("link", { name: /read research/i }),
    ).toHaveAttribute("href", "/research");
    expect(
      screen.getByRole("link", { name: /explore education/i }),
    ).toHaveAttribute("href", "/academy");
    expect(screen.getByLabelText("Webinar hub")).toBeInTheDocument();
  });

  it("does not display the retired sample performance and social-proof figures", () => {
    renderHome();

    expect(
      screen.queryByText(/\$18,450\.20|71\.4%|14,800\+|verified desk|free forever/i),
    ).not.toBeInTheDocument();
  });
});
