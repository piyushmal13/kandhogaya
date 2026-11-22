import React from "react";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { BusinessWorkspace, type BusinessRecord } from "./BusinessWorkspace";
import type { CrmService } from "../../services/crm/crmService";

const leads: BusinessRecord[] = [
  {
    id: "lead-asha",
    full_name: "Asha Rao",
    email: "asha@example.com",
    lead_type: "external",
    source_channel: "manual_admin",
    stage: "NEW",
    crm_metadata: {}
  },
  {
    id: "lead-ravi",
    full_name: "Ravi Kumar",
    email: "ravi@example.com",
    lead_type: "partner_ib",
    source_channel: "referral",
    stage: "HIGH_INTENT",
    crm_metadata: {}
  }
];

const partners: BusinessRecord[] = [
  {
    id: "partner-northstar",
    broker_name: "Northstar Markets",
    regulation_tier: "Tier 1",
    ib_tracking_url: "https://northstar.example/ib"
  }
];

function makeService(overrides: Partial<CrmService> = {}): CrmService {
  return {
    createLead: vi.fn(async input => ({
      id: "lead-created",
      ...input,
      created_at: "2026-11-22T10:00:00.000Z",
      crm_metadata: { activity_log: [] }
    })),
    createPartner: vi.fn(async input => ({
      id: "partner-created",
      ...input,
      created_at: "2026-11-22T10:00:00.000Z"
    })),
    updateLeadStage: vi.fn(async (id, stage) => ({
      ...leads[0],
      id,
      stage,
      crm_metadata: { activity_log: [] }
    })),
    addLeadActivity: vi.fn(async (id, note) => ({
      ...leads[0],
      id,
      crm_metadata: {
        activity_log: [{
          id: "activity-saved",
          title: "Note added",
          detail: note,
          created_at: "2026-11-22T10:00:00.000Z"
        }]
      }
    })),
    ...overrides
  };
}

describe("BusinessWorkspace interactive CRM", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it("filters leads by pipeline stage and search query", () => {
    render(<BusinessWorkspace leads={leads} partners={partners} service={makeService()} />);

    expect(screen.getByRole("button", { name: "Open Asha Rao" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Open Ravi Kumar" })).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /Qualified/ }));
    expect(screen.queryByRole("button", { name: "Open Asha Rao" })).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Open Ravi Kumar" })).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /All leads/ }));
    fireEvent.change(screen.getByRole("textbox", { name: "Search leads" }), {
      target: { value: "asha@" }
    });
    expect(screen.getByRole("button", { name: "Open Asha Rao" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Open Ravi Kumar" })).not.toBeInTheDocument();

    fireEvent.change(screen.getByRole("textbox", { name: "Search leads" }), {
      target: { value: "" }
    });
    fireEvent.change(screen.getByRole("combobox", { name: "Filter leads by type" }), {
      target: { value: "partner_ib" }
    });
    expect(screen.getByRole("button", { name: "Open Ravi Kumar" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Open Asha Rao" })).not.toBeInTheDocument();
  });

  it("creates a lead and only shows server-confirmed after the API returns an ID", async () => {
    const service = makeService();
    render(<BusinessWorkspace leads={[]} partners={[]} service={service} />);

    fireEvent.click(screen.getByRole("button", { name: "Create lead" }));
    const dialog = screen.getByRole("dialog", { name: "Create lead" });

    fireEvent.change(within(dialog).getByLabelText("Contact name *"), {
      target: { value: "New Relationship" }
    });
    fireEvent.change(within(dialog).getByLabelText("Email address *"), {
      target: { value: "new@example.com" }
    });
    fireEvent.click(within(dialog).getByRole("button", { name: "Create lead" }));

    await waitFor(() => expect(service.createLead).toHaveBeenCalledWith(expect.objectContaining({
      full_name: "New Relationship",
      email: "new@example.com",
      lead_type: "external"
    })));
    expect(await screen.findByText("Server confirmed")).toBeInTheDocument();
    expect(within(screen.getByRole("dialog", { name: "New Relationship" })).getByRole("heading", { name: "New Relationship" })).toBeInTheDocument();
    expect(screen.queryByRole("dialog", { name: "Create lead" })).not.toBeInTheDocument();
  });

  it("removes a failed optimistic lead and exposes the backend error without false success", async () => {
    const service = makeService({
      createLead: vi.fn().mockRejectedValue(new Error("CRM service is unreachable. Your change was not saved."))
    });
    render(<BusinessWorkspace leads={[]} partners={[]} service={service} />);

    fireEvent.click(screen.getByRole("button", { name: "Create lead" }));
    const dialog = screen.getByRole("dialog", { name: "Create lead" });
    fireEvent.change(within(dialog).getByLabelText("Contact name *"), {
      target: { value: "Offline Prospect" }
    });
    fireEvent.change(within(dialog).getByLabelText("Email address *"), {
      target: { value: "offline@example.com" }
    });
    fireEvent.click(within(dialog).getByRole("button", { name: "Create lead" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("Your change was not saved");
    expect(screen.queryByText("Offline Prospect")).not.toBeInTheDocument();
    expect(screen.queryByText("Server confirmed")).not.toBeInTheDocument();
    expect(screen.getByRole("dialog", { name: "Create lead" })).toBeInTheDocument();
  });

  it("creates an execution partner using the required partner fields", async () => {
    const service = makeService();
    render(<BusinessWorkspace leads={[]} partners={[]} service={service} />);

    fireEvent.click(screen.getByRole("button", { name: /Partners/ }));
    fireEvent.click(screen.getByRole("button", { name: "Add partner" }));
    const dialog = screen.getByRole("dialog", { name: "Add execution partner" });

    fireEvent.change(within(dialog).getByLabelText("Broker / partner name *"), {
      target: { value: "Apex Execution" }
    });
    fireEvent.change(within(dialog).getByLabelText("Regulation tier *"), {
      target: { value: "Tier 1" }
    });
    fireEvent.change(within(dialog).getByLabelText("IB tracking URL *"), {
      target: { value: "https://apex.example/ib" }
    });
    fireEvent.click(within(dialog).getByRole("button", { name: "Create partner" }));

    await waitFor(() => expect(service.createPartner).toHaveBeenCalledWith(expect.objectContaining({
      broker_name: "Apex Execution",
      regulation_tier: "Tier 1",
      ib_tracking_url: "https://apex.example/ib"
    })));
    expect(await screen.findByText("Server confirmed")).toBeInTheDocument();
    expect(within(screen.getByRole("dialog", { name: "Apex Execution" })).getByRole("heading", { name: "Apex Execution" })).toBeInTheDocument();
  });

  it("updates the pipeline stage and records the change only after API confirmation", async () => {
    const service = makeService();
    render(<BusinessWorkspace leads={leads} partners={partners} service={service} />);

    fireEvent.click(screen.getByRole("button", { name: "Open Asha Rao" }));
    fireEvent.change(screen.getByRole("combobox", { name: "Pipeline stage" }), {
      target: { value: "INTERESTED" }
    });

    await waitFor(() => expect(service.updateLeadStage).toHaveBeenCalledWith("lead-asha", "INTERESTED"));
    expect(screen.getByRole("combobox", { name: "Pipeline stage" })).toHaveValue("INTERESTED");
    expect(screen.getByText("Server confirmed")).toBeInTheDocument();
  });

  it("rolls back a rejected stage update and keeps an actionable error visible", async () => {
    const service = makeService({
      updateLeadStage: vi.fn().mockRejectedValue(new Error("CRM access was denied. Sign in again and retry."))
    });
    render(<BusinessWorkspace leads={leads} partners={partners} service={service} />);

    fireEvent.click(screen.getByRole("button", { name: "Open Asha Rao" }));
    fireEvent.change(screen.getByRole("combobox", { name: "Pipeline stage" }), {
      target: { value: "INTERESTED" }
    });

    expect(await screen.findByRole("alert")).toHaveTextContent("Sign in again");
    expect(screen.getByRole("combobox", { name: "Pipeline stage" })).toHaveValue("NEW");
  });

  it("persists activity notes through the adapter and refreshes the activity timeline", async () => {
    const service = makeService();
    render(<BusinessWorkspace leads={leads} partners={partners} service={service} />);

    fireEvent.click(screen.getByRole("button", { name: "Open Asha Rao" }));
    fireEvent.change(screen.getByRole("textbox", { name: "Activity note" }), {
      target: { value: "Discussed execution requirements and next steps." }
    });
    fireEvent.click(screen.getByRole("button", { name: "Add note" }));

    await waitFor(() => expect(service.addLeadActivity).toHaveBeenCalledWith(
      "lead-asha",
      "Discussed execution requirements and next steps."
    ));
    expect(await screen.findByText("Discussed execution requirements and next steps.")).toBeInTheDocument();
    expect(screen.getByText("Server confirmed")).toBeInTheDocument();
  });

  it("converts a lead to a partner deal via convertContactToDeal adapter", async () => {
    const convertContactToDeal = vi.fn().mockResolvedValue({
      id: "deal-123",
      contact_id: "lead-asha",
      title: "Asha Rao - Partner Deal",
      pipeline_stage: "discovery",
      deal_value: 10000,
    });
    const service = makeService({ convertContactToDeal });
    render(<BusinessWorkspace leads={leads} partners={partners} service={service} />);

    fireEvent.click(screen.getByRole("button", { name: "Open Asha Rao" }));
    const convertBtn = screen.getByRole("button", { name: "Convert to Partner Deal" });
    expect(convertBtn).toBeInTheDocument();

    fireEvent.click(convertBtn);
    await waitFor(() => expect(convertContactToDeal).toHaveBeenCalledWith("lead-asha", expect.any(Object)));
    expect(screen.getByRole("combobox", { name: "Pipeline stage" })).toHaveValue("CONVERTED");
  });
});
