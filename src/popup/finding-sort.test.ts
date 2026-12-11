// @vitest-environment happy-dom
import { expect, it } from "vitest";
import type { SecurityFinding } from "../models/analysis";
import { createFindingList } from "./finding-list";

const findings: SecurityFinding[] = [
  { title: "First link", severity: "low", scoreContribution: 0, category: "links" },
  { title: "Urgent link", severity: "critical", scoreContribution: 20, category: "links" },
  { title: "Second link", severity: "low", scoreContribution: 5, category: "links" },
  { title: "Attachment", severity: "high", scoreContribution: 22, category: "attachments" },
  { title: "Info link", severity: "info", scoreContribution: 0, category: "links" },
].map((item) => ({ id: "duplicate", ruleId: "TEST", explanation: "Test", recommendation: "Verify", evidence: {}, confidence: 1, ...item })) as SecurityFinding[];
const render = (finding: SecurityFinding) => {
  const article = document.createElement("article");
  article.dataset.title = finding.title;
  const details = document.createElement("details");
  const summary = document.createElement("summary");
  summary.textContent = finding.title;
  details.append(summary);
  article.append(details);
  return article;
};
const titles = (root: HTMLElement) => Array.from(root.querySelectorAll("article"), (node) => node.dataset.title);
function choose(root: HTMLElement, id: string, value: string) {
  const input = root.querySelector<HTMLSelectElement | HTMLInputElement>(`#${id}`)!;
  input.value = value;
  input.dispatchEvent(new Event(id === "finding-search" ? "input" : "change"));
}

it("sorts every severity with stable ties and restores original order without changing data", () => {
  const snapshot = structuredClone(findings);
  const root = createFindingList(findings, render);
  expect(root.querySelector('label[for="finding-sort"]')?.textContent).toBe("Sort findings: ");
  expect(titles(root)).toEqual(findings.map((item) => item.title));
  choose(root, "finding-sort", "severity");
  expect(titles(root)).toEqual(["Urgent link", "Attachment", "First link", "Second link", "Info link"]);
  choose(root, "finding-sort", "original");
  expect(titles(root)).toEqual(findings.map((item) => item.title));
  expect(findings).toEqual(snapshot);
});

it("sorts numeric points including zero and preserves evidence nodes and open state", () => {
  const root = createFindingList(findings, render);
  const first = root.querySelector("article")!;
  first.querySelector("details")!.open = true;
  choose(root, "finding-sort", "score");
  expect(titles(root)).toEqual(["Attachment", "Urgent link", "Second link", "First link", "Info link"]);
  expect(root.querySelectorAll("article")[3]).toBe(first);
  expect(first.querySelector("details")!.open).toBe(true);
  expect(root.textContent).toContain("Showing 5 of 5 findings");
});

it("combines sorting with search and both filters, including empty results", () => {
  const root = createFindingList(findings, render);
  choose(root, "finding-sort", "score");
  choose(root, "finding-search", "link");
  choose(root, "finding-category", "links");
  choose(root, "finding-severity", "low");
  expect(titles(root)).toEqual(["Second link", "First link"]);
  expect(root.textContent).toContain("Showing 2 of 5 findings");
  choose(root, "finding-search", "absent");
  expect(titles(root)).toEqual([]);
  expect(root.textContent).toContain("No findings match");
  choose(root, "finding-search", "");
  expect(titles(root)).toEqual(["Second link", "First link"]);
});

it("starts each analysis in original order and retains the empty-analysis safety caveat", () => {
  const old = createFindingList(findings, render);
  choose(old, "finding-sort", "score");
  const fresh = createFindingList(findings, render);
  expect(fresh.querySelector<HTMLSelectElement>("#finding-sort")!.value).toBe("original");
  const empty = createFindingList([], render);
  choose(empty, "finding-sort", "severity");
  expect(empty.textContent).toContain("not a guarantee of safety");
});

it("clears combined filters and search while preserving sorting, evidence and data", () => {
  const snapshot = structuredClone(findings);
  const root = createFindingList(findings, render);
  document.body.append(root);
  try {
    const card = root.querySelector("article")!;
    card.querySelector("details")!.open = true;
    choose(root, "finding-sort", "score");
    choose(root, "finding-severity", "high");
    choose(root, "finding-category", "links");
    choose(root, "finding-search", "absent");
    expect(titles(root)).toEqual([]);
    const button = root.querySelector("button")!;
    expect(button.textContent).toBe("Clear filters and search");
    expect(button.disabled).toBe(false);
    button.focus();
    button.click();
    expect(titles(root)).toEqual(["Attachment", "Urgent link", "Second link", "First link", "Info link"]);
    expect(root.querySelector<HTMLSelectElement>("#finding-severity")!.value).toBe("all");
    expect(root.querySelector<HTMLSelectElement>("#finding-category")!.value).toBe("all");
    expect(root.querySelector<HTMLInputElement>("#finding-search")!.value).toBe("");
    expect(root.querySelector<HTMLSelectElement>("#finding-sort")!.value).toBe("score");
    expect(root.querySelectorAll("article")[3]).toBe(card);
    expect(card.querySelector("details")!.open).toBe(true);
    expect(document.activeElement).toBe(root.querySelector("#finding-search"));
    expect(root.textContent).toContain("Showing 5 of 5 findings");
    expect(button.disabled).toBe(true);
    expect(findings).toEqual(snapshot);
  } finally { root.remove(); }
});

it("enables clearing for each filter independently, including whitespace-only search", () => {
  const root = createFindingList(findings, render);
  const button = root.querySelector("button")!;
  expect(button.type).toBe("button");
  expect(button.disabled).toBe(true);
  choose(root, "finding-sort", "severity");
  expect(button.disabled).toBe(true);
  for (const [id, value] of [["finding-severity", "low"], ["finding-category", "links"], ["finding-search", "   "]]) {
    choose(root, id!, value!);
    expect(button.disabled).toBe(false);
    button.click();
    expect(button.disabled).toBe(true);
    expect(root.querySelectorAll("article")).toHaveLength(findings.length);
  }
});

it("retains the safety caveat when clearing search on an empty analysis", () => {
  const root = createFindingList([], render);
  choose(root, "finding-search", "test");
  root.querySelector("button")!.click();
  expect(root.textContent).toContain("Showing 0 of 0 findings");
  expect(root.textContent).toContain("not a guarantee of safety");
});
