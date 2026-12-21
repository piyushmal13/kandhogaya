import React from "react";
import { MemoryRouter } from "react-router-dom";
import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { GuidedExampleWalkthrough } from "./GuidedExampleWalkthrough";

describe("GuidedExampleWalkthrough", () => {
  it("clearly labels Guided Example (Not Live AI) and supports step controls and Studio CTA", () => {
    render(
      <MemoryRouter>
        <GuidedExampleWalkthrough />
      </MemoryRouter>
    );
    expect(screen.getByText(/Guided Example · Interactive Walkthrough \(Not Live AI\)/i)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Open in Algo Studio/i })).toHaveAttribute("href", "/algorithms/studio");
    expect(screen.getByText("Step 1 / 4")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /Next/i }));
    expect(screen.getByText("Step 2 / 4")).toBeInTheDocument();
    expect(screen.getByText(/Clarification Turn/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /Skip/i }));
    expect(screen.getByText("Step 4 / 4")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /Restart/i }));
    expect(screen.getByText("Step 1 / 4")).toBeInTheDocument();
  });
});
