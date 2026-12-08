import { afterEach, expect, it, vi } from "vitest";
import type { PhishCheckMessage, PhishCheckResponse } from "../shared/messages";

const highlightFinding = vi.hoisted(() => vi.fn());
vi.mock("../providers/gmail/adapter", () => ({
  GmailProviderAdapter: class { highlightFinding = highlightFinding; },
}));

afterEach(() => {
  vi.unstubAllGlobals();
  vi.clearAllMocks();
  vi.resetModules();
});

it.each([true, false])("returns the actual highlighting outcome (%s)", async (highlighted) => {
  let listener: (message: PhishCheckMessage, sender: unknown, respond: (response: PhishCheckResponse) => void) => boolean;
  vi.stubGlobal("chrome", { runtime: { onMessage: { addListener: (handler: typeof listener) => { listener = handler; } } } });
  highlightFinding.mockReturnValue(highlighted);
  await import("./index");
  const finding = { targetElementId: "gmail-message-body", evidence: { matchedText: "Verify now" } };
  const respond = vi.fn();
  expect(listener!({ type: "PHISHCHECK_HIGHLIGHT", finding }, {}, respond)).toBe(false);
  expect(highlightFinding).toHaveBeenCalledWith(finding);
  expect(respond).toHaveBeenCalledWith({ ok: true, highlighted });
});
