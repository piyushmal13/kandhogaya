import React from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { Navbar } from "../Navbar";

vi.mock("../../../contexts/AuthContext", () => ({
  useAuth: () => ({
    user: null,
    logout: vi.fn(),
  }),
}));

afterEach(() => cleanup());

const renderNavbar = () =>
  render(
    <MemoryRouter initialEntries={["/"]}>
      <Navbar />
    </MemoryRouter>,
  );

describe("IFXTrades navigation", () => {
  it("uses the original IFX logo asset in the brand lockup", () => {
    renderNavbar();

    const brandLink = screen.getByRole("link", { name: "IFXTrades home" });
    expect(brandLink).toHaveAttribute("href", "/");
    const brandImage = brandLink.querySelector("img");
    expect(brandImage).not.toBeNull();
    expect(brandImage).toHaveAttribute("src", "/logo.png");
  });

  it("exposes a labelled mobile navigation and dismisses it with Escape", () => {
    renderNavbar();

    fireEvent.click(screen.getByRole("button", { name: "Open navigation" }));
    const mobileNavigation = screen.getByRole("navigation", {
      name: "Mobile navigation",
    });
    expect(mobileNavigation).toBeInTheDocument();
    expect(
      within(mobileNavigation).getByRole("link", { name: /business solutions/i }),
    ).toHaveAttribute("href", "/b2b/liquidity");

    fireEvent.keyDown(window, { key: "Escape" });
    expect(
      screen.getByRole("button", { name: "Open navigation" }),
    ).toBeInTheDocument();
  });
});
