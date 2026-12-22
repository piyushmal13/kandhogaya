import React from "react";
import fs from "node:fs";
import path from "node:path";
import { MemoryRouter, useLocation } from "react-router-dom";
import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

vi.mock("../pages/Home", () => ({
  default: () => <div data-testid="home-page">Home</div>,
}));

vi.mock("../pages/Login", () => ({
  Login: () => {
    const location = useLocation();
    return (
      <div data-testid="login-page">
        <span data-testid="pathname">{location.pathname}</span>
        <span data-testid="search">{location.search}</span>
        <span data-testid="hash">{location.hash}</span>
        <span data-testid="state">{JSON.stringify(location.state ?? null)}</span>
      </div>
    );
  },
}));

vi.mock("../pages/Error", () => ({
  InstitutionalError: () => <div data-testid="error-404">404 Lost</div>,
}));

vi.mock("../pages/TradingJournal", () => ({
  TradingJournal: () => {
    const location = useLocation();
    return <div data-testid="journal-page">{location.pathname}{location.search}</div>;
  },
}));

import { AnimatedRoutes } from "../App";

describe("App sign-in route registrations and Pages routing", () => {
  it.each(["/sign-in", "/signin"])(
    "routes %s via actual App AnimatedRoutes to /login preserving query, hash, and router state",
    async (entryPath) => {
      render(
        <MemoryRouter
          initialEntries={[
            {
              pathname: entryPath,
              search: "?tab=signup&next=%2Fjournal",
              hash: "#access_token=test-token",
              state: { from: "/journal", reason: "session_expired" },
            },
          ]}
        >
          <AnimatedRoutes />
        </MemoryRouter>
      );

      expect(await screen.findByTestId("login-page")).toBeInTheDocument();
      expect(screen.queryByTestId("error-404")).not.toBeInTheDocument();
      expect(screen.getByTestId("pathname").textContent).toBe("/login");
      expect(screen.getByTestId("search").textContent).toBe("?tab=signup&next=%2Fjournal");
      expect(screen.getByTestId("hash").textContent).toBe("#access_token=test-token");
      expect(screen.getByTestId("state").textContent).toBe(
        JSON.stringify({ from: "/journal", reason: "session_expired" })
      );
    }
  );

  it("includes /sb/* in public/_routes.json so Cloudflare Pages invokes the auth proxy", () => {
    const routesPath = path.resolve(process.cwd(), "public/_routes.json");
    const routes = JSON.parse(fs.readFileSync(routesPath, "utf8")) as {
      include: string[];
      exclude: string[];
    };
    expect(routes.include).toContain("/sb/*");
    expect(routes.include).toContain("/api/*");
  });

  it("preserves supported Tradebook tabs and excludes private fields and redirect targets", async () => {
    render(
      <MemoryRouter initialEntries={["/tradebook/?tab=risk&upgrade=pro&lots=0.5&sl=20&next=https://example.com"]}>
        <AnimatedRoutes />
      </MemoryRouter>,
    );
    expect(await screen.findByTestId("journal-page")).toHaveTextContent(/^\/journal\?tab=risk&upgrade=pro$/);
  });
});
