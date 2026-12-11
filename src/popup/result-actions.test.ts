// @vitest-environment happy-dom
import { afterEach, expect, it, vi } from "vitest";

vi.mock("../analysis/engine", () => ({ analyzeMessage: () => ({
  riskScore: 20, riskLevel: "caution", confidenceLevel: "low", confidenceScore: 20,
  summary: "Test result", limitations: [], findings: [1, 2].map((id) => ({
    id: String(id), title: "Test", category: "links", severity: "low", scoreContribution: 10,
    explanation: "Test", recommendation: "Verify", evidence: {}, targetElementId: `link-${id}`,
  })),
}) }));
vi.mock("../rules/brands", () => ({ commonBrands: [] }));
afterEach(() => { vi.unstubAllGlobals(); document.body.replaceChildren(); vi.resetModules(); });

const buttons = () => Array.from(document.querySelectorAll<HTMLButtonElement>(".result button"))
  .filter((item) => ["Highlight Suspicious Content", "Remove Highlights", "Analyze Again"].includes(item.textContent ?? ""));
const button = (label: string) => buttons().find((item) => item.textContent === label)!;
async function setup() {
  const runtime: { lastError?: { message: string } } = {};
  const pending: Array<(value: unknown) => void> = [];
  let defer = false;
  const send = vi.fn((_id: number, message: unknown, callback: (value: unknown) => void) => {
    if (message === "PHISHCHECK_PING") callback({ ok: true, supported: true });
    else if (!defer) callback({ ok: true, email: {} });
    else pending.push(callback);
  });
  vi.stubGlobal("chrome", { runtime, tabs: {
    query: (_options: unknown, callback: (tabs: unknown[]) => void) => callback([{ id: 1, url: "https://mail.google.com/mail/u/0/#inbox/first" }]),
    sendMessage: send,
  } });
  document.body.innerHTML = '<main id="app"></main>';
  await import("./main");
  document.querySelector<HTMLButtonElement>("button")!.click();
  await vi.waitFor(() => expect(button("Analyze Again")).toBeDefined());
  defer = true;
  send.mockClear();
  return { send, pending, runtime };
}

it.each(["Highlight Suspicious Content", "Remove Highlights", "Analyze Again"])(
  "prevents overlapping result actions while %s is pending", async (label) => {
    const { send, pending } = await setup();
    button(label).click();
    expect(buttons().every((item) => item.disabled)).toBe(true);
    expect(document.querySelector(".result")?.getAttribute("aria-busy")).toBe("true");
    await vi.waitFor(() => expect(pending.length).toBe(label === "Highlight Suspicious Content" ? 2 : 1));
    const count = send.mock.calls.length;
    for (const item of buttons()) item.click();
    expect(send).toHaveBeenCalledTimes(count);
    for (const callback of pending) callback({ ok: true, email: {} });
    await vi.waitFor(() => expect(buttons().every((item) => !item.disabled)).toBe(true));
  },
);

it("waits for other highlights after a transport failure before unlocking", async () => {
  const { pending, runtime } = await setup();
  button("Highlight Suspicious Content").click();
  await vi.waitFor(() => expect(pending).toHaveLength(2));
  runtime.lastError = { message: "Tab communication failed" };
  pending[0]!({});
  delete runtime.lastError;
  // Allow the rejected request's promise chain to settle while the second stays pending.
  await new Promise((resolve) => setTimeout(resolve, 0));
  expect(buttons().every((item) => item.disabled)).toBe(true);
  pending[1]!({ ok: true });
  await vi.waitFor(() => expect(buttons().every((item) => !item.disabled)).toBe(true));
  expect(document.querySelector('[role="status"]')?.textContent).toContain("Could not apply all highlights");
  expect(document.querySelector(".result")?.getAttribute("aria-busy")).toBe("false");
});

it("reports partial highlighting after every request settles", async () => {
  const { pending } = await setup();
  button("Highlight Suspicious Content").click();
  await vi.waitFor(() => expect(pending).toHaveLength(2));
  pending[0]!({ ok: true, highlighted: true });
  pending[1]!({ ok: true, highlighted: false });
  await vi.waitFor(() => expect(buttons().every((item) => !item.disabled)).toBe(true));
  expect(document.querySelector('[role="status"]')?.textContent).toContain("Findings highlighted in the email: 1 of 2");
  expect(document.querySelector('[role="status"]')?.textContent).toContain("Analyze the current email again");
});


it("clears local filters during highlighting without starting another tab operation", async () => {
  const { send, pending } = await setup();
  const search = document.querySelector<HTMLInputElement>("#finding-search")!;
  search.value = "absent";
  search.dispatchEvent(new Event("input"));
  button("Highlight Suspicious Content").click();
  await vi.waitFor(() => expect(pending).toHaveLength(2));
  const count = send.mock.calls.length;
  const clear = Array.from(document.querySelectorAll<HTMLButtonElement>("button"))
    .find((item) => item.textContent === "Clear filters and search")!;
  clear.click();
  expect(search.value).toBe("");
  expect(send).toHaveBeenCalledTimes(count);
  expect(buttons().every((item) => item.disabled)).toBe(true);
  for (const callback of pending) callback({ ok: true, highlighted: true });
  await vi.waitFor(() => expect(buttons().every((item) => !item.disabled)).toBe(true));
  expect(clear.disabled).toBe(true);
});
