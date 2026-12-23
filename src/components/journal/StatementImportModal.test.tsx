import React from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import { it, expect, vi } from "vitest";
import { StatementImportModal } from "./StatementImportModal";
import { bulkUpsertTrades } from "../../services/journalService";

vi.mock("../../services/journalService", () => ({ bulkUpsertTrades: vi.fn() }));

it.each(["csv","pdf","png"])("rejects a zero byte %s before parsing or saving", async ext => {
  const saved = vi.fn();
  const {container} = render(<StatementImportModal isOpen onClose={vi.fn()} onSuccess={saved}/>);
  const input=container.querySelector('input[type="file"]')!;
  fireEvent.change(input, {target:{files:[new File([], "empty."+ext)]}});
  expect((await screen.findAllByText(/Empty file. No trades saved/)).length).toBeGreaterThan(0);
  expect(saved).not.toHaveBeenCalled();
  expect(bulkUpsertTrades).not.toHaveBeenCalled();
});
