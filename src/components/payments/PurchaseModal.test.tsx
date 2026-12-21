import React from "react";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { PurchaseModal } from "./PurchaseModal";

vi.mock("../../contexts/AuthContext", () => ({
  useAuth: () => ({
    user: { email: "trader@example.com" },
    userProfile: { isPro: false },
    access: { tradebookPro: false },
  }),
}));

vi.mock("../../lib/tracking", () => ({
  trackConversion: vi.fn(),
}));

afterEach(() => {
  vi.unstubAllGlobals();
  localStorage.clear();
});

describe("PurchaseModal coupon apply & activation regressions", () => {
  it("handles legacy discountedPriceUsd payload without crashing into ErrorBoundary and activates 100% coupon", async () => {
    const onUnlocked = vi.fn();
    const proChangedListener = vi.fn();
    globalThis.addEventListener("ifx:pro-status-changed", proChangedListener);

    const fetchMock = vi.fn(async (url: string) => {
      if (url.includes("/api/payments/dodo/config")) {
        return { ok: true, json: async () => ({ success: true, data: { enabled: false, configured: false, env: "test" } }) };
      }
      if (url.includes("/api/coupons/validate")) {
        // Legacy shape WITHOUT finalAmountUsd previously caused undefined.toFixed(2) -> ERR-* crash
        return {
          ok: true,
          json: async () => ({
            success: true,
            data: {
              code: "VIP100",
              discountPct: 100,
              discountedPriceUsd: 0,
              freeUnlock: true,
            },
          }),
        };
      }
      if (url.includes("/api/coupons/redeem")) {
        return {
          ok: true,
          json: async () => ({
            success: true,
            data: {
              unlocked: true,
              subscription: { expiresAt: "2027-01-20T00:00:00.000Z" },
            },
          }),
        };
      }
      return { ok: false, json: async () => ({ success: false }) };
    });
    vi.stubGlobal("fetch", fetchMock);

    render(
      <PurchaseModal
        plan="IFX Quant Tradebook Pro Pass"
        amount={10}
        productId="tradebook_10_pass"
        onClose={() => {}}
        onUnlocked={onUnlocked}
      />,
    );

    fireEvent.change(screen.getByLabelText(/Promo code/i), { target: { value: "vip100" } });
    fireEvent.click(screen.getByRole("button", { name: "Apply" }));

    expect(await screen.findByText(/Coupon VIP100 applied: 100% off \(\$0\.00 USD due\)/i)).toBeInTheDocument();
    const activateBtn = screen.getByRole("button", { name: /Activate free 30-day Pro pass/i });
    fireEvent.click(activateBtn);

    await waitFor(() => {
      expect(screen.getByText(/30-day Pro access activated/i)).toBeInTheDocument();
    });
    expect(onUnlocked).toHaveBeenCalledTimes(1);
    expect(proChangedListener).toHaveBeenCalledTimes(1);
    expect(localStorage.getItem("ifx_tradebook_unlocked")).toContain("VIP100");

    globalThis.removeEventListener("ifx:pro-status-changed", proChangedListener);
  });

  it("computes partial discount fallback safely for Academy $99 checkout", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string) => {
        if (url.includes("/api/payments/dodo/config")) {
          return { ok: true, json: async () => ({ success: true, data: { enabled: false, configured: false } }) };
        }
        if (url.includes("/api/coupons/validate")) {
          return {
            ok: true,
            json: async () => ({
              success: true,
              data: { code: "ACAD20", discountPct: 20 },
            }),
          };
        }
        return { ok: false, json: async () => ({}) };
      }),
    );

    render(
      <PurchaseModal
        plan="IFX Academy Cohort Pass"
        amount={99}
        productId="academy_full_99"
        onClose={() => {}}
      />,
    );

    fireEvent.change(screen.getByLabelText(/Promo code/i), { target: { value: "ACAD20" } });
    fireEvent.click(screen.getByRole("button", { name: "Apply" }));

    expect(await screen.findByText(/Coupon ACAD20 applied: 20% off \(\$79\.20 USD due\)/i)).toBeInTheDocument();
  });

  it("shows clean alert instead of crashing when coupon response contains invalid discountPct", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string) => {
        if (url.includes("/api/payments/dodo/config")) {
          return { ok: true, json: async () => ({ success: true, data: { enabled: false, configured: false } }) };
        }
        if (url.includes("/api/coupons/validate")) {
          return {
            ok: true,
            json: async () => ({
              success: true,
              data: { code: "BAD", discountPct: "oops" },
            }),
          };
        }
        return { ok: false, json: async () => ({}) };
      }),
    );

    render(
      <PurchaseModal
        plan="IFX Quant Tradebook Pro Pass"
        amount={10}
        productId="tradebook_10_pass"
        onClose={() => {}}
      />,
    );

    fireEvent.change(screen.getByLabelText(/Promo code/i), { target: { value: "BAD" } });
    fireEvent.click(screen.getByRole("button", { name: "Apply" }));

    expect(await screen.findByRole("alert")).toHaveTextContent(/Unable to apply coupon discount/i);
  });
});
