// @vitest-environment happy-dom
import { afterEach, expect, it, vi } from "vitest";

const analyze = vi.hoisted(() => vi.fn(() => ({
  riskScore: 0, riskLevel: "low", confidenceLevel: "low", confidenceScore: 0,
  summary: "Completed analysis", findings: [], limitations: [],
})));
vi.mock("../analysis/engine", () => ({ analyzeMessage: analyze }));
vi.mock("../rules/brands", () => ({ commonBrands: [] }));

afterEach(() => {
  vi.unstubAllGlobals();
  vi.clearAllMocks();
  vi.resetModules();
  document.body.replaceChildren();
});

it.each(["message", "tab", "closed", "unchanged"])(
  "checks the active tab after a delayed extraction: %s", async (scenario) => {
    const initial = { id: 1, url: "https://mail.google.com/mail/u/0/#inbox/first" };
    let tabs: { id: number; url: string }[] = [initial];
    let finish: ((response: unknown) => void) | undefined;
    vi.stubGlobal("chrome", {
      runtime: {},
      tabs: {
        query: (_options: unknown, callback: (value: unknown[]) => void) => callback(tabs),
        sendMessage: (_id: number, message: string, callback: (response: unknown) => void) => {
          if (message === "PHISHCHECK_PING") callback({ ok: true, supported: true });
          else finish = callback;
        },
      },
    });
    document.body.innerHTML = '<main id="app"></main>';
    await import("./main");
    document.querySelector<HTMLButtonElement>("button")!.click();
    await vi.waitFor(() => expect(finish).toBeDefined());
    expect(analyze).not.toHaveBeenCalled();
    if (scenario === "message") tabs = [{ ...initial, url: "https://mail.google.com/mail/u/0/#inbox/second" }];
    if (scenario === "tab") tabs = [{ ...initial, id: 2 }];
    if (scenario === "closed") tabs = [];
    finish!({ ok: true, email: {} });
    if (scenario === "unchanged") {
      await vi.waitFor(() => expect(document.body.textContent).toContain("Completed analysis"));
      expect(analyze).toHaveBeenCalledTimes(1);
    } else {
      await vi.waitFor(() => expect(document.body.textContent).toContain("active page changed during analysis"));
      expect(analyze).not.toHaveBeenCalled();
      expect(document.body.textContent).not.toContain("Completed analysis");
      expect(document.querySelector<HTMLButtonElement>("button")!.disabled).toBe(false);
    }
  },
);
