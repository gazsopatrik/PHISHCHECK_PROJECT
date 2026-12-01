// @vitest-environment happy-dom
import { afterEach, expect, it, vi } from "vitest";

vi.mock("../analysis/engine", () => ({ analyzeMessage: () => ({
  riskScore: 0, riskLevel: "low", confidenceLevel: "low", confidenceScore: 0,
  summary: "Completed analysis", findings: [], limitations: [],
}) }));
vi.mock("../rules/brands", () => ({ commonBrands: [] }));

afterEach(() => {
  vi.unstubAllGlobals();
  vi.resetModules();
  document.body.replaceChildren();
});

async function start(url: string | undefined, nextTab?: { id: number; url?: string }) {
  const runtime: { lastError?: { message: string } } = {};
  let connected = false;
  let queries = 0;
  const inject = vi.fn((_options: unknown, callback: () => void) => {
    connected = true;
    callback();
  });
  const send = vi.fn((_id: number, message: string, callback: (response?: unknown) => void) => {
    if (!connected) {
      runtime.lastError = { message: "Could not establish connection. Receiving end does not exist." };
      callback();
      delete runtime.lastError;
    } else {
      callback(message === "PHISHCHECK_PING" ? { ok: true, supported: true } : { ok: true, email: {} });
    }
  });
  vi.stubGlobal("chrome", {
    runtime,
    tabs: {
      query: (_options: unknown, callback: (tabs: unknown[]) => void) => {
        callback([queries++ > 0 && nextTab ? nextTab : { id: 1, url }]);
      },
      sendMessage: send,
    },
    scripting: { executeScript: inject },
  });
  document.body.innerHTML = '<main id="app"></main>';
  await import("./main");
  document.querySelector<HTMLButtonElement>("button")!.click();
  await vi.waitFor(() => expect(document.body.textContent).not.toContain("Analyzing…"));
  return { inject, send };
}

it.each([
  "https://example.test/", "https://mail.google.com.evil.test/",
  "https://mail.google.com@evil.test/", "http://mail.google.com/",
  "chrome://extensions/", "file:///mail.google.com", "not a URL", undefined,
])("does not contact or inject into an unsupported page: %s", async (url) => {
  const { inject, send } = await start(url);
  expect(inject).not.toHaveBeenCalled();
  expect(send).not.toHaveBeenCalled();
  expect(document.body.textContent).toContain("Open Gmail");
});

it.each(["mail.google.com", "gmail.com", "www.gmail.com"])(
  "restores the content connection on supported HTTPS host %s", async (host) => {
    const { inject } = await start(`https://${host}/mail/u/0/#inbox/test`);
    expect(inject).toHaveBeenCalledTimes(1);
    expect(inject).toHaveBeenCalledWith({ target: { tabId: 1 }, files: ["content.js"] }, expect.any(Function));
    expect(document.body.textContent).toContain("Completed analysis");
  },
);

it.each([
  { id: 1, url: "https://example.test/" },
  { id: 2, url: "https://mail.google.com/mail/u/0/#inbox/test" },
  { id: 1 },
])("rechecks the active page before fallback injection: %j", async (nextTab) => {
  const { inject } = await start("https://mail.google.com/mail/u/0/#inbox/test", nextTab);
  expect(inject).not.toHaveBeenCalled();
  expect(document.body.textContent).not.toContain("Completed analysis");
});
