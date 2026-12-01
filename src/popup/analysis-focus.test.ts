// @vitest-environment happy-dom
import { afterEach, expect, it, vi } from "vitest";

vi.mock("../analysis/engine", () => ({ analyzeMessage: () => ({
  riskScore: 20, riskLevel: "low", confidenceLevel: "medium", confidenceScore: 60,
  summary: "Verify the sender independently.", findings: [], limitations: [],
}) }));
vi.mock("../rules/brands", () => ({ commonBrands: [] }));

afterEach(() => {
  vi.unstubAllGlobals();
  vi.resetModules();
  document.body.replaceChildren();
});

async function setup(scenario = "success") {
  let finish: ((response: unknown) => void) | undefined;
  let queries = 0;
  vi.stubGlobal("chrome", {
    runtime: {},
    tabs: {
      query: (_options: unknown, callback: (tabs: unknown[]) => void) => callback([{
        id: 1, url: scenario === "unsupported" ? "https://example.test/" :
          `https://mail.google.com/mail/u/0/#inbox/${queries++ && scenario === "navigation" ? "second" : "first"}`,
      }]),
      sendMessage: (_id: number, message: string, callback: (response: unknown) => void) => {
        if (message === "PHISHCHECK_PING") callback({ ok: true, supported: scenario !== "no-message" });
        else finish = callback;
      },
    },
  });
  document.body.innerHTML = '<button id="outside">Outside</button><main id="app"></main>';
  document.querySelector<HTMLElement>("#outside")!.focus();
  await import("./main");
  return async () => {
    await vi.waitFor(() => expect(finish).toBeDefined());
    const callback = finish!;
    finish = undefined;
    callback(scenario === "failure" ? { ok: false, error: "No open Gmail message" } : { ok: true, email: {} });
  };
}

it("does not steal focus on initial rendering", async () => {
  await setup();
  expect(document.activeElement?.id).toBe("outside");
});

it("focuses the result with score and summary descriptions after analysis and rerun", async () => {
  const finish = await setup();
  for (const label of ["Analyze Email", "Analyze Again"]) {
    const button = Array.from(document.querySelectorAll("button")).find((item) => item.textContent === label)!;
    button.focus();
    button.click();
    await finish();
    await vi.waitFor(() => expect(document.activeElement?.tagName).toBe("H1"));
    const heading = document.activeElement as HTMLElement;
    expect(heading.tabIndex).toBe(-1);
    const description = heading.getAttribute("aria-describedby")!.split(" ").map((id) => document.getElementById(id)!.textContent).join(" ");
    expect(description).toContain("20/100");
    expect(description).toContain("60/100");
    expect(description).toContain("Verify the sender independently.");
  }
});

it.each(["failure", "unsupported", "no-message", "navigation"])("focuses recovery guidance for %s", async (scenario) => {
  const finish = await setup(scenario);
  const button = document.querySelector<HTMLButtonElement>("#app button")!;
  button.focus();
  button.click();
  if (scenario === "failure" || scenario === "navigation") await finish();
  await vi.waitFor(() => expect(document.activeElement?.className).toBe("status"));
  expect(document.activeElement?.textContent).toMatch(/Open|active page changed/);
  expect((document.activeElement as HTMLElement).tabIndex).toBe(-1);
  expect(document.querySelector<HTMLButtonElement>("#app button")!.disabled).toBe(false);
});
