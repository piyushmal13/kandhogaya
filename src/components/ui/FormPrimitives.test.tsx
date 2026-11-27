import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import {
  IfxFieldLabel,
  IfxFormStatus,
  IfxInput,
  IfxSubmitButton,
} from "./FormPrimitives";

describe("FormPrimitives", () => {
  it("renders IfxInput with mobile-safe 16px text and 44px touch height plus error alert", () => {
    render(
      <div>
        <IfxFieldLabel htmlFor="work-email" requiredMark>
          Work Email
        </IfxFieldLabel>
        <IfxInput id="work-email" placeholder="name@company.com" error="Invalid email" />
      </div>
    );

    const input = screen.getByPlaceholderText("name@company.com");
    expect(input.className).toContain("min-h-[44px]");
    expect(input.className).toContain("text-base");
    expect(input).toHaveAttribute("aria-invalid", "true");
    expect(screen.getByRole("alert")).toHaveTextContent("Invalid email");
  });

  it("renders IfxSubmitButton disabled while loading and displays loadingLabel", () => {
    render(
      <IfxSubmitButton loading loadingLabel="Transmitting...">
        Submit Request
      </IfxSubmitButton>
    );

    const button = screen.getByRole("button");
    expect(button).toBeDisabled();
    expect(button).toHaveTextContent("Transmitting...");
  });

  it("uses semantic alert and status roles on IfxFormStatus", () => {
    const { rerender } = render(
      <IfxFormStatus variant="error" message="Request failed" />
    );
    expect(screen.getByRole("alert")).toHaveTextContent("Request failed");

    rerender(<IfxFormStatus variant="success" message="Request saved" />);
    expect(screen.getByRole("status")).toHaveTextContent("Request saved");
  });
});
