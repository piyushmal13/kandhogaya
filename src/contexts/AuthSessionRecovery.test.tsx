import React from "react";
import { act, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";

type AuthCallback = (event: string, session: any) => void | Promise<void>;

const mockState = vi.hoisted(() => ({
  authCallback: null as AuthCallback | null,
  session: {
    access_token: "test-jwt-token",
    user: {
      id: "user-owner-1",
      email: "owner@ifxtrades.com",
      app_metadata: { role: "admin" },
      user_metadata: { full_name: "Desk Owner" },
    },
  } as any,
}));

vi.mock("../lib/supabase", () => ({
  supabase: {
    auth: {
      getSession: vi.fn(async () => ({ data: { session: mockState.session }, error: null })),
      refreshSession: vi.fn(async () => ({ data: { session: mockState.session }, error: null })),
      onAuthStateChange: vi.fn((cb: AuthCallback) => {
        mockState.authCallback = cb;
        return { data: { subscription: { unsubscribe: vi.fn() } } };
      }),
      signOut: vi.fn(async () => ({ error: null })),
    },
    from: vi.fn(() => ({
      select: () => ({
        eq: () => ({
          maybeSingle: async () => ({
            data: { id: "user-owner-1", email: "owner@ifxtrades.com", role: "admin" },
            error: null,
          }),
          then: (resolve: any) => resolve({ data: [], error: null }),
        }),
      }),
    })),
  },
  safeQuery: vi.fn(async () => []),
  getSupabaseHealth: vi.fn(() => true),
}));

import { AuthProvider, useAuth } from "./AuthContext";

function SessionProbe() {
  const { sessionReady, loading, user, userProfile } = useAuth();
  return (
    <div>
      <span data-testid="ready">{String(sessionReady)}</span>
      <span data-testid="loading">{String(loading)}</span>
      <span data-testid="email">{user?.email || "none"}</span>
      <span data-testid="role">{userProfile?.role || "none"}</span>
    </div>
  );
}

describe("AuthProvider sessionReady deadlock regression", () => {
  beforeEach(() => {
    mockState.authCallback = null;
    mockState.session = {
      access_token: "test-jwt-token",
      user: {
        id: "user-owner-1",
        email: "owner@ifxtrades.com",
        app_metadata: { role: "admin" },
        user_metadata: { full_name: "Desk Owner" },
      },
    };
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => ({
        ok: true,
        json: async () => ({
          success: true,
          data: { authorized: true, isOwner: true, role: "OWNER", permissions: ["all"] },
        }),
      }))
    );
  });

  it("settles sessionReady=true for signed-in users and stays ready after SIGNED_OUT", async () => {
    render(
      <MemoryRouter>
        <AuthProvider>
          <SessionProbe />
        </AuthProvider>
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getByTestId("ready").textContent).toBe("true");
      expect(screen.getByTestId("email").textContent).toBe("owner@ifxtrades.com");
      expect(screen.getByTestId("role").textContent).toBe("admin");
    });

    await act(async () => {
      await mockState.authCallback?.("SIGNED_OUT", null);
    });

    expect(screen.getByTestId("ready").textContent).toBe("true");
    expect(screen.getByTestId("email").textContent).toBe("none");
  });
});
