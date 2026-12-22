import React from "react";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { HelmetProvider } from "react-helmet-async";
import { MemoryRouter } from "react-router-dom";
import { afterEach, describe, expect, it, vi } from "vitest";
import { marketsLessonIds, marketsLessons, marketsTracks } from "../data/globalMarketsCurriculum";
import { GlobalMarketsAcademy } from "./GlobalMarketsAcademy";

vi.mock("../contexts/AuthContext", () => ({ useAuth: () => ({ user: null, session: null }) }));
afterEach(() => localStorage.clear());

function mount(path: string) {
  return render(<HelmetProvider><MemoryRouter initialEntries={[path]}><GlobalMarketsAcademy /></MemoryRouter></HelmetProvider>);
}

describe("Global Markets Academy", () => {
  it("has consistent IDs, sourced examples and valid answer keys", () => {
    expect(marketsTracks).toHaveLength(8);
    expect(marketsLessons).toHaveLength(24);
    expect(marketsLessonIds.size).toBe(marketsLessons.length);
    for (const lesson of marketsLessons) {
      expect(lesson.sources.length).toBeGreaterThan(0);
      expect(lesson.rows.length).toBeGreaterThanOrEqual(2);
      expect(lesson.options[lesson.correct]).toBeTruthy();
    }
  });

  it("opens the free program, grades a lesson and restores the resume target", async () => {
    const app = mount("/academy");
    fireEvent.click(screen.getByRole("button", { name: "Start with market foundations" }));
    const heading = await screen.findByRole("heading", { name: "Read the price you can trade" });
    await waitFor(() => expect(heading).toHaveFocus());
    const complete = screen.getByRole("button", { name: "Mark lesson complete" });
    expect(complete).toBeDisabled();
    fireEvent.click(screen.getByRole("radio", { name: "Midpoint" }));
    fireEvent.click(screen.getByRole("button", { name: "Check answer" }));
    expect(complete).toBeDisabled();
    fireEvent.click(screen.getByRole("radio", { name: "Ask" }));
    fireEvent.click(screen.getByRole("button", { name: "Check answer" }));
    fireEvent.click(complete);
    expect(screen.getByText("Lesson completed")).toBeInTheDocument();
    expect(screen.getByText("Saved on this device.")).toBeInTheDocument();
    expect(localStorage.getItem("ifx-global-markets-progress-v1:guest")).toContain("read-a-quote");
    app.unmount();

    mount("/academy");
    expect(screen.getByText("1 of 24 lessons completed")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Resume lesson" }));
    expect(await screen.findByText("Lesson completed")).toBeInTheDocument();
  });

  it("handles a removed deep link and keeps the existing course link available", () => {
    mount("/academy?study=missing");
    expect(screen.getByText("That lesson could not be found. Choose an available track above.")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Existing courses/ })).toHaveAttribute("href", "/academy?program=cohort");
  });
});

it("keeps the historical survey interactive and does not grant an exam from guest storage", () => {
  localStorage.setItem("ifx-global-markets-progress-v1:guest", JSON.stringify({ completed: [...marketsLessonIds] }));
  mount("/academy");
  fireEvent.click(screen.getByRole("button", { name: "April 2019" }));
  expect(screen.getByText("49%")).toBeInTheDocument();
  expect(screen.queryByText("Submit final assessment")).toBeNull();
  expect(screen.queryByText("Certificate of Completion")).toBeNull();
});

it("shows every track project and submits a synced learner's final with the active session", async () => {
  const { FinalAssessment, Practicum } = await import("./AcademyPracticum");
  const onAward = vi.fn();
  const request = vi.fn().mockResolvedValue({ ok: true, json: async () => ({ success: true, data: { id: "IFX-GM-test" } }) });
  vi.stubGlobal("fetch", request);
  try {
    render(<>{marketsTracks.map(track => <Practicum key={track.id} track={track.id} />)}
      <FinalAssessment synced token="fixture" onAward={onAward} /></>);
    expect(screen.getAllByText(/Track project/)).toHaveLength(8);
    const fields = screen.getAllByRole("spinbutton");
    expect(fields).toHaveLength(8);
    fields.forEach((field, index) => fireEvent.change(field, { target: { value: String(index + 1) } }));
    fireEvent.click(screen.getByRole("button", { name: "Submit final assessment" }));
    await waitFor(() => expect(onAward).toHaveBeenCalledWith({ id: "IFX-GM-test" }));
    expect(request).toHaveBeenCalledWith("/api/academy/certificate", expect.objectContaining({
      headers: expect.objectContaining({ Authorization: "Bearer fixture" }),
      body: JSON.stringify({ answers: [1,2,3,4,5,6,7,8] }),
    }));
  } finally {
    vi.unstubAllGlobals();
  }
});
