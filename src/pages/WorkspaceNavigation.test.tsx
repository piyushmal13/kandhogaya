import React from "react";
import { render, cleanup } from "@testing-library/react";
import { screen, fireEvent, waitFor } from "@testing-library/dom";
import { it, expect, vi, afterEach } from "vitest";
import { MemoryRouter } from "react-router-dom";
import { getAccess } from "../core/accessEngine";
import { Dashboard } from "./Dashboard";
import { Mt5BridgePanel } from "../components/journal/Mt5BridgePanel";
const mock = vi.hoisted(() => ({ access: { tradebookPro: false } }));
vi.mock("../contexts/AuthContext", () => ({ useAuth: () => ({ user: { email: "test@example.invalid" }, userProfile: { role: "trader" }, entitlements: [], access: mock.access }) }));
vi.mock("../lib/supabase", () => ({ supabase: { auth: { getSession: async () => ({ data: { session: { access_token: "mock" } } }) } } }));
vi.mock("../core/tracker", () => ({ tracker: { track: () => { } } }));
vi.mock("../components/institutional/PortfolioValue", () => ({ PortfolioValue: () => null }));
vi.mock("../components/institutional/PendingOrders", () => ({ PendingOrders: () => null }));
vi.mock("../components/institutional/WebinarAccessPanel", () => ({ WebinarAccessPanel: () => null }));
vi.mock("../components/site/PageMeta", () => ({ PageMeta: () => null }));
afterEach(() => { cleanup(); vi.unstubAllGlobals(); });
it.each(["paid", "expired", "unrelated"])("direct workspace links %s", async (kind) => {
    mock.access = getAccess({ role: "trader" }, [{ feature: kind === "unrelated" ? "academy" : "tradebook_10_pass", active: true, expires_at: kind === "expired" ? "2020-01-01" : null }]);
    vi.stubGlobal("fetch", async () => Response.json({ success: true, data: { unlocked: false } }));
    render(<MemoryRouter initialEntries={["/dashboard"]}><Dashboard /></MemoryRouter>);
    const group = screen.getByRole("navigation", { name: "Trading workspace" });
    expect(Array.from(group.querySelectorAll("a")).map(el => el.getAttribute("href"))).toEqual(kind === "paid" ? ["/journal?tab=log", "/journal?tab=import", "/journal?tab=edge", "/journal?tab=risk"] : ["/journal", "/calculators", "/algorithms/studio", "/partners"]);
});
it.each([true, false])("MT5 sync state %s", async (ok) => {
    const onTradesSynced = vi.fn();
    vi.stubGlobal("fetch", async (url: string) => url.endsWith("/sync") ? Response.json(ok ? { success: true, data: { synced_count: 1, balance: 200 } } : { success: false, error: "Test failed" }, { status: ok ? 200 : 502 }) : Response.json({ success: true, meta: { cloudReady: true }, data: [{ id: "testing", platform: "MT5", accountLogin: "fixture", brokerServer: "mock", status: "connected", lastSyncAt: null, metaApiConnected: true }] }));
    render(<MemoryRouter><Mt5BridgePanel proUnlocked onRequirePro={() => { }} onTradesSynced={onTradesSynced}/></MemoryRouter>);
    fireEvent.click(await screen.findByRole("button", { name: /Sync History Now for MT5/ }));
    if (ok)
        await waitFor(() => expect(onTradesSynced).toHaveBeenCalledWith({ inserted: 1, balance: 200 }));
    else {
        await screen.findByText("Test failed");
        expect(onTradesSynced).not.toHaveBeenCalled();
    }
});
