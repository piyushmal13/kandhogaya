import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it, vi } from "vitest";
import { Community } from "./Community";
import { fetchPublicSiteConfigShared } from "../lib/siteConfigCache";

vi.mock("../lib/siteConfigCache", () => ({
  fetchPublicSiteConfigShared: vi.fn(),
}));
vi.mock("../components/ads/BrokerSponsorSlot", () => ({ BrokerSponsorSlot: () => null }));
vi.mock("../components/site/PageMeta", () => ({ PageMeta: () => null }));

describe("Community maintenance", () => {
  it("shows the status and preserves links without offering to post or vote", async () => {
    vi.mocked(fetchPublicSiteConfigShared).mockResolvedValue({
      community: {
        telegram_url: "https://t.me/ifx_fixture",
        telegram_label: "Desk Telegram",
      },
    });

    render(<MemoryRouter><Community /></MemoryRouter>);

    expect(screen.getByText("Community discussions and chat are temporarily unavailable.")).toBeInTheDocument();
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
    expect(screen.queryByRole("textbox")).not.toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Desk research" })).toHaveAttribute("href", "/blog");
    expect(screen.getByRole("link", { name: "Trading academy" })).toHaveAttribute("href", "/academy");
    expect(await screen.findByRole("link", { name: "Desk Telegram" })).toHaveAttribute("href", "https://t.me/ifx_fixture");
  });
});
