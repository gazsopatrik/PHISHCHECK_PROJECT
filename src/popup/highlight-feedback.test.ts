// @vitest-environment happy-dom
import { afterEach, expect, it, vi } from "vitest";

vi.mock("../analysis/engine", () => ({
  analyzeMessage: () => ({
    riskScore: 20, riskLevel: "caution", confidenceLevel: "low",
    confidenceScore: 20, summary: "Test result", limitations: [],
    findings: [{
      id: "test", title: "Test finding", category: "links", severity: "low",
      scoreContribution: 20, explanation: "Test", recommendation: "Verify",
      evidence: {}, targetElementId: "link-1",
    }],
  }),
}));
vi.mock("../rules/brands", () => ({ commonBrands: [] }));

afterEach(() => {
  vi.unstubAllGlobals();
  document.body.replaceChildren();
  vi.resetModules();
});

async function setup(response: unknown = { ok: true }) {
  const tab = { id: 1, url: "https://mail.google.com/mail/u/0/#inbox/first" };
  const send = vi.fn((_id: number, message: unknown, callback: (value: unknown) => void) => {
    if (message === "PHISHCHECK_PING") callback({ ok: true, supported: true });
    else if (message === "PHISHCHECK_EXTRACT_EMAIL") callback({ ok: true, email: {} });
    else callback(response);
  });
  vi.stubGlobal("chrome", {
    runtime: {},
    tabs: {
      query: (_options: unknown, callback: (tabs: unknown[]) => void) => callback([tab]),
      sendMessage: send,
    },
  });
  document.body.innerHTML = '<main id="app"></main>';
  await import("./main");
  document.querySelector<HTMLButtonElement>("button")!.click();
  await vi.waitFor(() => expect(document.body.textContent).toContain("Analyze Again"));
  send.mockClear();
  return { tab, send };
}

it("confirms highlights only when the content script confirms matching evidence", async () => {
  await setup({ ok: true, highlighted: true });
  click("Highlight Suspicious Content");
  await vi.waitFor(() => expect(status()).toBe("Findings highlighted in the email: 1 of 1."));
});

it.each([{ ok: true, highlighted: false }, { ok: true }])(
  "explains unlocated or unconfirmed evidence: %j", async (response) => {
    await setup(response);
    click("Highlight Suspicious Content");
    await vi.waitFor(() => expect(status()).toContain("Findings highlighted in the email: 0 of 1"));
    expect(status()).toContain("Some evidence could not be located or confirmed");
    expect(document.body.textContent).toContain("Test result");
  },
);

function click(label: string) {
  Array.from(document.querySelectorAll("button")).find((button) => button.textContent === label)!.click();
}
function status() {
  return document.querySelector('[role="status"]')!.textContent;
}

it.each(["Highlight Suspicious Content", "Remove Highlights"])(
  "explains a changed message instead of silently ignoring %s", async (label) => {
    const { tab, send } = await setup();
    tab.url = "https://mail.google.com/mail/u/0/#inbox/second";
    click(label);
    await vi.waitFor(() => expect(status()).toContain("Analyze the current email again"));
    expect(send).not.toHaveBeenCalled();
  },
);

it("confirms successful highlight removal", async () => {
  await setup();
  click("Remove Highlights");
  await vi.waitFor(() => expect(status()).toBe("Highlights removed."));
});

it.each([{ ok: false, error: "<img src=x onerror=alert(1)>" }, undefined])(
  "shows failed removal without claiming success or rendering response HTML: %s", async (response) => {
    await setup(response === undefined ? null : response);
    click("Remove Highlights");
    await vi.waitFor(() => expect(status()).toContain("Could not remove highlights"));
    expect(document.querySelector("img")).toBeNull();
  },
);

it("reports a rejected highlight request while preserving the analysis", async () => {
  await setup({ ok: false });
  click("Highlight Suspicious Content");
  await vi.waitFor(() => expect(status()).toContain("Could not apply all highlights"));
  expect(document.body.textContent).toContain("Test result");
});
